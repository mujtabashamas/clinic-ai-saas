import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { callStore, upsertCall, type TranscriptEntry } from "../../../../server/store";
import { requestConversationHandover, saveWhatsAppExchange, updateWhatsAppDeliveryStatus, withdrawWhatsAppConsent } from "@/lib/server/database";
import { answerKnowledgeQuestion, resolveClinicId } from "@/lib/server/knowledge";
import { createConversationalReply } from "@/lib/server/knowledge-ai";
import { bookWhatsAppAppointment, cancelWhatsAppAppointment, findClinicMetaConnection, recordUsage, rescheduleWhatsAppAppointment } from "@/lib/server/repositories";

export const runtime = "nodejs";

const GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION ?? "v22.0";
const VERIFY_TOKEN = process.env.META_WHATSAPP_VERIFY_TOKEN ?? "";
const ACCESS_TOKEN = process.env.META_WHATSAPP_TOKEN ?? "";
const PHONE_NUMBER_ID = process.env.META_WHATSAPP_PHONE_NUMBER_ID ?? "";
const APP_SECRET = process.env.META_APP_SECRET ?? "";

type WhatsAppTextMessage = {
  from?: string;
  id?: string;
  timestamp?: string;
  type?: string;
  text?: { body?: string };
};

type WhatsAppValue = {
  messaging_product?: string;
  metadata?: {
    display_phone_number?: string;
    phone_number_id?: string;
  };
  contacts?: Array<{
    profile?: { name?: string };
    wa_id?: string;
  }>;
  messages?: WhatsAppTextMessage[];
  statuses?: Array<{ id?: string; status?: string; recipient_id?: string; timestamp?: string }>;
};

type WhatsAppWebhookBody = {
  entry?: Array<{
    changes?: Array<{
      field?: string;
      value?: WhatsAppValue;
    }>;
  }>;
};

function jsonError(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status });
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);

  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function verifySignature(rawBody: string, signatureHeader: string | null) {
  if (!APP_SECRET) return process.env.NODE_ENV !== "production";
  if (!signatureHeader?.startsWith("sha256=")) return false;

  const expected = `sha256=${crypto
    .createHmac("sha256", APP_SECRET)
    .update(rawBody)
    .digest("hex")}`;

  return safeEqual(signatureHeader, expected);
}

function transcriptLine(speaker: TranscriptEntry["speaker"], text: string): TranscriptEntry {
  return {
    speaker,
    text,
    ts: Math.round(Date.now() / 1000),
  };
}

function threadIdFor(phoneNumberId: string, from: string) {
  return `wa-${phoneNumberId || PHONE_NUMBER_ID}-${from}`;
}

function fallbackReply(message: string) {
  const lower = message.toLowerCase();

  if (lower.includes("price") || lower.includes("cost") || lower.includes("budget")) {
    return "I can share the clinic's approved service and fee information. Which service would you like to ask about?";
  }

  if (lower.includes("book") || lower.includes("appointment") || lower.includes("clinic")) {
    return "Sure. Please send the service, preferred day and preferred time. I’ll check the available appointment options.";
  }

  if (lower.includes("human") || lower.includes("staff") || lower.includes("call")) {
    return "I’ll pass this to the clinic team. Please share your name and the best number for them to contact you.";
  }

  return "Hi, this is the clinic’s WhatsApp assistant. I can help with clinic information, appointments, or connect you with a staff member. What do you need help with?";
}

function isConversationalMessage(message: string) {
  const normalized = message
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return [
    /^(hi|hello|hey|hiya)( there)?$/,
    /^good (morning|afternoon|evening)$/,
    /^(thanks|thank you|thank you very much|thanks a lot|much appreciated)$/,
    /^(ok|okay|alright|all right|got it|sure)$/,
    /^(bye|goodbye|see you|talk later)$/,
    /^(help|menu|start|what can you do|how can you help me)$/,
    /^(how are you|how are you doing)$/,
    /^(who are you|what are you)$/,
  ].some((pattern) => pattern.test(normalized));
}

