"use client";

import Link from "next/link";
import TopBar from "@/components/TopBar";
import { EmptyState, ErrorState, LoadingState, PageContent, PrimaryLink, SectionCard, SectionHeader, StatCard, StatusBadge } from "@/components/ui/ClinicUI";
import { useApiResource } from "@/components/ui/useApiResource";
import { Activity, Building2, CalendarCheck, ChevronRight, CircleCheck, CircleDashed, CreditCard, MessageCircle, Plus, Users } from "lucide-react";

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
      <section className="overflow-hidden rounded-2xl bg-[#123a60] px-6 py-6 text-white shadow-sm sm:px-8"><div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-medium text-blue-200">Platform admin</p><h2 className="mt-1 text-2xl font-semibold">{clinics.length ? `${clinics.length} clinic workspace${clinics.length === 1 ? "" : "s"}` : "Add your first clinic"}</h2><p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/75">Create clinic accounts, check setup progress and monitor usage from one place.</p></div><PrimaryLink href="/onboarding" className="shrink-0 bg-white text-blue-700 hover:bg-blue-50"><Plus size={15}/>Add clinic</PrimaryLink></div></section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Active clinics" value={active} detail={`${clinics.length} total`} icon={Building2}/><StatCard label="Clinic users" value={users} icon={Users}/><StatCard label="Messages" value={messages} detail="All clinic records" icon={MessageCircle}/><StatCard label="Estimated cost" value={`US$${cost.toFixed(2)}`} detail="This month" icon={CreditCard}/></div>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <SectionCard><SectionHeader title="Clinic readiness" description="What is connected for each clinic." />{!clinics.length ? <EmptyState title="No clinics yet" detail="Add a clinic to start its setup." /> : <div className="divide-y divide-slate-100">{clinics.slice(0,6).map(item => <Link href={`/admin/${item.id}`} key={item.id} className="flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 font-semibold text-blue-700">{item.name.charAt(0)}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="truncate font-semibold text-slate-900">{item.name}</p><StatusBadge tone={item.status === "active" ? "green" : item.status === "demo" ? "blue" : "amber"}>{item.status}</StatusBadge></div><div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500"><Ready label="WhatsApp" ready={item.whatsapp_status === "connected"}/><Ready label="Calendar" ready={item.calendar_status === "connected"}/><Ready label="Knowledge" ready={Number(item.document_count) > 0}/></div></div><ChevronRight size={17} className="text-slate-400"/></Link>)}</div>}</SectionCard>

        <SectionCard><SectionHeader title="Platform summary" description="Current setup across all clinics." /><div className="space-y-1 p-3"><SummaryRow icon={CircleCheck} label="WhatsApp connected" value={`${connected} of ${clinics.length}`} tone="green"/><SummaryRow icon={CalendarCheck} label="Calendars connected" value={`${clinics.filter(item => item.calendar_status === "connected").length} of ${clinics.length}`} tone="blue"/><SummaryRow icon={Activity} label="Open handovers" value={String(clinics.reduce((sum,item) => sum + Number(item.handover_count || 0),0))} tone="amber"/><SummaryRow icon={CircleDashed} label="Documents ready" value={String(clinics.reduce((sum,item) => sum + Number(item.document_count || 0),0))} tone="slate"/></div><div className="border-t border-slate-100 p-4"><Link href="/admin/system" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600">View system status <ChevronRight size={14}/></Link></div></SectionCard>
      </div>

      <SectionCard><SectionHeader title="All clinics" description="Accounts, activity and monthly usage." action={<PrimaryLink href="/onboarding"><Plus size={15}/>Add clinic</PrimaryLink>}/>{!clinics.length ? <EmptyState title="No clinics yet" detail="Add the first clinic workspace to begin." /> : <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr>{["Clinic","Status","Users","Contacts","Appointments","Messages","Monthly usage","Cost",""].map((head,index) => <th key={`${head}-${index}`} className="px-5 py-3 font-semibold">{head}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{clinics.map(item => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-5 py-4"><p className="font-semibold text-slate-900">{item.name}</p><p className="mt-1 text-xs text-slate-500">{item.slug}</p></td><td className="px-5 py-4"><StatusBadge tone={item.status === "active" ? "green" : item.status === "demo" ? "blue" : "amber"}>{item.status}</StatusBadge></td><td className="px-5 py-4 text-sm text-slate-600">{Number(item.user_count)}</td><td className="px-5 py-4 text-sm text-slate-600">{Number(item.contact_count)}</td><td className="px-5 py-4 text-sm text-slate-600">{Number(item.appointment_count)}</td><td className="px-5 py-4 text-sm text-slate-600">{Number(item.message_count)}</td><td className="px-5 py-4 text-sm text-slate-600">{Number(item.usage_this_month).toLocaleString()}</td><td className="px-5 py-4 text-sm font-semibold text-slate-900">US${Number(item.estimated_cost_usd).toFixed(2)}</td><td className="px-5 py-4"><Link href={`/admin/${item.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600">Manage <ChevronRight size={15}/></Link></td></tr>)}</tbody></table></div>}</SectionCard>
    </>}
  </PageContent></div>;
}

function Ready({label,ready}:{label:string;ready:boolean}) { return <span className={`inline-flex items-center gap-1 ${ready ? "text-emerald-700" : "text-slate-400"}`}>{ready ? <CircleCheck size={13}/> : <CircleDashed size={13}/>} {label}</span>; }

function SummaryRow({icon:Icon,label,value,tone}:{icon:typeof Activity;label:string;value:string;tone:"green"|"blue"|"amber"|"slate"}) {
  const colors={green:"bg-emerald-50 text-emerald-600",blue:"bg-blue-50 text-blue-600",amber:"bg-amber-50 text-amber-600",slate:"bg-slate-100 text-slate-500"};
  return <div className="flex items-center gap-3 rounded-xl px-3 py-3"><span className={`flex h-9 w-9 items-center justify-center rounded-lg ${colors[tone]}`}><Icon size={16}/></span><p className="flex-1 text-sm font-medium text-slate-700">{label}</p><p className="text-sm font-semibold text-slate-900">{value}</p></div>;
}
