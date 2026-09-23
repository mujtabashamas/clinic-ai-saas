import { NextRequest, NextResponse } from "next/server";
import { createContact, listContacts } from "@/lib/server/repositories";
import { requireClinicSession, jsonError, phoneNumber, readJson, unauthorized } from "@/lib/server/api";

export async function GET(request: NextRequest) {
  const session=requireClinicSession(request);if (!session) return unauthorized();
  try { return NextResponse.json({ contacts: await listContacts(session.clinicId!, request.nextUrl.searchParams.get("search") ?? "") }); }
  catch (error) { return jsonError(error); }
}
export async function POST(request: NextRequest) {
  const session=requireClinicSession(request);if (!session) return unauthorized();
  try { const body=await readJson(request);if(body.consentStatus&&!['unknown','active','withdrawn','service_only'].includes(String(body.consentStatus)))throw new Error("Invalid consentStatus");if(body.consentCategory&&!['marketing','service','both'].includes(String(body.consentCategory)))throw new Error("Invalid consentCategory");return NextResponse.json({ contact: await createContact(session.clinicId!, { ...body, phone:phoneNumber(body.phone,"phone",true) }) },{status:201}); }
  catch (error) { return jsonError(error); }
}
