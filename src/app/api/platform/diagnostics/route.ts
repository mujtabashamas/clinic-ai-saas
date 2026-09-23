import { NextResponse } from "next/server";
import { checkDatabase } from "@/lib/server/database";
import { checkStorage } from "@/lib/server/storage";
import { checkVertexAI } from "@/lib/server/vertex";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const [database, storage, vertexAi] = await Promise.all([
    checkDatabase().catch(() => false),
    checkStorage().catch(() => false),
    checkVertexAI().catch(() => false),
  ]);
  const ok = database && storage && vertexAi;
  return NextResponse.json(
    { ok, checks: { database, storage, vertexAi }, checkedAt: new Date().toISOString() },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
