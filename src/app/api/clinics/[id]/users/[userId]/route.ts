import { NextRequest,NextResponse } from "next/server";
import { deleteClinicUser,updateClinicUser } from "@/lib/server/repositories";
import { jsonError,readJson,requirePlatformAdmin,unauthorized } from "@/lib/server/api";

export async function PATCH(request:NextRequest,context:{params:Promise<{id:string;userId:string}>}){if(!requirePlatformAdmin(request))return unauthorized();try{const {id,userId}=await context.params;return NextResponse.json({user:await updateClinicUser(id,userId,await readJson(request))});}catch(error){return jsonError(error);}}
export async function DELETE(request:NextRequest,context:{params:Promise<{id:string;userId:string}>}){if(!requirePlatformAdmin(request))return unauthorized();try{const {id,userId}=await context.params;await deleteClinicUser(id,userId);return new NextResponse(null,{status:204});}catch(error){return jsonError(error);}}
