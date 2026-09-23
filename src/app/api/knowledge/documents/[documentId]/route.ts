import { NextRequest, NextResponse } from "next/server";
import { requireClinicSession } from "@/lib/server/api";
import { isDatabaseConfigured } from "@/lib/server/database";
import { deleteDocument } from "@/lib/server/knowledge";
import { isStorageConfigured } from "@/lib/server/storage";

export const runtime = "nodejs";

export async function DELETE(request: NextRequest, context: { params: Promise<{ documentId: string }> }) {
  if (!requireClinicSession(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isDatabaseConfigured() || !isStorageConfigured()) {
    return NextResponse.json({ error: "Knowledge services are not configured" }, { status: 503 });
  }
  try {
    const { documentId } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(documentId)) {
      return NextResponse.json({ error: "Invalid document ID" }, { status: 400 });
    }
    const clinicId = requireClinicSession(request)?.clinicId;
    if (!clinicId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const deleted = await deleteDocument(clinicId, documentId);
    if (!deleted) return NextResponse.json({ error: "Document not found" }, { status: 404 });
    return NextResponse.json({ deleted: true, documentId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Document deletion failed";
    return NextResponse.json({ error: message === "Clinic not found" ? message : "Document deletion failed" }, { status: message === "Clinic not found" ? 404 : 500 });
  }
}
