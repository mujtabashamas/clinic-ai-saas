"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/login/actions";
import { BarChart3, Building2, CalendarDays, CirclePlus, FileCheck2, HeartPulse, LayoutDashboard, LogOut, Menu, Megaphone, MessageCircle, Settings, ShieldCheck, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/auth";

const tabs = [["Overview", LayoutDashboard, "/dashboard"], ["Messages", MessageCircle, "/calls"], ["Appointments", CalendarDays, "/schedule"], ["Contacts", Users, "/leads"]] as const;
const drawerItems = [["Overview", LayoutDashboard, "/dashboard"], ["Conversations", MessageCircle, "/calls"], ["Appointments", CalendarDays, "/schedule"], ["Contacts", Users, "/leads"], ["Campaigns", Megaphone, "/campaigns"], ["Knowledge base", ShieldCheck, "/knowledge"], ["Reports", BarChart3, "/reports"], ["Compliance", FileCheck2, "/compliance"], ["Settings", Settings, "/settings"], ["Clinics", Building2, "/admin"]] as const;
const adminItems = [["Overview", LayoutDashboard, "/admin"], ["Add clinic", CirclePlus, "/onboarding"], ["System status", ShieldCheck, "/admin/system"]] as const;

export default function MobileNav({role}:{role?:UserRole}) {
  const path = usePathname();
  useEffect(() => { document.documentElement.removeAttribute("data-drawer"); document.body.style.overflow = ""; }, [path]);
  return <>
    <nav className={cn("app-mobile-nav fixed inset-x-0 bottom-0 z-40 grid border-t border-slate-200 bg-white/95 px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl md:hidden",role==="platform_admin"?"grid-cols-3":"grid-cols-5")}>
      {(role==="platform_admin"?adminItems:tabs).map(([label, Icon, href]) => { const active = href === "/admin" ? path === "/admin" || (path.startsWith("/admin/") && path !== "/admin/system") : path === href || path.startsWith(`${href}/`); return <Link key={href} href={href} className={cn("flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-medium", active ? "bg-blue-50 text-blue-700" : "text-slate-500")}><Icon size={18} /><span>{label}</span></Link>; })}
      {role!=="platform_admin"&&<button type="button" data-drawer-open className="flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-medium text-slate-500"><Menu size={18} /><span>More</span></button>}
    </nav>
    <div className="mobile-drawer fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
      <button type="button" data-drawer-close aria-label="Close menu" className="absolute inset-0 bg-slate-950/35 backdrop-blur-sm" />
      <aside className="mobile-drawer-panel absolute left-0 top-0 flex h-full w-[300px] max-w-[88vw] flex-col bg-[#123a60] text-white">
        <div className="flex h-[72px] items-center justify-between border-b border-white/10 px-4"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-blue-200"><HeartPulse size={19} /></span><div><p className="font-semibold">Clinic AI</p><p className="text-xs text-white/55">Healthcare workspace</p></div></div><button type="button" data-drawer-close aria-label="Close menu" className="flex h-9 w-9 items-center justify-center rounded-xl text-white/70 hover:bg-white/10"><X size={18} /></button></div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">{(role==="platform_admin"?adminItems:drawerItems.filter(([, ,href])=>href!=="/admin"&&(role!=="staff"||!["/campaigns","/reports","/compliance","/settings"].includes(href)))).map(([label, Icon, href]) => { const active = href === "/admin" ? path === "/admin" || (path.startsWith("/admin/") && path !== "/admin/system") : path === href || path.startsWith(`${href}/`); return <Link key={href} href={href} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium", active ? "bg-white/10 text-white" : "text-white/70")}><Icon size={17} /><span>{label}</span></Link>; })}</nav>
        <form action={logoutAction} className="border-t border-white/10 p-4"><button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-2.5 text-sm text-white/75"><LogOut size={15} />Log out</button></form>
      </aside>
    </div>
  </>;
}
