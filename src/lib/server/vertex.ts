import { GoogleGenAI } from "@google/genai";
import { SYSTEM_PROMPT } from "../../../server/prompts";

export function isVertexConfigured() {
  return Boolean(process.env.GOOGLE_CLOUD_PROJECT && process.env.VERTEX_AI_MODEL);
}

export async function generateClinicReply(message: string, contactName?: string) {
  if (!isVertexConfigured()) throw new Error("Vertex AI is not configured");

  const vertex = new GoogleGenAI({
    vertexai: true,
    project: process.env.GOOGLE_CLOUD_PROJECT!,
    location: process.env.VERTEX_AI_LOCATION ?? "asia-southeast1",
  });
  const prompt = `${contactName ? `Contact name: ${contactName}\n` : ""}WhatsApp message: ${message}`;
  const response = await vertex.models.generateContent({
    model: process.env.VERTEX_AI_MODEL!,
    contents: prompt,
    config: {
      systemInstruction: `${SYSTEM_PROMPT}\n\nYou are replying over WhatsApp text. Keep replies under 450 characters. Only use approved clinic information supplied in the conversation. If the answer is not supported, hand over to clinic staff.`,
      temperature: 0.2,
      maxOutputTokens: 180,
    },
  });
  const text = response.text?.trim();
  if (!text) throw new Error("Vertex AI returned an empty response");
  return text;
}

export async function checkVertexAI() {
  if (!isVertexConfigured()) return false;
  const response = await generateClinicReply("System connectivity check. Reply only with OK.");
  return Boolean(response);
}
