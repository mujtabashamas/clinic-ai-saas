import { NextRequest, NextResponse } from "next/server";
import { requireClinicSession } from "@/lib/server/api";
import { isDatabaseConfigured } from "@/lib/server/database";
import { answerKnowledgeQuestion, type DocumentAudience } from "@/lib/server/knowledge";
import { isVertexConfigured } from "@/lib/server/vertex";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!requireClinicSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isDatabaseConfigured() || !isVertexConfigured()) {
    return NextResponse.json({ error: "Knowledge services are not configured" }, { status: 503 });
  }
  try {
    const body = await request.json() as { clinicId?: string; question?: string; audience?: string; limit?: number };
    const question = String(body.question || "").trim();
    if (!question) return NextResponse.json({ error: "A question is required" }, { status: 400 });
    if (question.length > 2_000) return NextResponse.json({ error: "Question must be 2,000 characters or shorter" }, { status: 400 });
    const audienceValue = body.audience || "client";
    if (audienceValue !== "client" && audienceValue !== "staff") {
      return NextResponse.json({ error: "Audience must be client or staff" }, { status: 400 });
    }
    const clinicId = requireClinicSession(request)?.clinicId;
    if (!clinicId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const result = await answerKnowledgeQuestion({
      clinicId,
      question,
      audience: audienceValue as DocumentAudience,
      limit: body.limit,
    });
    return NextResponse.json({ clinicId, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Knowledge question failed";
    return NextResponse.json({ error: message === "Clinic not found" ? message : "Knowledge question failed" }, { status: message === "Clinic not found" ? 404 : 500 });
  }
}
