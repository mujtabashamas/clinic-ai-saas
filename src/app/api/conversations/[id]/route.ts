import { NextRequest, NextResponse } from "next/server";
import { getConversation, updateConversation } from "@/lib/server/repositories";
import { requireClinicSession, jsonError, readJson, unauthorized } from "@/lib/server/api";

export async function GET(request:NextRequest,context:{params:Promise<{id:string}>}) {
  const session=requireClinicSession(request);if(!session) return unauthorized();
  try{return NextResponse.json({conversation:await getConversation(session.clinicId!,(await context.params).id)});}catch(error){return jsonError(error);}
}
export async function PATCH(request:NextRequest,context:{params:Promise<{id:string}>}) {
  const session=requireClinicSession(request);if(!session) return unauthorized();
  try{return NextResponse.json({conversation:await updateConversation(session.clinicId!,(await context.params).id,await readJson(request))});}catch(error){return jsonError(error);}
}