async function conversationalReply(clinicId: string, callSid: string, message: string) {
  try {
    const history = (callStore.get(callSid)?.transcript ?? []).map((item) => ({
      speaker: item.speaker,
      text: item.text,
    }));
    const generated = await createConversationalReply(message, history);
    if (!generated.text) return fallbackReply(message);
    await recordUsage(
      clinicId,
      "vertex_ai",
      "conversation_tokens",
      generated.inputTokens + generated.outputTokens,
      0,
      { inputTokens: generated.inputTokens, outputTokens: generated.outputTokens },
    );
    return generated.text;
  } catch (error) {
    console.warn("[whatsapp] Conversational reply error:", error);
    return fallbackReply(message);
  }
}

async function appointmentReply(clinicId:string,phone:string,name:string|undefined,message:string){const parts=message.split("|").map(value=>value.trim());const command=parts[0]?.toUpperCase();try{if(command==="BOOK"&&parts.length===4){await bookWhatsAppAppointment({clinicId,phone,name,service:parts[1],date:parts[2],time:parts[3]});return `Your ${parts[1]} appointment is confirmed for ${parts[2]} at ${parts[3]}.`;}if(command==="CANCEL"&&parts.length===3){await cancelWhatsAppAppointment({clinicId,phone,date:parts[1],time:parts[2]});return `Your appointment on ${parts[1]} at ${parts[2]} has been cancelled.`;}if(command==="RESCHEDULE"&&parts.length===5){await rescheduleWhatsAppAppointment({clinicId,phone,oldDate:parts[1],oldTime:parts[2],newDate:parts[3],newTime:parts[4]});return `Your appointment has been moved to ${parts[3]} at ${parts[4]}.`;}}catch(error){return error instanceof Error&&error.message.includes("overlap")?"That time is no longer available. Please choose another time.":"I could not update that appointment. I’ll pass this to clinic staff.";}if(/\b(book|appointment)\b/i.test(message))return "To book, reply: BOOK | service | YYYY-MM-DD | HH:MM. To cancel, reply: CANCEL | YYYY-MM-DD | HH:MM. To move a booking, reply: RESCHEDULE | old date | old time | new date | new time.";return null;}

async function generateReply(clinicId:string,message: string) {
  try {
    const result = await answerKnowledgeQuestion({
      clinicId,
      question: message,
      audience: "client",
    });
    if (result.answered && result.answer) return result.answer;
    return "I don’t have an approved answer for that yet. I’ll pass your question to the clinic team.";
  } catch (error) {
    console.warn("[whatsapp] Knowledge answer error:", error);
    return fallbackReply(message);
  }
}

