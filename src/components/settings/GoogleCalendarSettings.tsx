"use client";

import { FormEvent, useEffect, useState } from "react";
import { CalendarDays, Copy, LoaderCircle, Save, Unlink } from "lucide-react";
import { PrimaryButton, SecondaryButton, StatusBadge } from "@/components/ui/ClinicUI";

type CalendarStatus = {
  connected: boolean;
  serviceAccountEmail: string;
  calendar?: { id: string; name: string; timezone: string };
  calendarId?: string;
  error?: string;
};

export default function GoogleCalendarSettings() {
  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [calendarId, setCalendarId] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const response = await fetch("/api/clinic/calendar", { cache: "no-store" });
    const data = await response.json() as CalendarStatus;
    setStatus(data);
    setCalendarId(data.calendar?.id ?? data.calendarId ?? "");
  }

  useEffect(() => {
    void fetch("/api/clinic/calendar", { cache: "no-store" })
      .then((response) => response.json() as Promise<CalendarStatus>)
      .then((data) => {
        setStatus(data);
        setCalendarId(data.calendar?.id ?? data.calendarId ?? "");
      });
  }, []);

  async function connect(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    const response = await fetch("/api/clinic/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calendarId }),
    });
    const data = await response.json() as CalendarStatus & { error?: string };
    setSaving(false);
    if (!response.ok) return setMessage(data.error ?? "Calendar could not be connected.");
    setMessage("Google Calendar connected.");
    await load();
  }

  async function disconnect() {
    setSaving(true);
    await fetch("/api/clinic/calendar", { method: "DELETE" });
    setSaving(false);
    setMessage("Google Calendar disconnected.");
    await load();
  }

  if (!status) return <div className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle size={16} className="animate-spin" />Checking Google Calendar…</div>;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center gap-3"><StatusBadge tone={status.connected ? "green" : "amber"}>{status.connected ? "Connected" : "Not connected"}</StatusBadge>{status.calendar && <span className="text-sm font-medium text-slate-700">{status.calendar.name} · {status.calendar.timezone}</span>}</div>
    {!status.connected && <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4"><div className="flex items-start gap-3"><CalendarDays size={19} className="mt-0.5 text-blue-600" /><div><p className="font-semibold text-slate-900">Share the clinic calendar</p><p className="mt-1 text-sm leading-6 text-slate-600">In Google Calendar settings, share the calendar with this service account and select <strong>Make changes to events</strong>.</p><div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm text-slate-700"><code className="break-all">{status.serviceAccountEmail}</code><button type="button" onClick={() => navigator.clipboard.writeText(status.serviceAccountEmail)} className="ml-auto text-blue-600" aria-label="Copy service account email"><Copy size={15} /></button></div></div></div></div>}
    <form onSubmit={connect} className="flex flex-col gap-3 sm:flex-row sm:items-end"><label className="flex-1 text-sm font-medium text-slate-700">Google Calendar ID<input value={calendarId} onChange={(event) => setCalendarId(event.target.value)} placeholder="clinic@example.com" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" /></label><PrimaryButton type="submit" disabled={saving || !calendarId.trim()}>{saving ? <LoaderCircle size={15} className="animate-spin" /> : <Save size={15} />}{status.connected ? "Update" : "Connect"}</PrimaryButton>{status.connected && <SecondaryButton type="button" onClick={disconnect} disabled={saving}><Unlink size={15} />Disconnect</SecondaryButton>}</form>
    {message && <p className={`text-sm ${message === "Google Calendar connected." ? "text-emerald-700" : message === "Google Calendar disconnected." ? "text-slate-600" : "text-rose-600"}`}>{message}</p>}
  </div>;
}
