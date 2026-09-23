import {NextRequest,NextResponse} from "next/server";
import {getClinicSettings,saveClinicSettings} from "@/lib/server/repositories";
import {jsonError,readJson,requireClinicSession,unauthorized} from "@/lib/server/api";
export async function GET(request:NextRequest){const session=requireClinicSession(request);if(!session)return unauthorized();try{return NextResponse.json({clinic:await getClinicSettings(session.clinicId!)});}catch(error){return jsonError(error);}}
export async function PATCH(request:NextRequest){const session=requireClinicSession(request,["clinic_admin"]);if(!session)return unauthorized();try{return NextResponse.json({clinic:await saveClinicSettings(session.clinicId!,await readJson(request))});}catch(error){return jsonError(error);}}
