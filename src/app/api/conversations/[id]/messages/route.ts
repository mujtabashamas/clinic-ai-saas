import { NextRequest, NextResponse } from "next/server";
import { createMessage } from "@/lib/server/repositories";
import { requireClinicSession, jsonError, readJson, text, unauthorized } from "@/lib/server/api";

export async function POST(request:NextRequest,context:{params:Promise<{id:string}>}) {
  const session=requireClinicSession(request);if(!session) return unauthorized();
  try{const body=await readJson(request);return NextResponse.json({message:await createMessage(session.clinicId!,(await context.params).id,{...body,body:text(body.body,"body",true)})},{status:201});}catch(error){return jsonError(error);}
}
