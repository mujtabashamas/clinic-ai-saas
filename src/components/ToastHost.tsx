"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, X } from "lucide-react";

type Toast = { id: number; text: string; kind: "success" | "info" };

declare global {
  interface Window {
    toast?: (text: string, kind?: Toast["kind"]) => void;
  }
}

export default function ToastHost() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    let counter = 0;

    const push = (text: string, kind: Toast["kind"] = "info") => {
      counter += 1;
      const id = counter;
      setToasts((t) => [...t, { id, text, kind }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
    };

    window.toast = push;

    // Delegated click handler — any element with [data-toast] fires one
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const el = target.closest<HTMLElement>("[data-toast]");
      if (!el) return;
      const msg = el.dataset.toast;
      if (!msg) return;
      const kind = (el.dataset.toastKind as Toast["kind"]) || "info";
      // Don't preventDefault — let links / form submits keep working.
      push(msg, kind);
    };

    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      delete window.toast;
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed bottom-5 right-5 z-[200] flex flex-col items-end gap-2"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_12px_40px_-8px_rgba(15,58,96,0.20)] animate-[toast-in_220ms_ease-out]"
        >
          <span
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
              t.kind === "success" ? "bg-emerald-50 text-emerald-600" : "bg-blue-50 text-blue-600"
            }`}
          >
            <CheckCircle2 size={14} />
          </span>
          <p className="max-w-xs text-sm font-medium text-slate-900">{t.text}</p>
          <button
            type="button"
            onClick={() => setToasts((arr) => arr.filter((x) => x.id !== t.id))}
            aria-label="Dismiss"
            className="ml-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-700"
          >
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}
