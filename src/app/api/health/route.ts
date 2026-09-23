import { NextResponse } from "next/server";
import { getAuthToken, getSitePassword } from "@/lib/auth";
import { checkDatabase } from "@/lib/server/database";
import { checkStorage } from "@/lib/server/storage";
import { isVertexConfigured } from "@/lib/server/vertex";
import { getClinicCalendarId } from "@/lib/server/google-calendar";

export const dynamic = "force-dynamic";

export async function GET() {
  const core = {
    auth: Boolean(getSitePassword() && getAuthToken()),
    vertexAi: isVertexConfigured(),
    database: await checkDatabase().catch(() => false),
    storage: await checkStorage().catch(() => false),
    webhookBaseUrl: Boolean(process.env.WEBHOOK_BASE_URL),
  };
  const connections = {
    metaWebhook: Boolean(process.env.META_APP_SECRET && process.env.META_WHATSAPP_VERIFY_TOKEN),
    metaSend: Boolean(process.env.META_WHATSAPP_TOKEN && process.env.META_WHATSAPP_PHONE_NUMBER_ID),
    booking: Boolean(await getClinicCalendarId().catch(() => null)),
  };
  const ok = Object.values(core).every(Boolean);

  return NextResponse.json(
    {
      ok,
      service: "clinic-ai-saas",
      timestamp: new Date().toISOString(),
      checks: { ...core, ...connections },
    },
    {
      status: ok ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
