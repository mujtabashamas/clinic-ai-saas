"use client";

import Link from "next/link";
import TopBar from "@/components/TopBar";
import { DemoBanner, EmptyState, ErrorState, LoadingState, PageContent, SectionCard, SectionHeader, StatCard, StatusBadge } from "@/components/ui/ClinicUI";
import { useApiResource } from "@/components/ui/useApiResource";
import { ArrowRight, Bot, CalendarDays, Clock3, MessageCircle, UserRound } from "lucide-react";

type DashboardResponse = { clinic: { name: string; status: string }; summary: { contacts: number; open_conversations: number; handovers: number; appointments_today: number; messages_today: number; usage_this_month: number; estimated_cost_usd: number } };
type Conversation = { id: string; contact_name: string | null; phone: string; last_message: string | null; last_message_at: string; status: string; handover_state: string };
type Appointment = { id: string; contact_name: string | null; service: string; starts_at: string; status: string };

function shortTime(value: string) { return new Intl.DateTimeFormat("en-SG", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Singapore" }).format(new Date(value)); }
function relativeTime(value: string) { const minutes = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60_000)); return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr`; }

export default function DashboardPage() {
  const dashboard = useApiResource<DashboardResponse>("/api/dashboard");
  const inbox = useApiResource<{ conversations: Conversation[] }>("/api/conversations");
  const appointments = useApiResource<{ appointments: Appointment[] }>("/api/appointments");
  const clinicName = dashboard.data?.clinic?.name ?? "Clinic workspace";

  return <div className="min-h-screen bg-slate-50"><TopBar title="Overview" subtitle={`${clinicName} · Singapore`} /><PageContent>
    {dashboard.loading ? <LoadingState label="Loading clinic overview…" /> : dashboard.error ? <ErrorState message={dashboard.error} onRetry={dashboard.refresh} /> : dashboard.data && <>
      {dashboard.data.clinic.status === "demo" && <DemoBanner />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Messages today" value={dashboard.data.summary.messages_today} detail={`${dashboard.data.summary.open_conversations} open conversations`} icon={MessageCircle} /><StatCard label="Appointments today" value={dashboard.data.summary.appointments_today} icon={CalendarDays} tone="green" /><StatCard label="Needs staff" value={dashboard.data.summary.handovers} detail="Handover requests" icon={UserRound} tone="amber" /><StatCard label="Assistant usage" value={dashboard.data.summary.usage_this_month.toLocaleString()} detail="This month" icon={Bot} /></div>
    </>}
    <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
      <SectionCard><SectionHeader title="Recent conversations" description="Latest WhatsApp activity" action={<Link href="/calls" className="flex items-center gap-1 text-sm font-semibold text-blue-600">View inbox <ArrowRight size={14} /></Link>} />
        {inbox.loading ? <div className="p-5 text-sm text-slate-500">Loading conversations…</div> : inbox.error ? <div className="p-5 text-sm text-rose-700">{inbox.error}</div> : !inbox.data?.conversations.length ? <EmptyState title="No conversations yet" detail="New WhatsApp conversations will appear here." /> : <div className="divide-y divide-slate-100">{inbox.data.conversations.slice(0, 4).map((item) => <div key={item.id} className="flex items-center gap-3 px-5 py-4"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">{(item.contact_name || item.phone).charAt(0)}</span><div className="min-w-0 flex-1"><div className="flex gap-2"><p className="truncate text-sm font-semibold text-slate-900">{item.contact_name || item.phone}</p><span className="text-xs text-slate-400">{relativeTime(item.last_message_at)}</span></div><p className="mt-1 truncate text-sm text-slate-500">{item.last_message || "No messages yet"}</p></div><StatusBadge tone={item.handover_state !== "none" ? "amber" : item.status === "resolved" ? "green" : "blue"}>{item.handover_state !== "none" ? "Needs staff" : item.status}</StatusBadge></div>)}</div>}
      </SectionCard>
      <SectionCard><SectionHeader title="Today’s appointments" description="Singapore time" action={<Link href="/schedule" className="flex items-center gap-1 text-sm font-semibold text-blue-600">Open schedule <ArrowRight size={14} /></Link>} />
        {appointments.loading ? <div className="p-5 text-sm text-slate-500">Loading appointments…</div> : appointments.error ? <div className="p-5 text-sm text-rose-700">{appointments.error}</div> : !appointments.data?.appointments.length ? <EmptyState title="No appointments" detail="Bookings will appear here once they are created." /> : <div className="divide-y divide-slate-100">{appointments.data.appointments.slice(0, 4).map((item) => <div key={item.id} className="flex items-center gap-3 px-5 py-4"><p className="w-12 text-sm font-semibold text-slate-900">{shortTime(item.starts_at)}</p><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-slate-900">{item.contact_name || "Unassigned patient"}</p><p className="mt-1 truncate text-xs text-slate-500">{item.service}</p></div><StatusBadge tone={item.status === "confirmed" ? "green" : "amber"}>{item.status}</StatusBadge></div>)}</div>}
      </SectionCard>
    </div>
    {dashboard.data && <div className="grid gap-5 lg:grid-cols-[1fr_340px]"><SectionCard className="p-5"><div className="flex items-center justify-between"><div><h2 className="font-semibold text-slate-900">Clinic activity</h2><p className="mt-1 text-sm text-slate-500">Current usage</p></div><Link href="/reports" className="text-sm font-semibold text-blue-600">View reports</Link></div><div className="mt-6 grid gap-5 sm:grid-cols-3"><div><p className="text-sm text-slate-500">Contacts</p><p className="mt-1 text-2xl font-semibold text-slate-900">{dashboard.data.summary.contacts}</p></div><div><p className="text-sm text-slate-500">Usage events</p><p className="mt-1 text-2xl font-semibold text-slate-900">{dashboard.data.summary.usage_this_month.toLocaleString()}</p></div><div><p className="text-sm text-slate-500">Estimated cost</p><p className="mt-1 text-2xl font-semibold text-slate-900">${Number(dashboard.data.summary.estimated_cost_usd).toFixed(2)}</p></div></div></SectionCard><SectionCard className="border-amber-200 bg-amber-50/70 p-5"><div className="flex items-center gap-2 text-amber-800"><Clock3 size={18} /><h2 className="font-semibold">Needs attention</h2></div><p className="mt-3 text-sm leading-6 text-amber-900/75">{dashboard.data.summary.handovers ? `${dashboard.data.summary.handovers} conversation${dashboard.data.summary.handovers === 1 ? "" : "s"} need a staff reply.` : "There are no pending handovers."}</p><Link href="/calls" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white">Open handovers <ArrowRight size={14} /></Link></SectionCard></div>}
  </PageContent></div>;
}
