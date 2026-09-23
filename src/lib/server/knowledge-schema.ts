import { getDatabase, isDatabaseConfigured } from "@/lib/server/database";

const knowledgeMigration = `
ALTER TABLE documents ADD COLUMN IF NOT EXISTS original_name text;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS mime_type text;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS size_bytes bigint;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS error_message text;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE document_chunks ADD COLUMN IF NOT EXISTS chunk_index integer;

CREATE INDEX IF NOT EXISTS documents_clinic_created_idx
  ON documents(clinic_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS document_chunks_document_index_idx
  ON document_chunks(document_id, chunk_index)
  WHERE chunk_index IS NOT NULL;
`;

let migrationPromise: Promise<void> | undefined;

export function ensureKnowledgeSchema() {
  if (!isDatabaseConfigured()) throw new Error("DATABASE_URL is not configured");
  migrationPromise ??= getDatabase().query(knowledgeMigration).then(() => undefined).catch((error) => {
    migrationPromise = undefined;
    throw error;
  });
  return migrationPromise;
}

