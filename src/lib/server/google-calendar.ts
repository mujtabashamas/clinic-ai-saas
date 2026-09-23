import { GoogleAuth } from "google-auth-library";
import { getDatabase, isDatabaseConfigured } from "@/lib/server/database";

const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar";
const CALENDAR_API = "https://www.googleapis.com/calendar/v3";

type GoogleCalendar = {
  id?: string;
  summary?: string;
  timeZone?: string;
};

type FreeBusyResponse = {
  calendars?: Record<string, { busy?: Array<{ start?: string; end?: string }>; errors?: unknown[] }>;
};

type GoogleEvent = {
  id?: string;
  htmlLink?: string;
};

type GoogleEventList = { items?: GoogleEvent[] };

function authClient() {
  return new GoogleAuth({
    projectId: process.env.GOOGLE_CLOUD_PROJECT,
    scopes: [CALENDAR_SCOPE],
  });
}

async function clinicRow(clinicId?:string) {
  if (!isDatabaseConfigured()) throw new Error("Database is not configured");
  const result = await getDatabase().query<{ id: string; settings: Record<string, unknown> }>(
    clinicId?"SELECT id, settings FROM clinics WHERE id = $1 LIMIT 1":"SELECT id, settings FROM clinics WHERE slug = $1 LIMIT 1",
    [clinicId??process.env.DEFAULT_CLINIC_SLUG??"demo-clinic"]
  );
  if (!result.rows[0]) throw new Error("Clinic is not initialized");
  return result.rows[0];
}

export function calendarServiceAccount() {
  return process.env.CALENDAR_SERVICE_ACCOUNT_EMAIL ?? process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? "user@example.com";
}

export async function getClinicCalendarId(clinicId?:string) {
  const clinic = await clinicRow(clinicId);
  const integration=await getDatabase().query<{configuration:Record<string,unknown>}>("SELECT configuration FROM clinic_integrations WHERE clinic_id=$1 AND provider='google_calendar' LIMIT 1",[clinic.id]);
  const configured=integration.rows[0]?.configuration?.calendarId;
  if(typeof configured==="string"&&configured.trim())return configured.trim();
  const value = clinic.settings.googleCalendarId;
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function inspectGoogleCalendar(calendarId: string) {
  const client = await authClient().getClient();
  const response = await client.request<GoogleCalendar>({
    url: `${CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}`,
  });
  return {
    id: response.data.id ?? calendarId,
    name: response.data.summary ?? calendarId,
    timezone: response.data.timeZone ?? "Asia/Singapore",
  };
}

export async function saveClinicCalendar(calendarId: string,clinicId?:string) {
  const calendar = await inspectGoogleCalendar(calendarId);
  const clinic = await clinicRow(clinicId);
  await getDatabase().query(
    `UPDATE clinics
     SET settings = jsonb_set(settings, '{googleCalendarId}', to_jsonb($1::text), true), updated_at = now()
     WHERE id = $2`,
    [calendar.id, clinic.id]
  );
  await getDatabase().query(`INSERT INTO clinic_integrations(clinic_id,provider,status,configuration) VALUES($1,'google_calendar','connected',jsonb_build_object('calendarId',$2::text,'name',$3::text,'timezone',$4::text)) ON CONFLICT(clinic_id,provider) DO UPDATE SET status='connected',configuration=EXCLUDED.configuration,updated_at=now()`,[clinic.id,calendar.id,calendar.name,calendar.timezone]);
  return calendar;
}

export async function removeClinicCalendar(clinicId?:string) {
  const clinic = await clinicRow(clinicId);
  await getDatabase().query(
    "UPDATE clinics SET settings = settings - 'googleCalendarId', updated_at = now() WHERE id = $1",
    [clinic.id]
  );
  await getDatabase().query("DELETE FROM clinic_integrations WHERE clinic_id=$1 AND provider='google_calendar'",[clinic.id]);
}

export async function checkGoogleCalendarAvailability(input: {
  calendarId: string;
  startsAt: string;
  endsAt: string;
  excludeEventId?: string;
}) {
  const client = await authClient().getClient();
  if (input.excludeEventId) {
    const events = await client.request<GoogleEventList>({
      url: `${CALENDAR_API}/calendars/${encodeURIComponent(input.calendarId)}/events`,
      params: { timeMin: input.startsAt, timeMax: input.endsAt, singleEvents: true, showDeleted: false },
    });
    return !(events.data.items ?? []).some((event) => event.id !== input.excludeEventId);
  }
  const response = await client.request<FreeBusyResponse>({
    url: `${CALENDAR_API}/freeBusy`,
    method: "POST",
    data: {
      timeMin: input.startsAt,
      timeMax: input.endsAt,
      timeZone: "Asia/Singapore",
      items: [{ id: input.calendarId }],
    },
  });
  const calendar = response.data.calendars?.[input.calendarId];
  if (calendar?.errors?.length) throw new Error("Google Calendar availability could not be read");
  return !(calendar?.busy?.length);
}

export async function createGoogleCalendarEvent(input: {
  calendarId: string;
  summary: string;
  description?: string;
  startsAt: string;
  endsAt: string;
  attendeeEmail?: string;
}) {
  const client = await authClient().getClient();
  const response = await client.request<GoogleEvent>({
    url: `${CALENDAR_API}/calendars/${encodeURIComponent(input.calendarId)}/events`,
    method: "POST",
    params: { sendUpdates: input.attendeeEmail ? "all" : "none" },
    data: {
      summary: input.summary,
      description: input.description,
      start: { dateTime: input.startsAt, timeZone: "Asia/Singapore" },
      end: { dateTime: input.endsAt, timeZone: "Asia/Singapore" },
      attendees: input.attendeeEmail ? [{ email: input.attendeeEmail }] : undefined,
    },
  });
  if (!response.data.id) throw new Error("Google Calendar did not return an event ID");
  return { id: response.data.id, url: response.data.htmlLink ?? null };
}

export async function updateGoogleCalendarEvent(input: {
  calendarId: string;
  eventId: string;
  summary: string;
  description?: string;
  startsAt: string;
  endsAt: string;
}) {
  const client = await authClient().getClient();
  const response = await client.request<GoogleEvent>({
    url: `${CALENDAR_API}/calendars/${encodeURIComponent(input.calendarId)}/events/${encodeURIComponent(input.eventId)}`,
    method: "PATCH",
    data: {
      summary: input.summary,
      description: input.description,
      start: { dateTime: input.startsAt, timeZone: "Asia/Singapore" },
      end: { dateTime: input.endsAt, timeZone: "Asia/Singapore" },
    },
  });
  return { id: response.data.id ?? input.eventId, url: response.data.htmlLink ?? null };
}

export async function deleteGoogleCalendarEvent(calendarId: string, eventId: string) {
  const client = await authClient().getClient();
  await client.request({
    url: `${CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    method: "DELETE",
    params: { sendUpdates: "none" },
  });
}