async function sendWhatsAppText(to: string, body: string,connection?:{token?:string;phoneNumberId?:string}) {
  const token=connection?.token||ACCESS_TOKEN;const phoneNumberId=connection?.phoneNumberId||PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    console.warn("[whatsapp] META_WHATSAPP_TOKEN or META_WHATSAPP_PHONE_NUMBER_ID is missing.");
    return null;
  }

  const response = await fetch(
    `https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "text",
        text: {
          preview_url: false,
          body,
        },
      }),
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();
    console.warn(`[whatsapp] Send failed ${response.status}: ${errorBody.slice(0, 500)}`);
    return null;
  }
  const data = await response.json() as { messages?: Array<{ id?: string }> };
  return data.messages?.[0]?.id ?? null;
}

function appendTranscript(callSid: string, patch: {
  from: string;
  to: string;
  displayName?: string;
  callerText?: string;
  agentText?: string;
}) {
  const existing = callStore.get(callSid);
  const transcript = [...(existing?.transcript ?? [])];

  if (patch.callerText) transcript.push(transcriptLine("caller", patch.callerText));
  if (patch.agentText) transcript.push(transcriptLine("agent", patch.agentText));

  return upsertCall(callSid, {
    from: patch.from,
    to: patch.to,
    channel: "whatsapp",
    status: "active",
    startedAt: existing?.startedAt ?? new Date().toISOString(),
    transcript,
    aiSummary: patch.displayName
      ? `WhatsApp conversation with ${patch.displayName}.`
      : "WhatsApp conversation.",
  });
}

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");

  if (mode === "subscribe" && token && VERIFY_TOKEN && safeEqual(token, VERIFY_TOKEN)) {
    return new NextResponse(challenge ?? "", { status: 200 });
  }

  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  if (!verifySignature(rawBody, req.headers.get("x-hub-signature-256"))) {
    return jsonError("Invalid Meta signature", 403);
  }

  let body: WhatsAppWebhookBody;
  try {
    body = JSON.parse(rawBody) as WhatsAppWebhookBody;
  } catch {
    return jsonError("Invalid JSON", 400);
  }

  const changes = body.entry?.flatMap((entry) => entry.changes ?? []) ?? [];

  for (const change of changes) {
    const value = change.value;
    const phoneNumberId = value?.metadata?.phone_number_id ?? PHONE_NUMBER_ID;
    const displayNumber = value?.metadata?.display_phone_number ?? "";
    const contact = value?.contacts?.[0];
    const tenantConnection=phoneNumberId?await findClinicMetaConnection(phoneNumberId):null;
    if(!tenantConnection&&(!PHONE_NUMBER_ID||phoneNumberId!==PHONE_NUMBER_ID))continue;
    const clinicId=tenantConnection?.clinic_id??await resolveClinicId();

    for (const message of value?.messages ?? []) {
      if (message.type !== "text" || !message.from || !message.text?.body) continue;

      const callSid = threadIdFor(phoneNumberId, message.from);
      const callerText = message.text.body.trim();
      const lower=callerText.toLowerCase().trim();
      const isOptOut=/^(stop|unsubscribe|cancel marketing|opt out|quit)$/i.test(lower);
      const needsHuman=/\b(human|staff|complaint|urgent|emergency|speak to someone)\b/i.test(lower);
      const casualReply=!isOptOut&&!needsHuman&&isConversationalMessage(callerText)?await conversationalReply(clinicId,callSid,callerText):null;
      const bookingReply=!isOptOut&&!needsHuman&&!casualReply?await appointmentReply(clinicId,message.from,contact?.profile?.name,callerText):null;
      if(isOptOut)await withdrawWhatsAppConsent(clinicId,message.from);
      const reply=isOptOut?"You have been opted out of clinic marketing messages. You can still receive replies and appointment service messages.":needsHuman?"I’ve passed this conversation to the clinic team. A staff member will reply as soon as possible.":casualReply??bookingReply??await generateReply(clinicId,callerText);

      const outgoingMessageId = await sendWhatsAppText(message.from, reply,tenantConnection?{token:tenantConnection.credentials.accessToken,phoneNumberId}:undefined);

      appendTranscript(callSid, {
        from: contact?.profile?.name
          ? `${contact.profile.name} (${message.from})`
          : message.from,
        to: displayNumber,
        displayName: contact?.profile?.name,
        callerText,
        agentText: reply,
      });
      await saveWhatsAppExchange({
        clinicId,
        phone: message.from,
        name: contact?.profile?.name,
        threadId: callSid,
        incomingMessageId: message.id,
        incomingText: callerText,
        outgoingMessageId: outgoingMessageId ?? undefined,
        outgoingText: reply,
      });
      if(needsHuman)await requestConversationHandover(clinicId,callSid);
    }

    for (const status of value?.statuses ?? []) {
      if (status.id && status.status) await updateWhatsAppDeliveryStatus(status.id, status.status);
      if (!status.recipient_id) continue;
      const callSid = threadIdFor(phoneNumberId, status.recipient_id);
      const existing = callStore.get(callSid);
      if (!existing) continue;

      upsertCall(callSid, {
        aiSummary: `WhatsApp message status: ${status.status ?? "updated"}.`,
      });
    }
  }

  return NextResponse.json({ received: true });
}
