import { NextRequest, NextResponse } from "next/server";
import { getDashboardSummary, getClinic } from "@/lib/server/repositories";
import { requireClinicSession, jsonError, unauthorized } from "@/lib/server/api";

export async function GET(request:NextRequest){const session=requireClinicSession(request);if(!session)return unauthorized();try{const clinic=await getClinic(session.clinicId!);return NextResponse.json({clinic,summary:await getDashboardSummary(session.clinicId!)});}catch(error){return jsonError(error);}}
