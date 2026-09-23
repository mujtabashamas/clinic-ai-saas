import crypto from "crypto";
import { getDatabase } from "@/lib/server/database";
import { getClinicBucket } from "@/lib/server/storage";
import { chunkDocumentText, extractDocumentText } from "@/lib/server/document-text";
import { createGroundedAnswer, embedTexts, vectorLiteral } from "@/lib/server/knowledge-ai";
import { ensureKnowledgeSchema } from "@/lib/server/knowledge-schema";

export type DocumentAudience = "client" | "staff";

function safeFileName(name: string) {
  const cleaned = name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^[-.]|[-.]$/g, "");
  return cleaned.slice(0, 120) || "document";
}

export async function resolveClinicId(reference?: string | null) {
  const value = reference?.trim() || process.env.DEFAULT_CLINIC_SLUG || "demo-clinic";
  const result = await getDatabase().query<{ id: string }>(
    "SELECT id FROM clinics WHERE id::text = $1 OR slug = $1 LIMIT 1",
    [value],
  );
  if (!result.rows[0]) throw new Error("Clinic not found");
  return result.rows[0].id;
}

export async function listDocuments(clinicId: string) {
  await ensureKnowledgeSchema();
  const result = await getDatabase().query(
    `SELECT d.id, d.title, d.original_name AS "originalName", d.mime_type AS "mimeType",
            d.size_bytes AS "sizeBytes", d.audience, d.version,
            d.effective_date AS "effectiveDate", d.status, d.error_message AS "errorMessage",
            d.created_at AS "createdAt", d.updated_at AS "updatedAt", COUNT(c.id)::int AS "chunkCount"
       FROM documents d
       LEFT JOIN document_chunks c ON c.document_id = d.id
      WHERE d.clinic_id = $1
      GROUP BY d.id
      ORDER BY d.created_at DESC`,
    [clinicId],
  );
  return result.rows;
}

