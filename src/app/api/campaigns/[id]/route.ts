import { NextRequest, NextResponse } from "next/server";
import { deleteCampaign, updateCampaign } from "@/lib/server/repositories";
import { dateTime, integer, requireClinicSession, jsonError, readJson, unauthorized } from "@/lib/server/api";

export async function PATCH(request:NextRequest,context:{params:Promise<{id:string}>}){const session=requireClinicSession(request);if(!session)return unauthorized();try{const body=await readJson(request);return NextResponse.json({campaign:await updateCampaign(session.clinicId!,(await context.params).id,{...body,audienceCount:integer(body.audienceCount,"audienceCount"),scheduledAt:dateTime(body.scheduledAt,"scheduledAt")})});}catch(error){return jsonError(error);}}
export async function DELETE(request:NextRequest,context:{params:Promise<{id:string}>}){const session=requireClinicSession(request);if(!session)return unauthorized();try{await deleteCampaign(session.clinicId!,(await context.params).id);return new NextResponse(null,{status:204});}catch(error){return jsonError(error);}}
