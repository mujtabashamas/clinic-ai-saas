import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { AlertCircle, Inbox, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageContent({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-[1480px] space-y-5 px-4 py-5 sm:px-6 lg:space-y-6 lg:px-8", className)}>{children}</div>;
}

export function SectionCard({ children, className, id }: { children: React.ReactNode; className?: string; id?: string }) {
  return <section id={id} className={cn("ui-card overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_8px_28px_-24px_rgba(15,58,96,0.38)]", className)}>{children}</section>;
}

export function SectionHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, detail, icon: Icon, tone = "blue" }: { label: string; value: string | number; detail?: string; icon?: LucideIcon; tone?: "blue" | "green" | "amber" | "red" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    red: "bg-rose-50 text-rose-600",
  };
  return (
    <div className="ui-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_8px_26px_-24px_rgba(15,58,96,0.4)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
          {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
        </div>
        {Icon && <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", tones[tone])}><Icon size={18} /></span>}
      </div>
    </div>
  );
}

export function StatusBadge({ children, tone = "slate" }: { children: React.ReactNode; tone?: "blue" | "green" | "amber" | "red" | "slate" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 ring-blue-600/10",
    green: "bg-emerald-50 text-emerald-700 ring-emerald-600/10",
    amber: "bg-amber-50 text-amber-700 ring-amber-600/10",
    red: "bg-rose-50 text-rose-700 ring-rose-600/10",
    slate: "bg-slate-100 text-slate-600 ring-slate-500/10",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset", tones[tone])}>{children}</span>;
}

export function PrimaryLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return <Link href={href} className={cn("ui-interactive inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-900/10 hover:bg-blue-700 hover:shadow-md", className)}>{children}</Link>;
}

export function PrimaryButton({ children, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={cn("ui-interactive inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-900/10 hover:bg-blue-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50", className)} {...props}>{children}</button>;
}

export function SecondaryButton({ children, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={cn("ui-interactive inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50", className)} {...props}>{children}</button>;
}

export function DemoBanner() {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-sm text-blue-900">
      <p><span className="font-semibold">Demo workspace:</span> sample data is shown until the first clinic is connected.</p>
      <StatusBadge tone="blue">Demo</StatusBadge>
    </div>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return <div className="flex min-h-36 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-sm text-slate-500"><LoaderCircle size={17} className="animate-spin text-blue-600" />{label}</div>;
}

export function EmptyState({ title, detail }: { title: string; detail?: string }) {
  return <div className="flex min-h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-7 text-center"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><Inbox size={18} /></span><h2 className="mt-3 font-semibold text-slate-900">{title}</h2>{detail && <p className="mt-1 max-w-md text-sm text-slate-500">{detail}</p>}</div>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="flex min-h-36 flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 px-6 py-7 text-center"><AlertCircle size={20} className="text-rose-600" /><h2 className="mt-3 font-semibold text-rose-900">Unable to load data</h2><p className="mt-1 max-w-md text-sm text-rose-700">{message}</p>{onRetry && <button type="button" onClick={onRetry} className="ui-interactive mt-4 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white">Try again</button>}</div>;
}
