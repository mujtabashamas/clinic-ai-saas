"use client";

import { FormEvent, useState } from "react";
import TopBar from "@/components/TopBar";
import { ErrorState, LoadingState, PageContent, PrimaryButton, PrimaryLink, SectionCard, SectionHeader, StatusBadge } from "@/components/ui/ClinicUI";
import { submitApi, useApiResource } from "@/components/ui/useApiResource";
import { Bot, CalendarDays, MessageCircle, Save, ShieldCheck } from "lucide-react";
import GoogleCalendarSettings from "@/components/settings/GoogleCalendarSettings";

const tabs = [["WhatsApp", MessageCircle], ["Assistant", Bot], ["Booking", CalendarDays], ["Data & compliance", ShieldCheck]] as const;
type SettingsResponse = { clinic: { privacyContact: string | null; settings: Record<string, unknown> } };

export default function SettingsPage() {
  const [tab, setTab] = useState("WhatsApp");
  const resource = useApiResource<SettingsResponse>("/api/clinic/settings");
  const connections = useApiResource<{ integrations: { meta: { status: string } | null } }>("/api/clinic/integrations");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const settings = resource.data?.clinic.settings ?? {};
  const input = "mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaved(false);
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await submitApi("/api/clinic/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
      setSaved(true); void resource.refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Settings could not be saved"); }
  }

  const result = <div className="text-sm md:col-span-2">{saved && <span className="text-emerald-700">Settings saved.</span>}{error && <span className="text-rose-700">{error}</span>}</div>;
  const metaConnected = connections.data?.integrations.meta?.status === "connected";

  return <div className="min-h-screen bg-slate-50"><TopBar title="Settings" subtitle="Connections, assistant and clinic controls" /><PageContent>
    {resource.loading && !resource.data ? <LoadingState label="Loading settings…" /> : resource.error ? <ErrorState message={resource.error} onRetry={resource.refresh} /> : <>
      <div className="flex gap-2 overflow-x-auto pb-1">{tabs.map(([label, Icon]) => <button key={label} onClick={() => { setTab(label); setSaved(false); }} className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${tab === label ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-600"}`}><Icon size={15} />{label}</button>)}</div>

      {tab === "WhatsApp" && <SectionCard><SectionHeader title="WhatsApp connection" description="This connection belongs only to this clinic." /><div className="grid gap-5 p-5 lg:grid-cols-[1fr_auto]"><div><StatusBadge tone={metaConnected ? "green" : "amber"}>{metaConnected ? "Connected" : "Not connected"}</StatusBadge><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Sign in to the clinic’s Meta account and select its WhatsApp Business Account and phone number. Other clinics cannot use this connection.</p></div><PrimaryLink href="/api/whatsapp/connect">{metaConnected ? "Reconnect WhatsApp" : "Connect WhatsApp"}</PrimaryLink></div></SectionCard>}

      {tab === "Booking" && <SectionCard><SectionHeader title="Booking and Google Calendar" description="Appointments sync only to this clinic’s calendar." /><div className="space-y-6 p-5"><GoogleCalendarSettings /><form onSubmit={save} className="grid gap-5 border-t border-slate-100 pt-5 md:grid-cols-2"><label className="text-sm font-medium text-slate-700">Clinic hours<input name="clinicHours" defaultValue={String(settings.clinicHours || "Mon–Fri, 9:00 AM–6:00 PM")} className={input} /></label><label className="text-sm font-medium text-slate-700">Reminder schedule<input name="reminderSchedule" defaultValue={String(settings.reminderSchedule || "3 days, 24 hours, 2 hours")} className={input} /></label>{result}<PrimaryButton type="submit"><Save size={15} />Save booking rules</PrimaryButton></form></div></SectionCard>}

      {tab === "Assistant" && <SectionCard><SectionHeader title="Assistant and handover" description="Control the clinic-facing name and staff handover destination." /><form onSubmit={save} className="grid gap-5 p-5 md:grid-cols-2"><label className="text-sm font-medium text-slate-700">Assistant name<input name="assistantName" defaultValue={String(settings.assistantName || "Clinic Assistant")} className={input} /></label><label className="text-sm font-medium text-slate-700">Handover team<input name="handoverTeam" defaultValue={String(settings.handoverTeam || "Front desk")} className={input} /></label><p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600 md:col-span-2">Medical advice, urgent issues, complaints, payments and account-specific questions are passed to clinic staff.</p>{result}<PrimaryButton type="submit"><Save size={15} />Save assistant settings</PrimaryButton></form></SectionCard>}

      {tab === "Data & compliance" && <SectionCard><SectionHeader title="Data and reporting controls" description="Clinic privacy, retention and reporting assumptions." /><form onSubmit={save} className="grid gap-5 p-5 md:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">Privacy contact<input name="privacyContact" type="email" defaultValue={resource.data?.clinic.privacyContact || ""} className={input} /></label>
        <label className="text-sm font-medium text-slate-700">Retention period<select name="retentionMonths" defaultValue={String(settings.retentionMonths || "12")} className={input}><option value="6">6 months</option><option value="12">12 months</option><option value="24">24 months</option></select></label>
        <label className="text-sm font-medium text-slate-700">Average service value (SGD)<input name="averageServiceValue" type="number" min="0" step="0.01" defaultValue={String(settings.averageServiceValue || "0")} className={input} /></label>
        <label className="text-sm font-medium text-slate-700">Staff hourly cost (SGD)<input name="staffHourlyCost" type="number" min="0" step="0.01" defaultValue={String(settings.staffHourlyCost || "0")} className={input} /></label>
        <label className="text-sm font-medium text-slate-700">Minutes saved per conversation<input name="minutesSavedPerConversation" type="number" min="0" defaultValue={String(settings.minutesSavedPerConversation || "5")} className={input} /></label>
        <div className="grid gap-3 md:col-span-2 sm:grid-cols-2">{["Clinic records separated", "Encrypted credentials", "Role-based access", "Deletion requests recorded"].map(item => <div key={item} className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800"><ShieldCheck size={15} />{item}</div>)}</div>{result}<PrimaryButton type="submit"><Save size={15} />Save controls</PrimaryButton>
      </form></SectionCard>}
    </>}
  </PageContent></div>;
}
