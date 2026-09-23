import { NextRequest,NextResponse } from "next/server";
import { createClinicUser,listClinicUsers } from "@/lib/server/repositories";
import { jsonError,readJson,requirePlatformAdmin,text,unauthorized } from "@/lib/server/api";

export async function GET(request:NextRequest,context:{params:Promise<{id:string}>}){if(!requirePlatformAdmin(request))return unauthorized();try{return NextResponse.json({users:await listClinicUsers((await context.params).id)});}catch(error){return jsonError(error);}}
export async function POST(request:NextRequest,context:{params:Promise<{id:string}>}){if(!requirePlatformAdmin(request))return unauthorized();try{const body=await readJson(request);const role=body.role==="staff"?"staff":"clinic_admin";const password=text(body.password,"password",true)!;if(password.length<10)throw new Error("Invalid password");const user=await createClinicUser((await context.params).id,{email:text(body.email,"email",true)!,name:text(body.name,"name",true)!,role,password});return NextResponse.json({user},{status:201});}catch(error){return jsonError(error);}}