export async function ingestDocument(input: {
  clinicId: string;
  file: File;
  title: string;
  audience: DocumentAudience;
  version?: string;
  effectiveDate?: string;
}) {
  await ensureKnowledgeSchema();
  const documentId = crypto.randomUUID();
  const buffer = Buffer.from(await input.file.arrayBuffer());
  const storageKey = `clinics/${input.clinicId}/knowledge/${documentId}/${safeFileName(input.file.name)}`;
  const bucketFile = getClinicBucket().file(storageKey);
  let registered = false;

  await bucketFile.save(buffer, {
    resumable: false,
    contentType: input.file.type || "application/octet-stream",
    metadata: {
      cacheControl: "private, max-age=0, no-store",
      metadata: { clinicId: input.clinicId, documentId },
    },
  });

  try {
    await getDatabase().query(
      `INSERT INTO documents
        (id, clinic_id, title, original_name, storage_key, mime_type, size_bytes, audience, version, effective_date, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'processing')`,
      [documentId, input.clinicId, input.title, input.file.name, storageKey, input.file.type || null, buffer.length, input.audience, input.version || null, input.effectiveDate || null],
    );
    registered = true;

    const text = await extractDocumentText(buffer, input.file.name, input.file.type);
    const chunks = chunkDocumentText(text);
    if (chunks.length === 0) throw new Error("No usable passages were found in the document");
    const embeddings = await embedTexts(chunks.map((chunk) => chunk.content), "RETRIEVAL_DOCUMENT", input.title);
    const client = await getDatabase().connect();
    try {
      await client.query("BEGIN");
      for (let index = 0; index < chunks.length; index += 1) {
        const chunk = chunks[index];
        await client.query(
          `INSERT INTO document_chunks (clinic_id, document_id, content, source_section, chunk_index, embedding)
           VALUES ($1, $2, $3, $4, $5, $6::vector)`,
          [input.clinicId, documentId, chunk.content, chunk.section, chunk.index, vectorLiteral(embeddings[index])],
        );
      }
      await client.query("UPDATE documents SET status = 'ready', error_message = NULL, updated_at = now() WHERE id = $1", [documentId]);
      await client.query(
        `INSERT INTO audit_logs (clinic_id, actor_type, action, resource_type, resource_id, metadata)
         VALUES ($1, 'user', 'knowledge.document_uploaded', 'document', $2, $3::jsonb)`,
        [input.clinicId, documentId, JSON.stringify({ title: input.title, audience: input.audience, chunks: chunks.length })],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    return { id: documentId, status: "ready", chunkCount: chunks.length };
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : "Document processing failed";
    if (registered) {
      await getDatabase().query("UPDATE documents SET status = 'failed', error_message = $2, updated_at = now() WHERE id = $1", [documentId, message]).catch(() => undefined);
    } else {
      await bucketFile.delete({ ignoreNotFound: true }).catch(() => undefined);
    }
    throw error;
  }
}

export async function deleteDocument(clinicId: string, documentId: string) {
  await ensureKnowledgeSchema();
  const result = await getDatabase().query<{ storage_key: string }>(
    "SELECT storage_key FROM documents WHERE id = $1 AND clinic_id = $2",
    [documentId, clinicId],
  );
  if (!result.rows[0]) return false;
  await getClinicBucket().file(result.rows[0].storage_key).delete({ ignoreNotFound: true });
  const client = await getDatabase().connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM documents WHERE id = $1 AND clinic_id = $2", [documentId, clinicId]);
    await client.query(
      `INSERT INTO audit_logs (clinic_id, actor_type, action, resource_type, resource_id)
       VALUES ($1, 'user', 'knowledge.document_deleted', 'document', $2)`,
      [clinicId, documentId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  return true;
}

export async function answerKnowledgeQuestion(input: { clinicId: string; question: string; audience: DocumentAudience; limit?: number }) {
  await ensureKnowledgeSchema();
  const [embedding] = await embedTexts([input.question], "RETRIEVAL_QUERY");
  const requestedLimit = typeof input.limit === "number" && Number.isFinite(input.limit) ? Math.trunc(input.limit) : 5;
  const limit = Math.min(Math.max(requestedLimit, 1), 8);
  const result = await getDatabase().query<{
    id: string; document_id: string; title: string; section: string | null; content: string; similarity: number;
  }>(
    `SELECT c.id, c.document_id, d.title, c.source_section AS section, c.content,
            1 - (c.embedding <=> $2::vector) AS similarity
       FROM document_chunks c
       JOIN documents d ON d.id = c.document_id
      WHERE c.clinic_id = $1
        AND d.clinic_id = $1
        AND d.status = 'ready'
        AND c.embedding IS NOT NULL
        AND ($3 = 'staff' OR d.audience = 'client')
      ORDER BY c.embedding <=> $2::vector
      LIMIT $4`,
    [input.clinicId, vectorLiteral(embedding), input.audience, limit],
  );
  const configuredSimilarity = Number(process.env.KNOWLEDGE_MIN_SIMILARITY ?? "0.35");
  const minimumSimilarity = Number.isFinite(configuredSimilarity) ? configuredSimilarity : 0.35;
  const matches = result.rows.filter((row) => Number(row.similarity) >= minimumSimilarity);
  if (matches.length === 0) {
    await getDatabase().query(
      `INSERT INTO audit_logs (clinic_id, actor_type, action, resource_type, metadata)
       VALUES ($1, 'assistant', 'knowledge.answer_unsupported', 'knowledge_query', $2::jsonb)`,
      [input.clinicId, JSON.stringify({ audience: input.audience })],
    );
    return { answered: false, answer: null, handoverRequired: true, sources: [] };
  }

  const passages = matches.map((row, index) => ({
    citation: index + 1,
    title: row.title,
    section: row.section || `Passage ${index + 1}`,
    content: row.content,
  }));
  const generated = await createGroundedAnswer(input.question, passages);
  const answer=generated.text;
  const inputRate=Number(process.env.VERTEX_INPUT_COST_PER_MILLION??"0");const outputRate=Number(process.env.VERTEX_OUTPUT_COST_PER_MILLION??"0");
  await getDatabase().query("INSERT INTO usage_events(clinic_id,provider,event_type,quantity,estimated_cost_usd,metadata) VALUES($1,'vertex_ai','knowledge_tokens',$2,$3,$4::jsonb)",[input.clinicId,generated.inputTokens+generated.outputTokens,(generated.inputTokens*inputRate+generated.outputTokens*outputRate)/1_000_000,JSON.stringify({inputTokens:generated.inputTokens,outputTokens:generated.outputTokens})]);
  if (!answer || answer === "NOT_SUPPORTED" || answer.includes("NOT_SUPPORTED")) {
    await getDatabase().query(
      `INSERT INTO audit_logs (clinic_id, actor_type, action, resource_type, metadata)
       VALUES ($1, 'assistant', 'knowledge.answer_unsupported', 'knowledge_query', $2::jsonb)`,
      [input.clinicId, JSON.stringify({ audience: input.audience, documentIds: [...new Set(matches.map((row) => row.document_id))] })],
    );
    return { answered: false, answer: null, handoverRequired: true, sources: [] };
  }
  await getDatabase().query(
    `INSERT INTO audit_logs (clinic_id, actor_type, action, resource_type, metadata)
     VALUES ($1, 'assistant', 'knowledge.answer_generated', 'knowledge_query', $2::jsonb)`,
    [input.clinicId, JSON.stringify({ audience: input.audience, documentIds: [...new Set(matches.map((row) => row.document_id))] })],
  );
  return {
    answered: true,
    answer,
    handoverRequired: false,
    sources: matches.map((row, index) => ({
      citation: index + 1,
      documentId: row.document_id,
      title: row.title,
      section: row.section || `Passage ${index + 1}`,
      similarity: Number(row.similarity),
    })),
  };
}
