import mammoth from "mammoth";
import pdf from "pdf-parse/lib/pdf-parse.js";

export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
const MAX_EXTRACTED_CHARACTERS = 2_000_000;

const supportedTypes = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

export function isSupportedDocument(file: File) {
  const extension = file.name.toLowerCase().split(".").pop();
  return supportedTypes.has(file.type) || extension === "pdf" || extension === "docx" || extension === "txt";
}

function normalizeText(value: string) {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\u00a0]+/g, " ")
    .replace(/ +\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_EXTRACTED_CHARACTERS);
}

export async function extractDocumentText(buffer: Buffer, fileName: string, mimeType: string) {
  const extension = fileName.toLowerCase().split(".").pop();
  let text = "";

  if (mimeType === "application/pdf" || extension === "pdf") {
    text = (await pdf(buffer)).text;
  } else if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || extension === "docx") {
    text = (await mammoth.extractRawText({ buffer })).value;
  } else if (mimeType === "text/plain" || extension === "txt") {
    text = buffer.toString("utf8");
  } else {
    throw new Error("Unsupported document type");
  }

  const normalized = normalizeText(text);
  if (!normalized) throw new Error("No readable text was found in the document");
  return normalized;
}

export type TextChunk = { index: number; content: string; section: string };

export function chunkDocumentText(text: string, targetSize = 1_100, overlap = 160): TextChunk[] {
  const paragraphs = text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const chunks: TextChunk[] = [];
  let current = "";

  const push = () => {
    const content = current.trim();
    if (!content) return;
    chunks.push({ index: chunks.length, content, section: `Passage ${chunks.length + 1}` });
    current = content.slice(Math.max(0, content.length - overlap));
  };

  for (const paragraph of paragraphs) {
    if (paragraph.length > targetSize) {
      if (current) push();
      for (let start = 0; start < paragraph.length; start += targetSize - overlap) {
        const content = paragraph.slice(start, start + targetSize).trim();
        if (content) chunks.push({ index: chunks.length, content, section: `Passage ${chunks.length + 1}` });
      }
      current = "";
      continue;
    }

    const next = current ? `${current}\n\n${paragraph}` : paragraph;
    if (next.length > targetSize && current) push();
    current = current ? `${current}\n\n${paragraph}` : paragraph;
  }
  if (current.trim()) {
    chunks.push({ index: chunks.length, content: current.trim(), section: `Passage ${chunks.length + 1}` });
  }
  return chunks;
}
