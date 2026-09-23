import {NextRequest,NextResponse} from "next/server";
import {requireClinicSession,unauthorized,jsonError} from "@/lib/server/api";
import {getClinicIntegration} from "@/lib/server/repositories";

export async function GET(request:NextRequest){const session=requireClinicSession(request);if(!session)return unauthorized();try{const [meta,calendar]=await Promise.all([getClinicIntegration(session.clinicId!,"meta_whatsapp"),getClinicIntegration(session.clinicId!,"google_calendar")]);return NextResponse.json({integrations:{meta,calendar}});}catch(error){return jsonError(error);}}
