import { NextRequest, NextResponse } from "next/server";
import { deleteContact, updateContact } from "@/lib/server/repositories";
import { requireClinicSession, jsonError, phoneNumber, readJson, unauthorized } from "@/lib/server/api";

export async function PATCH(request: NextRequest, context:{params:Promise<{id:string}>}) {
  const session=requireClinicSession(request);if (!session) return unauthorized();
  try { const body=await readJson(request);if(body.consentStatus&&!['unknown','active','withdrawn','service_only'].includes(String(body.consentStatus)))throw new Error("Invalid consentStatus");if(body.consentCategory&&!['marketing','service','both'].includes(String(body.consentCategory)))throw new Error("Invalid consentCategory");if(body.phone)body.phone=phoneNumber(body.phone,"phone",true);return NextResponse.json({ contact: await updateContact(session.clinicId!,(await context.params).id,body) }); } catch(error){return jsonError(error);}
}
export async function DELETE(request: NextRequest, context:{params:Promise<{id:string}>}) {
  const session=requireClinicSession(request);if (!session) return unauthorized();
  try { await deleteContact(session.clinicId!,(await context.params).id); return new NextResponse(null,{status:204}); } catch(error){return jsonError(error);}
}
