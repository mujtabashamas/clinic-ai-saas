import { NextRequest, NextResponse } from "next/server";
import { requireClinicSession } from "@/lib/server/api";
import { isSupportedDocument, MAX_DOCUMENT_BYTES } from "@/lib/server/document-text";
import { ingestDocument, listDocuments, type DocumentAudience } from "@/lib/server/knowledge";
import { isDatabaseConfigured } from "@/lib/server/database";
import { isStorageConfigured } from "@/lib/server/storage";
import { isVertexConfigured } from "@/lib/server/vertex";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

function serviceUnavailable() {
  return NextResponse.json({ error: "Knowledge services are not configured" }, { status: 503 });
}

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "Knowledge request failed";
  const status = message === "Clinic not found" ? 404 : 500;
  return NextResponse.json({ error: status === 500 ? "Knowledge request failed" : message }, { status });
}

export async function GET(request: NextRequest) {
  if (!requireClinicSession(request)) return unauthorized();
  if (!isDatabaseConfigured()) return serviceUnavailable();
  try {
    const clinicId = requireClinicSession(request)?.clinicId;
    if (!clinicId) return unauthorized();
    return NextResponse.json({ clinicId, documents: await listDocuments(clinicId) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  if (!requireClinicSession(request)) return unauthorized();
  if (!isDatabaseConfigured() || !isStorageConfigured() || !isVertexConfigured()) return serviceUnavailable();

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "A document file is required" }, { status: 400 });
    if (file.size === 0) return NextResponse.json({ error: "The document is empty" }, { status: 400 });
    if (file.size > MAX_DOCUMENT_BYTES) return NextResponse.json({ error: "Documents must be 15 MB or smaller" }, { status: 413 });
    if (!isSupportedDocument(file)) return NextResponse.json({ error: "Only PDF, DOCX and TXT documents are supported" }, { status: 415 });

    const title = String(form.get("title") || file.name.replace(/\.[^.]+$/, "")).trim().slice(0, 200);
    if (!title) return NextResponse.json({ error: "A document title is required" }, { status: 400 });
    const audienceValue = String(form.get("audience") || "client");
    if (audienceValue !== "client" && audienceValue !== "staff") {
      return NextResponse.json({ error: "Audience must be client or staff" }, { status: 400 });
    }
    const effectiveDate = String(form.get("effectiveDate") || "").trim();
    if (effectiveDate && !/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) {
      return NextResponse.json({ error: "Effective date must use YYYY-MM-DD" }, { status: 400 });
    }
    const clinicId = requireClinicSession(request)?.clinicId;
    if (!clinicId) return unauthorized();
    const document = await ingestDocument({
      clinicId,
      file,
      title,
      audience: audienceValue as DocumentAudience,
      version: String(form.get("version") || "").trim().slice(0, 50),
      effectiveDate: effectiveDate || undefined,
    });
    return NextResponse.json({ clinicId, document }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
