import { NextRequest, NextResponse } from "next/server";
import { createCampaign, listCampaigns } from "@/lib/server/repositories";
import { dateTime, integer, requireClinicSession, jsonError, readJson, text, unauthorized } from "@/lib/server/api";

export async function GET(request:NextRequest){const session=requireClinicSession(request);if(!session)return unauthorized();try{return NextResponse.json({campaigns:await listCampaigns(session.clinicId!)});}catch(error){return jsonError(error);}}
export async function POST(request:NextRequest){const session=requireClinicSession(request,["clinic_admin"]);if(!session)return unauthorized();try{const body=await readJson(request);return NextResponse.json({campaign:await createCampaign(session.clinicId!,{...body,name:text(body.name,"name",true),audienceCount:integer(body.audienceCount,"audienceCount")??0,scheduledAt:dateTime(body.scheduledAt,"scheduledAt")})},{status:201});}catch(error){return jsonError(error);}}
