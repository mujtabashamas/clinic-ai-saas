"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logoutAction } from "@/app/login/actions";
import { Activity, BarChart3, CalendarDays, CirclePlus, FileCheck2, HeartPulse, LayoutDashboard, LogOut, MessageCircle, Settings, ShieldCheck, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AuthSession } from "@/lib/auth";

const clinicGroups = [
  {
    label: "WORKSPACE",
    items: [
      ["Overview", LayoutDashboard, "/dashboard"],
      ["Conversations", MessageCircle, "/calls"],
      ["Contacts", Users, "/leads"],
      ["Appointments", CalendarDays, "/schedule"],
    ],
  },
  {
    label: "CLINIC TOOLS",
    items: [
      ["Campaigns", Activity, "/campaigns"],
      ["Knowledge base", ShieldCheck, "/knowledge"],
      ["Reports", BarChart3, "/reports"],
      ["Compliance", FileCheck2, "/compliance"],
      ["Settings", Settings, "/settings"],
    ],
  },
] as const;

const adminGroups = [
  {
    label: "PLATFORM",
    items: [
      ["Overview", LayoutDashboard, "/admin"],
      ["Clinics & accounts", Users, "/admin#clinics"],
      ["Usage & costs", BarChart3, "/admin#usage"],
      ["Add a clinic", CirclePlus, "/onboarding"],
      ["System status", ShieldCheck, "/admin/system"],
    ],
  },
] as const;

export default function Sidebar({ session }: { session: AuthSession | null }) {
  const path = usePathname();
  const [hash, setHash] = useState("");
  useEffect(() => {
    const update = () => setHash(window.location.hash);
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, [path]);
  const admin = session?.role === "platform_admin";
  const groups = admin ? adminGroups : clinicGroups;

  function activeLink(href: string) {
    if (href === "/admin") return path === "/admin" && !hash;
    if (href.startsWith("/admin#")) return path === "/admin" && hash === href.slice("/admin".length);
    return path === href || path.startsWith(`${href}/`);
  }

  return (
    <aside className="app-sidebar fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col md:flex">
      <div className="flex h-[76px] items-center gap-3 border-b border-white/10 px-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-gradient-to-br from-sky-300/25 to-blue-500/10 text-sky-200 ring-1 ring-white/10"><HeartPulse size={20} /></span>
        <div><p className="text-[15px] font-semibold tracking-tight text-white">Clinic AI</p><p className="mt-0.5 text-[11px] font-medium tracking-wide text-blue-100/55">{admin ? "PLATFORM CONSOLE" : "CLINIC WORKSPACE"}</p></div>
      </div>

      <div className="mx-3 mt-4 rounded-2xl border border-white/[0.09] bg-white/[0.055] p-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-300/25 to-blue-400/10 text-sm font-semibold text-sky-100 ring-1 ring-white/10">{(session?.clinicName || "P").charAt(0).toUpperCase()}</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-white">{session?.clinicName || "Platform Admin"}</span><span className="mt-0.5 block truncate text-xs text-blue-100/55">{admin ? "Administrator" : session?.name}</span></span>
          <span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.7)]" />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5">
        {groups.filter((group) => admin || group.label !== "PLATFORM").map((group, groupIndex) => (
          <div key={group.label} className={cn(groupIndex > 0 && "mt-6 border-t border-white/[0.07] pt-5")}>
            <p className="mb-2.5 px-3 text-[10px] font-bold tracking-[0.16em] text-blue-100/40">{group.label}</p>
            <div className="space-y-1">
              {group.items.filter(([, , href]) => session?.role !== "staff" || !["/campaigns", "/reports", "/compliance", "/settings"].includes(href)).map(([label, Icon, href]) => {
                const active = activeLink(href);
                return (
                  <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("group flex items-center gap-3 rounded-xl px-3 py-[10px] text-[13px] font-medium", active ? "bg-white/[0.13] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)]" : "text-blue-50/65 hover:bg-white/[0.07] hover:text-white")}>
                    <Icon size={17} strokeWidth={active ? 2.2 : 1.8} className={cn("shrink-0 transition-colors", active ? "text-sky-200" : "text-blue-100/50 group-hover:text-sky-100")} />
                    <span className="flex-1">{label}</span>
                    {active && <span className="h-1.5 w-1.5 rounded-full bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.8)]" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-sky-300/[0.12] to-transparent px-3 py-2.5 text-xs font-medium text-blue-100/75"><span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_9px_rgba(110,231,183,0.65)]" />Workspace online</div>
        <form action={logoutAction}>
          <button type="submit" className="ui-interactive flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.12] px-3 py-2.5 text-[13px] font-medium text-white/65 hover:border-white/20 hover:bg-white/[0.07] hover:text-white"><LogOut size={15} />Log out</button>
        </form>
      </div>
    </aside>
  );
}
