import { NextRequest, NextResponse } from "next/server";
import { deleteAppointment, updateAppointment } from "@/lib/server/repositories";
import { dateTime, requireClinicSession, jsonError, readJson, unauthorized } from "@/lib/server/api";

export async function PATCH(request:NextRequest,context:{params:Promise<{id:string}>}){const session=requireClinicSession(request);if(!session)return unauthorized();try{const body=await readJson(request);const startsAt=dateTime(body.startsAt,"startsAt");const endsAt=dateTime(body.endsAt,"endsAt");if(startsAt&&endsAt&&new Date(endsAt)<=new Date(startsAt))throw new Error("Invalid endsAt");return NextResponse.json({appointment:await updateAppointment(session.clinicId!,(await context.params).id,{...body,startsAt,endsAt})});}catch(error){return jsonError(error);}}
export async function DELETE(request:NextRequest,context:{params:Promise<{id:string}>}){const session=requireClinicSession(request);if(!session)return unauthorized();try{await deleteAppointment(session.clinicId!,(await context.params).id);return new NextResponse(null,{status:204});}catch(error){return jsonError(error);}}
