import { NextRequest, NextResponse } from "next/server";
import { listUsage } from "@/lib/server/repositories";
import { dateTime, requireClinicSession, jsonError, unauthorized } from "@/lib/server/api";

export async function GET(request:NextRequest){const session=requireClinicSession(request);if(!session)return unauthorized();try{const from=dateTime(request.nextUrl.searchParams.get("from"),"from");const to=dateTime(request.nextUrl.searchParams.get("to"),"to");return NextResponse.json({usage:await listUsage(session.clinicId!,from,to)});}catch(error){return jsonError(error);}}
