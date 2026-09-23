"use client";

import TopBar from "@/components/TopBar";
import { ErrorState, LoadingState, PageContent, SectionCard, SectionHeader, StatusBadge } from "@/components/ui/ClinicUI";
import { useApiResource } from "@/components/ui/useApiResource";
import { Bot, Cloud, Database, HardDrive, LockKeyhole, RefreshCw } from "lucide-react";

type Diagnostics = { ok:boolean; checks:{database:boolean;storage:boolean;vertexAi:boolean}; checkedAt:string };

export default function SystemStatusPage() {
  const resource=useApiResource<Diagnostics>("/api/platform/diagnostics");
  return <div className="min-h-screen bg-slate-50"><TopBar title="System status" subtitle="Platform services and infrastructure"/><PageContent>
    {resource.loading&&!resource.data?<LoadingState label="Checking services…"/>:resource.error?<ErrorState message={resource.error} onRetry={resource.refresh}/>:resource.data&&<>
      <div className={`flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between ${resource.data.ok?"border-emerald-200 bg-emerald-50":"border-amber-200 bg-amber-50"}`}><div><div className="flex items-center gap-2"><StatusBadge tone={resource.data.ok?"green":"amber"}>{resource.data.ok?"All core services online":"Service needs attention"}</StatusBadge></div><p className="mt-2 text-sm text-slate-600">Last checked {new Date(resource.data.checkedAt).toLocaleString("en-SG")}</p></div><button type="button" onClick={resource.refresh} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"><RefreshCw size={15}/>Check again</button></div>

      <div className="grid gap-4 md:grid-cols-3"><Service icon={Database} name="Database" detail="Clinic records and reporting" ready={resource.data.checks.database}/><Service icon={HardDrive} name="Document storage" detail="Clinic knowledge files" ready={resource.data.checks.storage}/><Service icon={Bot} name="Vertex AI" detail="Knowledge base answers" ready={resource.data.checks.vertexAi}/></div>

      <SectionCard><SectionHeader title="Platform setup" description="Shared services used by all clinic workspaces."/><div className="grid gap-5 p-5 sm:grid-cols-2"><Info icon={Cloud} title="Google Cloud" text="The application, database and documents run in the platform Google Cloud project."/><Info icon={LockKeyhole} title="Data protection" text="Clinic data is separated by workspace. Passwords and connection credentials are protected."/><Info icon={Database} title="Automated jobs" text="Message delivery and data-retention checks run automatically in the background."/><Info icon={Bot} title="Clinic connections" text="WhatsApp and Google Calendar are connected separately inside each clinic account."/></div></SectionCard>
    </>}
  </PageContent></div>;
}

function Service({icon:Icon,name,detail,ready}:{icon:typeof Database;name:string;detail:string;ready:boolean}){return <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-start justify-between"><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${ready?"bg-emerald-50 text-emerald-600":"bg-amber-50 text-amber-600"}`}><Icon size={18}/></span><StatusBadge tone={ready?"green":"amber"}>{ready?"Online":"Check required"}</StatusBadge></div><h2 className="mt-4 font-semibold text-slate-900">{name}</h2><p className="mt-1 text-sm text-slate-500">{detail}</p></div>}
function Info({icon:Icon,title,text}:{icon:typeof Cloud;title:string;text:string}){return <div className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Icon size={18}/></span><div><h3 className="font-semibold text-slate-900">{title}</h3><p className="mt-1 text-sm leading-6 text-slate-600">{text}</p></div></div>}
