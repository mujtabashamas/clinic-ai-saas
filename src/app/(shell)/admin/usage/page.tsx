"use client";

import TopBar from "@/components/TopBar";
import { ClinicTable, type AdminClinic } from "@/components/admin/ClinicTable";
import { EmptyState, ErrorState, LoadingState, PageContent, SectionCard, SectionHeader, StatCard } from "@/components/ui/ClinicUI";
import { useApiResource } from "@/components/ui/useApiResource";
import { Bot, MessageCircle, ReceiptText } from "lucide-react";

export default function AdminUsagePage() {
  const resource = useApiResource<{ clinics: AdminClinic[] }>("/api/clinics");
  const clinics = resource.data?.clinics ?? [];
  const messages = clinics.reduce((sum, clinic) => sum + Number(clinic.message_count || 0), 0);
  const usage = clinics.reduce((sum, clinic) => sum + Number(clinic.usage_this_month || 0), 0);
  const cost = clinics.reduce((sum, clinic) => sum + Number(clinic.estimated_cost_usd || 0), 0);

  return <div className="min-h-screen bg-slate-50"><TopBar title="Usage & costs" subtitle="Monthly activity and estimated provider costs"/><PageContent>
    {resource.loading && !resource.data ? <LoadingState label="Loading usage…"/> : resource.error ? <ErrorState message={resource.error} onRetry={resource.refresh}/> : <>
      <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Messages" value={messages.toLocaleString()} detail="All clinic accounts" icon={MessageCircle}/><StatCard label="AI usage" value={usage.toLocaleString()} detail="Recorded this month" icon={Bot}/><StatCard label="Estimated provider cost" value={`US$${cost.toFixed(2)}`} detail="All clinic accounts · this month" icon={ReceiptText} tone="green"/></div>
      <SectionCard><SectionHeader title="Usage by clinic" description="Monthly figures recorded by the platform."/>
        {clinics.length ? <ClinicTable clinics={clinics} view="usage"/> : <EmptyState title="No usage to show" detail="Clinic activity will appear here."/>}
      </SectionCard>
      <p className="px-1 text-xs leading-5 text-slate-500">Costs are estimates based on recorded usage. Check the provider invoices for final charges.</p>
    </>}
  </PageContent></div>;
}
