"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/login/actions";
import { Activity, BarChart3, CalendarDays, CirclePlus, FileCheck2, HeartPulse, LayoutDashboard, LogOut, Menu, MessageCircle, Settings, ShieldCheck, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/auth";

const tabs = [["Overview", LayoutDashboard, "/dashboard"], ["Messages", MessageCircle, "/calls"], ["Appointments", CalendarDays, "/schedule"], ["Contacts", Users, "/leads"]] as const;
const drawerItems = [["Overview", LayoutDashboard, "/dashboard"], ["Conversations", MessageCircle, "/calls"], ["Appointments", CalendarDays, "/schedule"], ["Contacts", Users, "/leads"], ["Campaigns", Activity, "/campaigns"], ["Knowledge base", ShieldCheck, "/knowledge"], ["Reports", BarChart3, "/reports"], ["Compliance", FileCheck2, "/compliance"], ["Settings", Settings, "/settings"]] as const;
const adminItems = [["Overview", LayoutDashboard, "/admin"], ["Clinics & accounts", Users, "/admin#clinics"], ["Usage & costs", BarChart3, "/admin#usage"], ["Add a clinic", CirclePlus, "/onboarding"], ["System status", ShieldCheck, "/admin/system"]] as const;
const adminTabs = [adminItems[0], adminItems[1], adminItems[2], adminItems[4]] as const;

export default function MobileNav({role}:{role?:UserRole}) {
  const path = usePathname();
  const [hash, setHash] = useState("");
  useEffect(() => { document.documentElement.removeAttribute("data-drawer"); document.body.style.overflow = ""; }, [path]);
  useEffect(() => { const update=()=>setHash(window.location.hash); update(); window.addEventListener("hashchange",update); return()=>window.removeEventListener("hashchange",update); },[path]);
  return <>
    <nav className={cn("app-mobile-nav fixed inset-x-0 bottom-0 z-40 grid border-t border-slate-200/80 bg-white/95 px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl md:hidden",role==="platform_admin"?"grid-cols-4":"grid-cols-5")}>
      {(role==="platform_admin"?adminTabs:tabs).map(([label, Icon, href]) => { const route = href.split("#")[0]; const active = href === "/admin" ? path === "/admin" && !hash : href.startsWith("/admin#") ? path === "/admin" && hash === href.slice("/admin".length) : route === "/admin" ? path === "/admin" || (path.startsWith("/admin/") && path !== "/admin/system") : path === route || path.startsWith(`${route}/`); return <Link key={href} href={href} className={cn("ui-interactive flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold", active ? "bg-blue-50 text-blue-700" : "text-slate-500")}><Icon size={18} /><span>{label}</span></Link>; })}
      {role!=="platform_admin"&&<button type="button" data-drawer-open className="ui-interactive flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold text-slate-500"><Menu size={18} /><span>More</span></button>}
    </nav>
    <div className="mobile-drawer fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
      <button type="button" data-drawer-close aria-label="Close menu" className="absolute inset-0 bg-slate-950/35 backdrop-blur-sm" />
      <aside className="mobile-drawer-panel absolute left-0 top-0 flex h-full w-[320px] max-w-[88vw] flex-col bg-gradient-to-b from-[#123a60] to-[#0b2945] text-white">
        <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-4"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-sky-200 ring-1 ring-white/10"><HeartPulse size={19} /></span><div><p className="font-semibold tracking-tight">Clinic AI</p><p className="text-[10px] font-semibold tracking-[0.14em] text-white/45">{role==="platform_admin"?"PLATFORM CONSOLE":"CLINIC WORKSPACE"}</p></div></div><button type="button" data-drawer-close aria-label="Close menu" className="ui-interactive flex h-9 w-9 items-center justify-center rounded-xl text-white/70 hover:bg-white/10"><X size={18} /></button></div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">{(role==="platform_admin"?adminItems:drawerItems.filter(([, ,href])=>role!=="staff"||!["/campaigns","/reports","/compliance","/settings"].includes(href))).map(([label, Icon, href]) => { const route = href.split("#")[0]; const active = href === "/admin" ? path === "/admin" && !hash : href.startsWith("/admin#") ? path === "/admin" && hash === href.slice("/admin".length) : route === "/admin" ? path === "/admin" || (path.startsWith("/admin/") && path !== "/admin/system") : path === route || path.startsWith(`${route}/`); return <Link key={href} href={href} className={cn("ui-interactive flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium", active ? "bg-white/[0.13] text-white" : "text-white/70 hover:bg-white/[0.07] hover:text-white")}><Icon size={17} /><span>{label}</span></Link>; })}</nav>
        <form action={logoutAction} className="border-t border-white/10 p-4"><button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-2.5 text-sm text-white/75"><LogOut size={15} />Log out</button></form>
      </aside>
    </div>
  </>;
}
