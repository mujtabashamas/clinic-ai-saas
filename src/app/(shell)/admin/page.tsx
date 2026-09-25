"use client";

import Link from "next/link";
import TopBar from "@/components/TopBar";
import { EmptyState, ErrorState, LoadingState, PageContent, PrimaryLink, SectionCard, SectionHeader, StatCard, StatusBadge } from "@/components/ui/ClinicUI";
import { useApiResource } from "@/components/ui/useApiResource";
import type { LucideIcon } from "lucide-react";
import { Building2, CalendarCheck, ChevronRight, CircleCheck, CircleDashed, CreditCard, MessageCircle, Plus, Users } from "lucide-react";

type Clinic = {
  id:string; name:string; slug:string; status:string; user_count:number; contact_count:number;
  message_count:number; appointment_count:number; document_count:number; handover_count:number;
  usage_this_month:number|string; estimated_cost_usd:number|string; whatsapp_status:string|null;
  calendar_status:string|null; last_activity_at:string|null; privacy_contact:string|null;
};

export default function AdminPage() {
  const resource = useApiResource<{ clinics:Clinic[] }>("/api/clinics");
  const clinics = resource.data?.clinics ?? [];
  const active = clinics.filter(item => item.status === "active" || item.status === "demo").length;
  const users = clinics.reduce((sum,item) => sum + Number(item.user_count || 0),0);
  const messages = clinics.reduce((sum,item) => sum + Number(item.message_count || 0),0);
  const cost = clinics.reduce((sum,item) => sum + Number(item.estimated_cost_usd || 0),0);
  const connected = clinics.filter(item => item.whatsapp_status === "connected").length;

  return <div className="min-h-screen bg-slate-50"><TopBar title="Platform overview" subtitle="Manage clinics and monitor the service" /><PageContent>
    {resource.loading && !resource.data ? <LoadingState label="Loading platform…" /> : resource.error ? <ErrorState message={resource.error} onRetry={resource.refresh} /> : <>
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#123a60] via-[#164b75] to-[#17649a] px-5 py-5 text-white shadow-[0_18px_38px_-28px_rgba(18,58,96,0.8)] sm:px-7"><div className="pointer-events-none absolute -right-8 -top-20 h-64 w-64 rounded-full border border-white/10 bg-white/[0.035]"/><div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-200">Platform administration</p><h2 className="mt-1.5 text-2xl font-semibold tracking-tight">{clinics.length ? `${clinics.length} clinic workspace${clinics.length === 1 ? "" : "s"}` : "Add your first clinic"}</h2><p className="mt-1.5 text-sm text-blue-100/75">Accounts, connections and usage in one place.</p></div><PrimaryLink href="/onboarding" className="shrink-0 bg-white text-blue-700 hover:bg-blue-50"><Plus size={15}/>Add clinic</PrimaryLink></div></section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Active clinics" value={active} detail={`${clinics.length} total`} icon={Building2}/><StatCard label="Clinic users" value={users} icon={Users}/><StatCard label="Messages" value={messages} detail="All clinic records" icon={MessageCircle}/><StatCard label="Estimated cost" value={`US$${cost.toFixed(2)}`} detail="This month" icon={CreditCard}/></div>

      <SectionCard id="usage"><SectionHeader title="Connections & usage" description="A quick health check across your clinic accounts." action={<Link href="/admin/system" className="ui-interactive inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-blue-600 hover:bg-blue-50">System status <ChevronRight size={14}/></Link>} /><div className="grid divide-y divide-slate-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"><SummaryRow icon={CircleCheck} label="WhatsApp" value={`${connected} / ${clinics.length}`} tone="green"/><SummaryRow icon={CalendarCheck} label="Calendars" value={`${clinics.filter(item => item.calendar_status === "connected").length} / ${clinics.length}`} tone="blue"/><SummaryRow icon={CircleDashed} label="Knowledge documents" value={String(clinics.reduce((sum,item) => sum + Number(item.document_count || 0),0))} tone="slate"/><SummaryRow icon={MessageCircle} label="Open handovers" value={String(clinics.reduce((sum,item) => sum + Number(item.handover_count || 0),0))} tone="amber"/></div></SectionCard>

      <SectionCard id="clinics"><SectionHeader title="Clinic accounts" description="Manage each clinic and check its activity." action={<PrimaryLink href="/onboarding"><Plus size={15}/>Add clinic</PrimaryLink>}/>{!clinics.length ? <EmptyState title="No clinics yet" detail="Add the first clinic workspace to begin." /> : <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr>{["Clinic","Status","Connections","Users","Contacts","Messages","Monthly usage","Cost",""].map((head,index) => <th key={`${head}-${index}`} className="px-4 py-3 font-semibold">{head}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{clinics.map(item => <tr key={item.id} className="ui-row"><td className="px-4 py-3.5"><p className="font-semibold text-slate-900">{item.name}</p><p className="mt-1 text-xs text-slate-500">{item.slug}</p></td><td className="px-4 py-3.5"><StatusBadge tone={item.status === "active" ? "green" : item.status === "demo" ? "blue" : "amber"}>{item.status}</StatusBadge></td><td className="px-4 py-3.5"><div className="flex flex-col gap-1 text-xs"><Ready label="WhatsApp" ready={item.whatsapp_status === "connected"}/><Ready label="Calendar" ready={item.calendar_status === "connected"}/></div></td><td className="px-4 py-3.5 text-sm text-slate-600">{Number(item.user_count)}</td><td className="px-4 py-3.5 text-sm text-slate-600">{Number(item.contact_count)}</td><td className="px-4 py-3.5 text-sm text-slate-600">{Number(item.message_count)}</td><td className="px-4 py-3.5 text-sm text-slate-600">{Number(item.usage_this_month).toLocaleString()}</td><td className="px-4 py-3.5 text-sm font-semibold text-slate-900">US${Number(item.estimated_cost_usd).toFixed(2)}</td><td className="px-4 py-3.5"><Link href={`/admin/${item.id}`} className="ui-interactive inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-semibold text-blue-600 hover:bg-blue-50">Manage <ChevronRight size={15}/></Link></td></tr>)}</tbody></table></div>}</SectionCard>
    </>}
  </PageContent></div>;
}

function Ready({label,ready}:{label:string;ready:boolean}) { return <span className={`inline-flex items-center gap-1 ${ready ? "text-emerald-700" : "text-slate-400"}`}>{ready ? <CircleCheck size={13}/> : <CircleDashed size={13}/>} {label}</span>; }

function SummaryRow({icon:Icon,label,value,tone}:{icon:LucideIcon;label:string;value:string;tone:"green"|"blue"|"amber"|"slate"}) {
  const colors={green:"bg-emerald-50 text-emerald-600",blue:"bg-blue-50 text-blue-600",amber:"bg-amber-50 text-amber-600",slate:"bg-slate-100 text-slate-500"};
  return <div className="flex items-center gap-3 px-4 py-3"><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${colors[tone]}`}><Icon size={16}/></span><p className="min-w-0 flex-1 text-sm font-medium text-slate-700">{label}</p><p className="text-sm font-semibold text-slate-900">{value}</p></div>;
}
