"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/login/actions";
import { BarChart3, Building2, CalendarDays, CirclePlus, FileCheck2, HeartPulse, LayoutDashboard, LogOut, Megaphone, MessageCircle, Settings, ShieldCheck, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AuthSession } from "@/lib/auth";

const groups = [
  {
    label: "Clinic",
    items: [
      ["Overview", LayoutDashboard, "/dashboard"],
      ["Conversations", MessageCircle, "/calls"],
      ["Contacts", Users, "/leads"],
      ["Appointments", CalendarDays, "/schedule"],
      ["Campaigns", Megaphone, "/campaigns"],
      ["Knowledge base", ShieldCheck, "/knowledge"],
      ["Reports", BarChart3, "/reports"],
      ["Compliance", FileCheck2, "/compliance"],
      ["Settings", Settings, "/settings"],
    ],
  },
  {
    label: "Platform",
    items: [
      ["Overview", LayoutDashboard, "/admin"],
      ["Add clinic", CirclePlus, "/onboarding"],
      ["System status", ShieldCheck, "/admin/system"],
    ],
  },
] as const;

export default function Sidebar({session}:{session:AuthSession|null}) {
  const path = usePathname();

  return (
    <aside className="app-sidebar fixed inset-y-0 left-0 z-40 hidden w-64 flex-col md:flex">
      <div className="flex h-[72px] items-center gap-3 border-b border-white/10 px-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-blue-200 ring-1 ring-white/10"><HeartPulse size={20} /></span>
        <div><p className="text-base font-semibold text-white">Clinic AI</p><p className="text-xs text-blue-100/60">Healthcare workspace</p></div>
      </div>

      <div className="px-3 pt-4">
        <div className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-3 text-left">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-400/15 text-sm font-semibold text-blue-100">{(session?.clinicName||"P").charAt(0)}</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-white">{session?.clinicName||"Platform Admin"}</span><span className="block truncate text-xs text-white/50">{session?.role==="platform_admin"?"Platform management":session?.name}</span></span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {groups.filter((group)=>session?.role==="platform_admin"?group.label==="Platform":group.label==="Clinic").map((group, groupIndex) => (
          <div key={group.label} className={cn(groupIndex > 0 && "mt-5 border-t border-white/[0.07] pt-5")}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-100/45">{group.label}</p>
            <div className="space-y-1">
              {group.items.filter(([, ,href])=>session?.role!=="staff"||!["/campaigns","/reports","/compliance","/settings"].includes(href)).map(([label, Icon, href]) => {
                const active = href === "/admin" ? path === "/admin" || (path.startsWith("/admin/") && path !== "/admin/system") : path === href || path.startsWith(`${href}/`);
                return (
                  <Link key={href} href={href} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition", active ? "bg-white/10 text-white shadow-sm" : "text-blue-50/70 hover:bg-white/[0.06] hover:text-white")}>
                    <Icon size={17} className={active ? "text-blue-200" : "text-blue-100/55"} />
                    <span className="flex-1">{label}</span>
                    {active && <span className="h-1.5 w-1.5 rounded-full bg-blue-300" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 flex items-center gap-2 rounded-xl bg-blue-400/10 px-3 py-2.5 text-xs font-medium text-blue-100"><span className="h-2 w-2 rounded-full bg-blue-300" />Secure workspace</div>
        <form action={logoutAction}>
          <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-sm font-medium text-white/65 transition hover:bg-white/[0.06] hover:text-white"><LogOut size={15} />Log out</button>
        </form>
      </div>
    </aside>
  );
}
