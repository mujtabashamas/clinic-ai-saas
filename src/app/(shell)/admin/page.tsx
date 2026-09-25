"use client";

import Link from "next/link";
import TopBar from "@/components/TopBar";
import { EmptyState, ErrorState, LoadingState, PageContent, PrimaryLink, SectionCard, SectionHeader, StatCard } from "@/components/ui/ClinicUI";
import { useApiResource } from "@/components/ui/useApiResource";
import type { AdminClinic } from "@/components/admin/ClinicTable";
import type { LucideIcon } from "lucide-react";
import { Activity, ArrowRight, BarChart3, Building2, CalendarDays, CircleCheck, CircleDashed, MessageCircle, Plus, Settings2, Users } from "lucide-react";

export default function AdminPage() {
  const resource = useApiResource<{ clinics: AdminClinic[] }>("/api/clinics");
  const clinics = resource.data?.clinics ?? [];
  const connectedWhatsApp = clinics.filter((clinic) => clinic.whatsapp_status === "connected").length;
  const connectedCalendars = clinics.filter((clinic) => clinic.calendar_status === "connected").length;
  const totalDocuments = clinics.reduce((sum, clinic) => sum + Number(clinic.document_count || 0), 0);
  const activeClinics = clinics.filter((clinic) => clinic.status === "active" || clinic.status === "demo").length;
  const users = clinics.reduce((sum, clinic) => sum + Number(clinic.user_count || 0), 0);
  const messages = clinics.reduce((sum, clinic) => sum + Number(clinic.message_count || 0), 0);
  const cost = clinics.reduce((sum, clinic) => sum + Number(clinic.estimated_cost_usd || 0), 0);

  return <div className="min-h-screen bg-slate-50"><TopBar title="Platform overview" subtitle="A quick view of your clinic accounts"/><PageContent>
    {resource.loading && !resource.data ? <LoadingState label="Loading platform…"/> : resource.error ? <ErrorState message={resource.error} onRetry={resource.refresh}/> : <>
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#123a60] via-[#164b75] to-[#17649a] px-5 py-6 text-white shadow-[0_18px_38px_-28px_rgba(18,58,96,0.8)] sm:px-7">
        <div className="pointer-events-none absolute -right-8 -top-20 h-64 w-64 rounded-full border border-white/10 bg-white/[0.035]"/>
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-200">Platform administration</p><h2 className="mt-1.5 text-2xl font-semibold tracking-tight">{clinics.length ? `${clinics.length} clinic workspace${clinics.length === 1 ? "" : "s"}` : "Add your first clinic"}</h2><p className="mt-1.5 text-sm text-blue-100/75">Manage each clinic from its own account and settings.</p></div>
          <PrimaryLink href="/onboarding" className="shrink-0 bg-white text-blue-700 hover:bg-blue-50"><Plus size={15}/>Add clinic</PrimaryLink>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active clinics" value={activeClinics} detail={`${clinics.length} accounts`} icon={Building2}/>
        <StatCard label="Clinic users" value={users} icon={Users}/>
        <StatCard label="Messages" value={messages.toLocaleString()} detail="All accounts" icon={MessageCircle}/>
        <StatCard label="Estimated cost" value={`US$${cost.toFixed(2)}`} detail="This month" icon={BarChart3}/>
      </div>

      {!clinics.length ? <EmptyState title="No clinics yet" detail="Create a clinic account to get started."/> : <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <SectionCard><SectionHeader title="Setup status" description="Connections and knowledge across clinic accounts."/><div className="grid divide-y divide-slate-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0"><SetupMetric icon={CircleCheck} label="WhatsApp connected" value={`${connectedWhatsApp} of ${clinics.length}`} tone="green"/><SetupMetric icon={CalendarDays} label="Calendars connected" value={`${connectedCalendars} of ${clinics.length}`} tone="blue"/><SetupMetric icon={CircleDashed} label="Knowledge documents" value={String(totalDocuments)} tone="slate"/></div></SectionCard>
        <SectionCard><SectionHeader title="Quick links" description="Open a separate management page."/><div className="divide-y divide-slate-100">
          <QuickLink href="/admin/clinics" icon={Building2} title="Clinic accounts" detail="View accounts, users and connections"/>
          <QuickLink href="/admin/usage" icon={Activity} title="Usage & costs" detail="Review monthly usage and estimates"/>
          <QuickLink href="/admin/system" icon={Settings2} title="System status" detail="Check platform services"/>
        </div></SectionCard>
      </div>}
    </>}
  </PageContent></div>;
}

function SetupMetric({icon: Icon,label,value,tone}:{icon:LucideIcon;label:string;value:string;tone:"green"|"blue"|"slate"}) {
  const colors={green:"bg-emerald-50 text-emerald-600",blue:"bg-blue-50 text-blue-600",slate:"bg-slate-100 text-slate-500"};
  return <div className="flex items-center gap-3 px-4 py-4"><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${colors[tone]}`}><Icon size={16}/></span><div className="min-w-0"><p className="truncate text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-semibold text-slate-900">{value}</p></div></div>;
}

function QuickLink({href,icon:Icon,title,detail}:{href:string;icon:LucideIcon;title:string;detail:string}) {
  return <Link href={href} className="ui-row group flex items-center gap-3 px-4 py-3.5 hover:bg-slate-50"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Icon size={16}/></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-800">{title}</span><span className="mt-0.5 block truncate text-xs text-slate-500">{detail}</span></span><ArrowRight size={15} className="text-slate-400 group-hover:text-blue-600"/></Link>;
}
