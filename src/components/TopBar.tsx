"use client";

import { Menu, UserRound } from "lucide-react";

export default function TopBar({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="app-topbar sticky top-0 z-30 flex min-h-[72px] items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" data-drawer-open aria-label="Open navigation" className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 md:hidden"><Menu size={18} /></button>
        <div><h1 className="truncate text-lg font-semibold tracking-tight text-slate-900">{title}</h1>{subtitle && <p className="mt-0.5 hidden truncate text-sm text-slate-500 sm:block">{subtitle}</p>}</div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 sm:inline-flex"><span className="h-2 w-2 rounded-full bg-blue-500"/>Clinic AI</span>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-sm shadow-blue-900/15"><UserRound size={17}/></span>
      </div>
    </header>
  );
}
