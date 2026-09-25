"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import TopBar from "@/components/TopBar";
import { EmptyState, ErrorState, LoadingState, PageContent, StatusBadge } from "@/components/ui/ClinicUI";
import { submitApi, useApiResource } from "@/components/ui/useApiResource";
import { ArrowLeft, CheckCheck, Clock3, MessageCircle, Search, Send, UserRound } from "lucide-react";

type Conversation = { id: string; contact_name: string | null; phone: string; last_message: string | null; last_message_at: string; status: string; handover_state: string; assigned_user_id: string | null; message_count: number };
type Message = { id: string; body: string; author_type: "patient" | "assistant" | "staff"; direction: string; created_at: string; delivery_status: string };
type Detail = Conversation & { messages: Message[] };
const filters = ["All", "Needs staff", "Open", "Resolved"] as const;
function tone(item: Conversation): "amber" | "green" | "blue" { return item.handover_state !== "none" ? "amber" : item.status === "resolved" ? "green" : "blue"; }
function label(item: Conversation) { return item.handover_state !== "none" ? "Needs staff" : item.status.charAt(0).toUpperCase() + item.status.slice(1); }
function relativeTime(value: string) { const minutes = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60_000)); return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h`; }
function initials(name: string | null, phone: string) { return (name || phone).trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(); }

export default function ConversationsPage() {
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showConversation, setShowConversation] = useState(false);
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const list = useApiResource<{ conversations: Conversation[] }>(`/api/conversations${filter === "Open" || filter === "Resolved" ? `?status=${filter.toLowerCase()}` : ""}`);
  const rows = useMemo(() => (list.data?.conversations ?? []).filter((item) => (filter !== "Needs staff" || item.handover_state !== "none") && `${item.contact_name} ${item.phone} ${item.last_message}`.toLowerCase().includes(query.toLowerCase())), [list.data, filter, query]);
  const activeId = selectedId && rows.some((row) => row.id === selectedId) ? selectedId : rows[0]?.id ?? null;
  const detail = useApiResource<{ conversation: Detail }>(activeId ? `/api/conversations/${activeId}` : null);
  const selected = detail.data?.conversation;

  useEffect(() => {
    if (selected?.id && messagesRef.current) messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
  }, [selected?.id, selected?.messages?.length]);

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeId) return;
    const form = event.currentTarget;
    const body = String(new FormData(form).get("body") || "").trim();
    if (!body) return;
    setSending(true);
    setActionError(null);
    try {
      await submitApi(`/api/conversations/${activeId}/messages`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
      form.reset();
      await Promise.all([detail.refresh(), list.refresh()]);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to send reply.");
    } finally { setSending(false); }
  }

  async function takeOver() {
    if (!activeId) return;
    setActionError(null);
    try {
      await submitApi(`/api/conversations/${activeId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "open", handoverState: "assigned" }) });
      await Promise.all([detail.refresh(), list.refresh()]);
    } catch (error) { setActionError(error instanceof Error ? error.message : "Unable to take over."); }
  }

  return <div className="flex min-h-screen flex-col bg-[#f4f7fb]"><TopBar title="Conversations" subtitle="WhatsApp inbox" /><PageContent className="h-[calc(100dvh-168px)] min-h-[440px] !space-y-0 !py-0 lg:h-[calc(100dvh-112px)] lg:min-h-[520px]">
    {list.loading && !list.data ? <LoadingState label="Loading conversations…" /> : list.error ? <ErrorState message={list.error} onRetry={list.refresh} /> : !list.data?.conversations.length ? <EmptyState title="No conversations yet" detail="Incoming WhatsApp conversations will appear here." /> : !rows.length ? <div className="conversation-shell grid h-full min-h-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[340px_minmax(0,1fr)]"><div className="flex min-h-0 flex-col border-r border-slate-100"><InboxControls filter={filter} setFilter={setFilter} query={query} setQuery={setQuery}/><EmptyState title="No matches" detail="Try another search or filter."/></div><EmptyState title="Choose a conversation" detail="Select a conversation to see its messages."/></div> : <div className="conversation-shell grid h-full min-h-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_14px_42px_-32px_rgba(15,58,96,0.52)] lg:grid-cols-[340px_minmax(0,1fr)]">
      <section className={`${showConversation ? "hidden" : "flex"} min-h-0 flex-col border-r border-slate-100 lg:flex`}>
        <InboxControls filter={filter} setFilter={setFilter} query={query} setQuery={setQuery}/>
        <div className="conversation-list min-h-0 flex-1 overflow-y-auto">
          {rows.map((item) => <button key={item.id} onClick={() => { setSelectedId(item.id); setShowConversation(true); }} className={`ui-row relative flex w-full items-start gap-3 border-b border-slate-100/80 px-4 py-3.5 text-left ${activeId === item.id ? "bg-blue-50/75" : "hover:bg-slate-50/90"}`}>
            {activeId === item.id && <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-blue-600"/>}
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] text-xs font-bold ring-1 ring-inset ${activeId === item.id ? "bg-blue-100 text-blue-700 ring-blue-200" : "bg-slate-100 text-slate-600 ring-slate-200/70"}`}>{initials(item.contact_name, item.phone)}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2"><span className="truncate text-[13px] font-semibold text-slate-900">{item.contact_name || item.phone}</span><span className="shrink-0 text-[10px] font-medium text-slate-400">{relativeTime(item.last_message_at)}</span></span>
              <span className="mt-1 block truncate text-xs text-slate-500">{item.last_message || "No messages"}</span>
              <span className="mt-2 flex items-center gap-2"><StatusBadge tone={tone(item)}>{label(item)}</StatusBadge><span className="text-[10px] text-slate-400">{item.message_count} messages</span></span>
            </span>
          </button>)}
        </div>
        <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[11px] text-slate-500"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500"/>WhatsApp inbox<span className="ml-auto">{rows.length} {rows.length === 1 ? "chat" : "chats"}</span></div>
      </section>

      <section className={`${showConversation ? "flex" : "hidden"} min-h-0 flex-col lg:flex`}>
        {!activeId ? <EmptyState title="Choose a conversation" detail="Select a conversation from the inbox."/> : detail.loading || !selected ? <div className="m-auto text-sm text-slate-500">Loading conversation…</div> : detail.error ? <div className="m-auto p-5 text-sm text-rose-700">{detail.error}</div> : <>
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-white px-4 py-3.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-3"><button type="button" onClick={() => setShowConversation(false)} aria-label="Back to inbox" className="ui-interactive flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50 lg:hidden"><ArrowLeft size={17} /></button><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-blue-50 text-xs font-bold text-blue-700 ring-1 ring-inset ring-blue-100">{initials(selected.contact_name, selected.phone)}</span><div className="min-w-0"><h2 className="truncate text-sm font-semibold text-slate-900">{selected.contact_name || selected.phone}</h2><p className="mt-0.5 truncate text-xs text-slate-500">{selected.phone} <span className="px-1 text-slate-300">·</span> WhatsApp</p></div></div>
            <StatusBadge tone={tone(selected)}>{label(selected)}</StatusBadge>
          </div>
          {selected.handover_state !== "none" && <div className="flex shrink-0 items-center justify-between gap-3 border-b border-amber-100 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900 sm:px-5"><span className="flex items-center gap-2"><UserRound size={15} />Assistant paused while staff handles this chat.</span><button type="button" onClick={takeOver} className="ui-interactive rounded-lg bg-amber-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm hover:bg-amber-700">Take over</button></div>}
          <div ref={messagesRef} className="conversation-messages min-h-0 flex-1 space-y-4 overflow-y-auto bg-[radial-gradient(ellipse_at_top,_#f8fbff_0%,_#f3f7fc_72%)] px-4 py-5 sm:px-6">
            <div className="mx-auto flex w-fit items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/80 px-3 py-1 text-[10px] font-medium text-slate-400"><MessageCircle size={11}/>Conversation history</div>
            {selected.messages.map((message) => <div key={message.id} className={`flex ${message.author_type === "patient" ? "justify-start" : "justify-end"}`}>
              <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-[1.55] shadow-[0_4px_14px_-12px_rgba(15,23,42,0.3)] sm:max-w-[76%] ${message.author_type === "patient" ? "rounded-bl-md border border-slate-200/90 bg-white text-slate-700" : message.author_type === "staff" ? "rounded-br-md bg-slate-700 text-white" : "rounded-br-md bg-gradient-to-br from-blue-600 to-blue-700 text-white"}`}>
                {message.author_type !== "patient" && <p className={`mb-1 text-[10px] font-semibold uppercase tracking-wide ${message.author_type === "staff" ? "text-white/60" : "text-blue-100/75"}`}>{message.author_type === "assistant" ? "Clinic assistant" : "Clinic staff"}</p>}
                <p className="whitespace-pre-wrap break-words">{message.body}</p>
                <p className={`mt-1.5 flex items-center justify-end gap-1 text-[10px] ${message.author_type === "patient" ? "text-slate-400" : "text-white/60"}`}>{new Date(message.created_at).toLocaleTimeString("en-SG", { hour: "2-digit", minute: "2-digit" })}{message.author_type !== "patient" && message.delivery_status && <CheckCheck size={12}/>}</p>
              </div>
            </div>)}
          </div>
          <form onSubmit={sendReply} className="shrink-0 border-t border-slate-100 bg-white p-3.5 sm:px-5 sm:py-4">
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5 transition focus-within:border-blue-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-50"><input name="body" required placeholder="Write a reply…" className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[13px] text-slate-800 outline-none placeholder:text-slate-400"/><button type="submit" disabled={sending} aria-label="Send reply" className="ui-interactive flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-900/15 hover:bg-blue-700 disabled:cursor-wait disabled:opacity-50"><Send size={16}/></button></div>
            {actionError && <p className="mt-2 px-2 text-xs text-rose-700">{actionError}</p>}
            <div className="mt-2 flex items-center justify-between px-1 text-[10px] text-slate-400"><span className="flex items-center gap-1.5"><Clock3 size={11}/>Replies follow the clinic’s retention policy</span>{sending && <span className="text-blue-600">Sending…</span>}</div>
          </form>
        </>}
      </section>
    </div>}
  </PageContent></div>;
}

function InboxControls({filter,setFilter,query,setQuery}:{filter:(typeof filters)[number];setFilter:(value:(typeof filters)[number])=>void;query:string;setQuery:(value:string)=>void}) {
  return <div className="shrink-0 border-b border-slate-100 bg-white p-4">
    <div className="mb-3 flex items-center justify-between"><div><p className="text-sm font-semibold text-slate-900">Inbox</p><p className="mt-0.5 text-[11px] text-slate-500">Your clinic conversations</p></div><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><MessageCircle size={15}/></span></div>
    <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="Search name or message" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs outline-none transition focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50"/></div>
    <div role="group" aria-label="Filter conversations" className="mt-3 flex flex-nowrap gap-1 overflow-x-auto overscroll-x-contain rounded-xl bg-slate-100/80 p-1">
      {filters.map((item)=><button key={item} type="button" aria-pressed={filter===item} onClick={()=>setFilter(item)} className={`ui-interactive shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-[11px] leading-4 font-semibold ${filter===item?"bg-blue-600 text-white shadow-sm shadow-blue-900/15":"text-slate-500 hover:bg-white hover:text-slate-800"}`}>{item}</button>)}
    </div>
  </div>;
}
