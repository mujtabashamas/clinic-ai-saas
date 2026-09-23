import { NextRequest, NextResponse } from "next/server";
import {
  calendarServiceAccount,
  getClinicCalendarId,
  inspectGoogleCalendar,
  removeClinicCalendar,
  saveClinicCalendar,
} from "@/lib/server/google-calendar";
import { requireClinicSession,unauthorized } from "@/lib/server/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request:NextRequest) {
  const session=requireClinicSession(request,["clinic_admin"]);if(!session)return unauthorized();
  const calendarId = await getClinicCalendarId(session.clinicId!);
  if (!calendarId) {
    return NextResponse.json({
      connected: false,
      serviceAccountEmail: calendarServiceAccount(),
      instructions: "Share a Google Calendar with this email using Make changes to events permission, then enter its Calendar ID.",
    });
  }
  try {
    const calendar = await inspectGoogleCalendar(calendarId);
    return NextResponse.json({ connected: true, calendar, serviceAccountEmail: calendarServiceAccount() });
  } catch {
    return NextResponse.json({ connected: false, calendarId, serviceAccountEmail: calendarServiceAccount(), error: "Calendar access is unavailable." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const session=requireClinicSession(request,["clinic_admin"]);if(!session)return unauthorized();
  const body = await request.json().catch(() => null) as { calendarId?: unknown } | null;
  const calendarId = typeof body?.calendarId === "string" ? body.calendarId.trim() : "";
  if (!calendarId) return NextResponse.json({ error: "Calendar ID is required." }, { status: 400 });
  try {
    const calendar = await saveClinicCalendar(calendarId,session.clinicId!);
    return NextResponse.json({ connected: true, calendar });
  } catch (error) {
    console.warn("[calendar] Connection failed:", error);
    return NextResponse.json({ error: "Calendar could not be accessed. Confirm it is shared with the service account." }, { status: 400 });
  }
}

export async function DELETE(request:NextRequest) {
  const session=requireClinicSession(request,["clinic_admin"]);if(!session)return unauthorized();
  await removeClinicCalendar(session.clinicId!);
  return NextResponse.json({ connected: false });
}
