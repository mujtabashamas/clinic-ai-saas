"use client";
/* eslint-disable @next/next/no-html-link-for-pages -- API-generated download */
import { FormEvent, useState } from "react";
import TopBar from "@/components/TopBar";
import { EmptyState, ErrorState, LoadingState, PageContent, PrimaryButton, SectionCard, SectionHeader, StatusBadge } from "@/components/ui/ClinicUI";
import { submitApi, useApiResource } from "@/components/ui/useApiResource";
import { Check, Download, Plus, ShieldCheck } from "lucide-react";

type RequestRow = { id:string; request_type:string; status:string; requested_by:string|null; contact_name:string|null; phone:string|null; created_at:string };
type AuditLog = { id:number; action:string; resource_type:string; created_at:string };
type Contact = { id:string; name:string|null; phone:string };

export default function CompliancePage() {
  const resource = useApiResource<{ requests:RequestRow[]; auditLogs:AuditLog[] }>("/api/compliance");
  const contacts = useApiResource<{ contacts:Contact[] }>("/api/contacts");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); const form = event.currentTarget;
    try {
      await submitApi("/api/compliance", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(Object.fromEntries(new FormData(form))) });
      form.reset(); setShow(false); void resource.refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Request could not be created"); }
  }

  return <div className="min-h-screen bg-slate-50"><TopBar title="Compliance" subtitle="Privacy requests, exports and audit history" /><PageContent>
    {resource.loading && !resource.data ? <LoadingState /> : resource.error ? <ErrorState message={resource.error} onRetry={resource.refresh} /> : <>
      <div className="grid gap-4 sm:grid-cols-3">{[["Access controls", "Enabled"], ["Encrypted storage", "Enabled"], ["Open requests", String(resource.data?.requests.filter(item => item.status === "open").length || 0)]].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5"><ShieldCheck className="text-blue-600" size={19} /><p className="mt-3 text-sm text-slate-500">{label}</p><p className="mt-1 text-xl font-semibold text-slate-900">{value}</p></div>)}</div>

      <SectionCard><SectionHeader title="Data requests" description="Record and track access, correction, export or deletion requests." action={<div className="flex flex-wrap gap-2"><a href="/api/compliance/export" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"><Download size={15} />Export clinic data</a><PrimaryButton onClick={() => setShow(!show)}><Plus size={15} />New request</PrimaryButton></div>} />
        {show && <form onSubmit={create} className="grid gap-4 border-b border-slate-100 bg-slate-50 p-5 sm:grid-cols-2"><label className="text-sm font-medium text-slate-700">Request type<select name="requestType" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5"><option value="access">Access</option><option value="export">Export</option><option value="correction">Correction</option><option value="deletion">Deletion</option><option value="consent_withdrawal">Consent withdrawal</option></select></label><label className="text-sm font-medium text-slate-700">Contact<select name="contactId" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5"><option value="">No contact selected</option>{contacts.data?.contacts.map(contact => <option key={contact.id} value={contact.id}>{contact.name || contact.phone} · {contact.phone}</option>)}</select></label><label className="text-sm font-medium text-slate-700">Requested by<input name="requestedBy" required className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label><label className="text-sm font-medium text-slate-700">Notes<input name="notes" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>{error && <p className="text-sm text-rose-700 sm:col-span-2">{error}</p>}<PrimaryButton type="submit">Save request</PrimaryButton></form>}
        {!resource.data?.requests.length ? <EmptyState title="No data requests" detail="Requests will be recorded here with an audit trail." /> : <div className="divide-y divide-slate-100">{resource.data.requests.map(row => <div key={row.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center"><div className="flex-1"><p className="font-semibold capitalize text-slate-900">{row.request_type.replaceAll("_", " ")}</p><p className="mt-1 text-sm text-slate-500">{row.requested_by || row.contact_name || row.phone || "Not specified"} · {new Date(row.created_at).toLocaleDateString("en-SG")}</p></div><StatusBadge tone={row.status === "completed" ? "green" : "amber"}>{row.status}</StatusBadge>{row.status !== "completed" && <button onClick={async () => { await submitApi(`/api/compliance/${row.id}`, { method:"PATCH" }); void resource.refresh(); }} className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600"><Check size={14} />Complete</button>}</div>)}</div>}
      </SectionCard>

      <SectionCard><SectionHeader title="Audit history" description="Recent security and operational actions for this clinic." />{!resource.data?.auditLogs.length ? <EmptyState title="No audit entries yet" /> : <div className="divide-y divide-slate-100">{resource.data.auditLogs.map(log => <div key={log.id} className="flex items-center justify-between gap-4 px-5 py-3"><div><p className="text-sm font-semibold capitalize text-slate-800">{log.action.replaceAll(".", " ")}</p><p className="text-xs text-slate-500">{log.resource_type}</p></div><time className="text-xs text-slate-500">{new Date(log.created_at).toLocaleString("en-SG")}</time></div>)}</div>}</SectionCard>
    </>}
  </PageContent></div>;
}
