import { NextRequest, NextResponse } from "next/server";
import { getClinic, updateClinic } from "@/lib/server/repositories";
import { requirePlatformAdmin, jsonError, readJson, unauthorized } from "@/lib/server/api";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!requirePlatformAdmin(request)) return unauthorized();
  try { return NextResponse.json({ clinic: await getClinic((await context.params).id) }); }
  catch (error) { return jsonError(error); }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!requirePlatformAdmin(request)) return unauthorized();
  try { return NextResponse.json({ clinic: await updateClinic((await context.params).id, await readJson(request)) }); }
  catch (error) { return jsonError(error); }
}
