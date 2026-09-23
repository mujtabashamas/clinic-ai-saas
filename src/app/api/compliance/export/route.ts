import {NextRequest,NextResponse} from "next/server";
import {exportClinicData} from "@/lib/server/repositories";
import {jsonError,requireClinicSession,unauthorized} from "@/lib/server/api";
export async function GET(request:NextRequest){const session=requireClinicSession(request,["clinic_admin"]);if(!session)return unauthorized();try{return NextResponse.json(await exportClinicData(session.clinicId!),{headers:{"Content-Disposition":`attachment; filename="clinic-data-${new Date().toISOString().slice(0,10)}.json"`}});}catch(error){return jsonError(error);}}
