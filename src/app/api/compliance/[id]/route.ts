import {NextRequest,NextResponse} from "next/server";
import {completeDataRequest} from "@/lib/server/repositories";
import {jsonError,requireClinicSession,unauthorized} from "@/lib/server/api";
export async function PATCH(request:NextRequest,context:{params:Promise<{id:string}>}){const session=requireClinicSession(request,["clinic_admin"]);if(!session)return unauthorized();try{return NextResponse.json({request:await completeDataRequest(session.clinicId!,(await context.params).id)});}catch(error){return jsonError(error);}}
