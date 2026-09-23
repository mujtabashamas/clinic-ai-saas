import {NextRequest,NextResponse} from "next/server";
import {listOutboundMessages} from "@/lib/server/repositories";
import {jsonError,requireClinicSession,unauthorized} from "@/lib/server/api";
export async function GET(request:NextRequest){const session=requireClinicSession(request);if(!session)return unauthorized();try{return NextResponse.json({messages:await listOutboundMessages(session.clinicId!)});}catch(error){return jsonError(error);}}
