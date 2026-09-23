import { NextRequest, NextResponse } from "next/server";
import { listConversations } from "@/lib/server/repositories";
import { requireClinicSession, jsonError, unauthorized } from "@/lib/server/api";

export async function GET(request: NextRequest) {
  const session=requireClinicSession(request);if (!session) return unauthorized();
  try { return NextResponse.json({ conversations: await listConversations(session.clinicId!,request.nextUrl.searchParams.get("status") ?? undefined) }); }
  catch(error){return jsonError(error);}
}
