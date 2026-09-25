"use client";

import { useMemo, useState } from "react";
import TopBar from "@/components/TopBar";
import { ClinicTable, type AdminClinic } from "@/components/admin/ClinicTable";
import { EmptyState, ErrorState, LoadingState, PageContent, PrimaryLink, SectionCard, SectionHeader, StatCard } from "@/components/ui/ClinicUI";
import { useApiResource } from "@/components/ui/useApiResource";
import { Building2, CircleAlert, Plus, Search, Users } from "lucide-react";

export default function AdminClinicsPage() {
  const resource = useApiResource<{ clinics: AdminClinic[] }>("/api/clinics");
  const [query, setQuery] = useState("");
  const clinics = resource.data?.clinics ?? [];
  const visibleClinics = useMemo(() => clinics.filter((clinic) => `${clinic.name} ${clinic.slug}`.toLowerCase().includes(query.trim().toLowerCase())), [clinics, query]);
  const active = clinics.filter((clinic) => clinic.status === "active" || clinic.status === "demo").length;
  const attention = clinics.filter((clinic) => clinic.whatsapp_status !== "connected" || clinic.calendar_status !== "connected").length;
  const users = clinics.reduce((sum, clinic) => sum + Number(clinic.user_count || 0), 0);

  return <div className="min-h-screen bg-slate-50"><TopBar title="Clinic accounts" subtitle="Manage clinic workspaces and their setup"/><PageContent>
    {resource.loading && !resource.data ? <LoadingState label="Loading clinic accounts…"/> : resource.error ? <ErrorState message={resource.error} onRetry={resource.refresh}/> : <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm text-slate-500">Each clinic has its own users, WhatsApp and calendar settings.</p></div><PrimaryLink href="/onboarding"><Plus size={15}/>Add clinic</PrimaryLink></div>
      <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Clinic accounts" value={clinics.length} icon={Building2}/><StatCard label="Active workspaces" value={active} icon={Users} tone="green"/><StatCard label="Setup needs attention" value={attention} icon={CircleAlert} tone={attention ? "amber" : "green"}/></div>
      <SectionCard><SectionHeader title="All clinic accounts" description={`${visibleClinics.length} of ${clinics.length} accounts`} action={<label className="relative block w-full sm:w-64"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search clinics" aria-label="Search clinics" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50"/></label>}/>
        {!clinics.length ? <EmptyState title="No clinic accounts" detail="Create the first clinic workspace."/> : !visibleClinics.length ? <EmptyState title="No matching clinics" detail="Try another clinic name."/> : <ClinicTable clinics={visibleClinics} view="accounts"/>}
      </SectionCard>
    </>}
  </PageContent></div>;
}
