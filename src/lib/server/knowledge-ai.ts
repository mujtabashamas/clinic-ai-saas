import { GoogleGenAI } from "@google/genai";

const EMBEDDING_DIMENSIONS = 768;

function client() {
  const project = process.env.GOOGLE_CLOUD_PROJECT?.trim();
  if (!project) throw new Error("GOOGLE_CLOUD_PROJECT is not configured");
  return new GoogleGenAI({
    vertexai: true,
    project,
    location: process.env.VERTEX_AI_LOCATION ?? "asia-southeast1",
  });
}

export async function embedTexts(texts: string[], taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY", title?: string) {
  if (texts.length === 0) return [];
  const model = process.env.VERTEX_AI_EMBEDDING_MODEL ?? "text-embedding-004";
  const embeddings: number[][] = [];

  for (let start = 0; start < texts.length; start += 5) {
    const batch = texts.slice(start, start + 5);
    const response = await client().models.embedContent({
      model,
      contents: batch,
      config: {
        taskType,
        outputDimensionality: EMBEDDING_DIMENSIONS,
        ...(taskType === "RETRIEVAL_DOCUMENT" && title ? { title } : {}),
      },
    });
    const values = response.embeddings?.map((item) => item.values ?? []) ?? [];
    if (values.length !== batch.length || values.some((item) => item.length !== EMBEDDING_DIMENSIONS || item.some((value) => !Number.isFinite(value)))) {
      throw new Error("Vertex AI returned invalid embeddings");
    }
    embeddings.push(...values);
  }
  return embeddings;
}

export async function createGroundedAnswer(question: string, passages: Array<{ citation: number; title: string; section: string; content: string }>) {
  const model = process.env.VERTEX_AI_MODEL?.trim();
  if (!model) throw new Error("VERTEX_AI_MODEL is not configured");
  const context = passages.map((item) => `[${item.citation}] ${item.title} — ${item.section}\n${item.content}`).join("\n\n");
  const response = await client().models.generateContent({
    model,
    contents: `Approved clinic sources:\n\n${context}\n\nQuestion: ${question}`,
    config: {
      systemInstruction: "Answer only from the approved clinic sources provided. Be concise and plain. Cite supporting passages using [1], [2], and so on. Do not provide diagnosis, personalised medical advice, guaranteed outcomes, or unsupported claims. If the sources do not answer the question, reply exactly: NOT_SUPPORTED",
      temperature: 0.1,
      maxOutputTokens: 500,
      thinkingConfig: { thinkingBudget: 0 },
    },
  });
  return {text:response.text?.trim()??"",inputTokens:response.usageMetadata?.promptTokenCount??0,outputTokens:response.usageMetadata?.candidatesTokenCount??0};
}

export function vectorLiteral(values: number[]) {
  if (values.length !== EMBEDDING_DIMENSIONS || values.some((value) => !Number.isFinite(value))) {
    throw new Error("Invalid embedding vector");
  }
  return `[${values.join(",")}]`;
}
