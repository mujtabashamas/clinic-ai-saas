export type TranscriptEntry = {
  speaker: "agent" | "caller";
  text: string;
  ts: number;
};

export type CallChannel = "phone" | "whatsapp";

export type LiveCall = {
  callSid: string;
  from: string;
  to: string;
  channel?: CallChannel;
  startedAt: string;
  status: "active" | "ended";
  transcript: TranscriptEntry[];
  aiSummary?: string;
  qualification?: "hot" | "warm" | "cold" | "not-qualified";
  duration?: number;
  endedAt?: string;
};

declare global {
  var __callStore: Map<string, LiveCall> | undefined;
}

// Survive hot-reload in dev — attach to global so the Map persists
export const callStore: Map<string, LiveCall> =
  globalThis.__callStore ?? (globalThis.__callStore = new Map());

export function upsertCall(sid: string, patch: Partial<LiveCall>): LiveCall {
  const existing = callStore.get(sid) ?? {
    callSid: sid,
    from: "",
    to: "",
    channel: "phone",
    startedAt: new Date().toISOString(),
    status: "active" as const,
    transcript: [],
  };
  const updated = { ...existing, ...patch };
  callStore.set(sid, updated);
  return updated;
}

export function allCalls(): LiveCall[] {
  return [...callStore.values()].sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );
}
