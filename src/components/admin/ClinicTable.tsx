import Link from "next/link";
import { ChevronRight, CircleCheck, CircleDashed } from "lucide-react";
import { StatusBadge } from "@/components/ui/ClinicUI";

export type AdminClinic = {
  id: string;
  name: string;
  slug: string;
  status: string;
  user_count: number;
  contact_count: number;
  message_count: number;
  appointment_count: number;
  document_count: number;
  usage_this_month: number | string;
  estimated_cost_usd: number | string;
  whatsapp_status: string | null;
  calendar_status: string | null;
};

export function ClinicTable({ clinics, view }: { clinics: AdminClinic[]; view: "accounts" | "usage" }) {
  const headings = view === "accounts"
    ? ["Clinic", "Status", "WhatsApp", "Calendar", "Users", "Contacts", "Appointments", ""]
    : ["Clinic", "Messages", "AI usage", "Estimated cost", ""];

  return <div className="overflow-x-auto">
    <table className={`w-full text-left ${view === "accounts" ? "min-w-[880px]" : "min-w-[680px]"}`}>
      <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500"><tr>{headings.map((heading, index) => <th key={`${heading}-${index}`} className="px-4 py-3 font-semibold">{heading}</th>)}</tr></thead>
      <tbody className="divide-y divide-slate-100">
        {clinics.map((clinic) => <tr key={clinic.id} className="ui-row">
          <td className="px-4 py-3.5"><p className="font-semibold text-slate-900">{clinic.name}</p><p className="mt-1 text-xs text-slate-500">{clinic.slug}</p></td>
          {view === "accounts" ? <>
            <td className="px-4 py-3.5"><StatusBadge tone={clinic.status === "active" ? "green" : clinic.status === "demo" ? "blue" : "amber"}>{clinic.status}</StatusBadge></td>
            <td className="px-4 py-3.5"><Connected ready={clinic.whatsapp_status === "connected"}/></td>
            <td className="px-4 py-3.5"><Connected ready={clinic.calendar_status === "connected"}/></td>
            <td className="px-4 py-3.5 text-sm text-slate-600">{Number(clinic.user_count)}</td>
            <td className="px-4 py-3.5 text-sm text-slate-600">{Number(clinic.contact_count)}</td>
            <td className="px-4 py-3.5 text-sm text-slate-600">{Number(clinic.appointment_count)}</td>
          </> : <>
            <td className="px-4 py-3.5 text-sm text-slate-600">{Number(clinic.message_count).toLocaleString()}</td>
            <td className="px-4 py-3.5 text-sm text-slate-600">{Number(clinic.usage_this_month).toLocaleString()}</td>
            <td className="px-4 py-3.5 text-sm font-semibold text-slate-900">US${Number(clinic.estimated_cost_usd).toFixed(2)}</td>
          </>}
          <td className="px-4 py-3.5"><Link href={`/admin/${clinic.id}`} className="ui-interactive inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-semibold text-blue-600 hover:bg-blue-50">Manage <ChevronRight size={15}/></Link></td>
        </tr>)}
      </tbody>
    </table>
  </div>;
}

function Connected({ ready }: { ready: boolean }) {
  return <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${ready ? "text-emerald-700" : "text-slate-400"}`}>
    {ready ? <CircleCheck size={14}/> : <CircleDashed size={14}/>} {ready ? "Connected" : "Not connected"}
  </span>;
}
