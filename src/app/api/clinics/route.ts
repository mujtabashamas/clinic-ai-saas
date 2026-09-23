import { NextRequest, NextResponse } from "next/server";
import { createClinic, listClinics } from "@/lib/server/repositories";
import { requirePlatformAdmin, jsonError, readJson, text, unauthorized } from "@/lib/server/api";

export async function GET(request: NextRequest) {
  if (!requirePlatformAdmin(request)) return unauthorized();
  try { return NextResponse.json({ clinics: await listClinics() }); } catch (error) { return jsonError(error); }
}

export async function POST(request: NextRequest) {
  if (!requirePlatformAdmin(request)) return unauthorized();
  try {
    const body = await readJson(request);
    const clinic = await createClinic({ ...body, name: text(body.name, "name", true), slug: text(body.slug, "slug", true) });
    return NextResponse.json({ clinic }, { status: 201 });
  } catch (error) { return jsonError(error); }
}
