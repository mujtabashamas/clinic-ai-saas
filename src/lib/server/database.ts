import { Pool, type PoolClient } from "pg";

declare global {
  var __clinicDbPool: Pool | undefined;
}

function databaseUrl() {
  return process.env.DATABASE_URL?.trim() ?? "";
}

export function isDatabaseConfigured() {
  return Boolean(databaseUrl());
}

export function getDatabase() {
  if (!isDatabaseConfigured()) throw new Error("DATABASE_URL is not configured");
  if (!global.__clinicDbPool) {
    global.__clinicDbPool = new Pool({
      connectionString: databaseUrl(),
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return global.__clinicDbPool;
}

const schema = `
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS clinics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'draft',
  timezone text NOT NULL DEFAULT 'Asia/Singapore',
  privacy_contact text,
  address text,
  website text,
  support_number text,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clinic_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  email text NOT NULL,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('platform_admin', 'clinic_admin', 'staff')),
  status text NOT NULL DEFAULT 'active',
  password_hash text,
  must_change_password boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, email)
);
ALTER TABLE clinic_users ADD COLUMN IF NOT EXISTS password_hash text;
ALTER TABLE clinic_users ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT true;
ALTER TABLE clinic_users ADD COLUMN IF NOT EXISTS last_login_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS clinic_users_email_unique_idx ON clinic_users (lower(email));

CREATE TABLE IF NOT EXISTS clinic_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('meta_whatsapp','google_calendar')),
  status text NOT NULL DEFAULT 'not_connected',
  configuration jsonb NOT NULL DEFAULT '{}'::jsonb,
  encrypted_credentials text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, provider)
);
CREATE INDEX IF NOT EXISTS clinic_integrations_clinic_idx ON clinic_integrations(clinic_id);

CREATE TABLE IF NOT EXISTS contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  phone text NOT NULL,
  name text,
  consent_status text NOT NULL DEFAULT 'unknown',
  consent_source text,
  consent_wording text,
  consent_purpose text,
  consent_category text,
  consent_at timestamptz,
  opted_out_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, phone)
);
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS consent_purpose text;
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS consent_category text;
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS consent_wording text;

CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  whatsapp_thread_id text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  handover_state text NOT NULL DEFAULT 'assistant',
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  assigned_user_id uuid REFERENCES clinic_users(id) ON DELETE SET NULL,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, whatsapp_thread_id)
);
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS context jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  external_message_id text,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  author_type text NOT NULL CHECK (author_type IN ('patient', 'assistant', 'staff')),
  body text NOT NULL,
  delivery_status text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS messages_external_id_idx ON messages(external_message_id) WHERE external_message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS messages_conversation_created_idx ON messages(conversation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES contacts(id) ON DELETE SET NULL,
  external_booking_id text,
  service text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  status text NOT NULL DEFAULT 'pending',
  source text NOT NULL DEFAULT 'whatsapp',
  reminder_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  title text NOT NULL,
  storage_key text NOT NULL,
  audience text NOT NULL DEFAULT 'client',
  version text,
  effective_date date,
  status text NOT NULL DEFAULT 'processing',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, storage_key)
);

CREATE TABLE IF NOT EXISTS document_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  content text NOT NULL,
  source_section text,
  embedding vector(768),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS document_chunks_clinic_idx ON document_chunks(clinic_id, document_id);

CREATE TABLE IF NOT EXISTS campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  name text NOT NULL,
  template_name text,
  status text NOT NULL DEFAULT 'draft',
  audience_count integer NOT NULL DEFAULT 0,
  scheduled_at timestamptz,
  message_category text NOT NULL DEFAULT 'marketing',
  sent_count integer NOT NULL DEFAULT 0,
  delivered_count integer NOT NULL DEFAULT 0,
  read_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS message_category text NOT NULL DEFAULT 'marketing';
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS sent_count integer NOT NULL DEFAULT 0;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS delivered_count integer NOT NULL DEFAULT 0;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS read_count integer NOT NULL DEFAULT 0;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS failed_count integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS outbound_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES contacts(id) ON DELETE SET NULL,
  conversation_id uuid REFERENCES conversations(id) ON DELETE SET NULL,
  message_id uuid REFERENCES messages(id) ON DELETE CASCADE,
  appointment_id uuid REFERENCES appointments(id) ON DELETE CASCADE,
  campaign_id uuid REFERENCES campaigns(id) ON DELETE CASCADE,
  recipient_phone text NOT NULL,
  category text NOT NULL DEFAULT 'service',
  template_name text,
  body text,
  status text NOT NULL DEFAULT 'queued',
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  external_message_id text,
  failure_reason text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS outbound_messages_due_idx ON outbound_messages(status,scheduled_at);
ALTER TABLE outbound_messages ADD COLUMN IF NOT EXISTS message_id uuid REFERENCES messages(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS outbound_appointment_schedule_idx ON outbound_messages(appointment_id,scheduled_at,category) WHERE appointment_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS data_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES contacts(id) ON DELETE SET NULL,
  request_type text NOT NULL CHECK(request_type IN ('access','export','correction','deletion','consent_withdrawal')),
  status text NOT NULL DEFAULT 'open',
  requested_by text,
  notes text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS data_requests_clinic_idx ON data_requests(clinic_id,created_at DESC);

CREATE TABLE IF NOT EXISTS usage_events (
  id bigserial PRIMARY KEY,
  clinic_id uuid REFERENCES clinics(id) ON DELETE CASCADE,
  provider text NOT NULL,
  event_type text NOT NULL,
  quantity numeric NOT NULL DEFAULT 1,
  estimated_cost_usd numeric(12, 6) NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS usage_events_clinic_created_idx ON usage_events(clinic_id, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_logs (
  id bigserial PRIMARY KEY,
  clinic_id uuid REFERENCES clinics(id) ON DELETE SET NULL,
  actor_type text NOT NULL,
  actor_id text,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_clinic_created_idx ON audit_logs(clinic_id, created_at DESC);
`;

export async function ensureDatabaseSchema() {
  if (!isDatabaseConfigured()) return false;
  const client = await getDatabase().connect();
  try {
    await client.query("BEGIN");
    await client.query(schema);
    await client.query(
      `INSERT INTO clinics (name, slug, status, privacy_contact, address, website, support_number)
       VALUES ($1, $2, 'demo', $3, $4, $5, $6)
       ON CONFLICT (slug) DO NOTHING`,
      ["Clinic Health Group", "demo-clinic", "privacy@example.com", "18 Orchard Road, Singapore", "https://example.com", "+65 6123 4488"]
    );
    if (process.env.SEED_DEMO_DATA === "true") {
      await seedDefaultClinicDemoData(client);
    }
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function seedDefaultClinicDemoData(client: PoolClient) {
  const clinicId = await demoClinicId(client);
  const contacts = [
    ["+6500004471", "Sarah Lim", "active", "website appointment form"],
    ["+6500001182", "Daniel Tan", "service_only", "clinic registration form"],
    ["+6500003001", "Mei Wong", "withdrawn", "WhatsApp opt-out"],
    ["+6500009920", "Amir Rahman", "active", "WhatsApp opt-in"],
  ];
  for (const [phone, name, consentStatus, consentSource] of contacts) {
    await client.query(
      `INSERT INTO contacts (clinic_id, phone, name, consent_status, consent_source, consent_at, opted_out_at)
       VALUES ($1,$2,$3,$4,$5,CASE WHEN $4 <> 'unknown' THEN now() - interval '30 days' END,
         CASE WHEN $4 = 'withdrawn' THEN now() - interval '7 days' END)
       ON CONFLICT (clinic_id, phone) DO NOTHING`,
      [clinicId, phone, name, consentStatus, consentSource]
    );
  }

  const threads = [
    ["demo-thread-sarah", "+6500004471", "open", "assistant"],
    ["demo-thread-daniel", "+6500001182", "open", "staff_requested"],
    ["demo-thread-amir", "+6500009920", "closed", "assistant"],
  ];
  for (const [threadId, phone, status, handoverState] of threads) {
    await client.query(
      `INSERT INTO conversations (clinic_id, contact_id, whatsapp_thread_id, status, handover_state, last_message_at)
       SELECT $1,c.id,$2,$3,$4,now() FROM contacts c WHERE c.clinic_id=$1 AND c.phone=$5
       ON CONFLICT (clinic_id, whatsapp_thread_id) DO NOTHING`,
      [clinicId, threadId, status, handoverState, phone]
    );
  }

  const messages = [
    ["demo-msg-001", "demo-thread-sarah", "inbound", "patient", "Hi, do you have an appointment available tomorrow?", "received", "18 minutes"],
    ["demo-msg-002", "demo-thread-sarah", "outbound", "assistant", "Yes. I can help with that. Would you prefer morning or afternoon?", "read", "17 minutes"],
    ["demo-msg-003", "demo-thread-daniel", "inbound", "patient", "I need to speak with the clinic about my existing appointment.", "received", "11 minutes"],
    ["demo-msg-004", "demo-thread-daniel", "outbound", "assistant", "I have passed this conversation to the clinic team for help.", "delivered", "10 minutes"],
    ["demo-msg-005", "demo-thread-amir", "inbound", "patient", "What time does the clinic close today?", "received", "2 hours"],
    ["demo-msg-006", "demo-thread-amir", "outbound", "assistant", "The clinic closes at 7:00 PM today.", "read", "2 hours"],
  ];
  for (const [externalId, threadId, direction, authorType, body, deliveryStatus, ago] of messages) {
    await client.query(
      `INSERT INTO messages (clinic_id,conversation_id,external_message_id,direction,author_type,body,delivery_status,created_at)
       SELECT $1,c.id,$2,$3,$4,$5,$6,now()-$7::interval FROM conversations c
       WHERE c.clinic_id=$1 AND c.whatsapp_thread_id=$8
       ON CONFLICT (external_message_id) WHERE external_message_id IS NOT NULL DO NOTHING`,
      [clinicId, externalId, direction, authorType, body, deliveryStatus, ago, threadId]
    );
  }

  const appointments = [
    ["demo-appointment-001", "+6500004471", "General consultation", "10:00", "confirmed"],
    ["demo-appointment-002", "+6500001182", "Follow-up consultation", "14:30", "pending"],
  ];
  for (const [externalId, phone, service, time, status] of appointments) {
    await client.query(
      `INSERT INTO appointments (clinic_id,contact_id,external_booking_id,service,starts_at,ends_at,status,source)
       SELECT $1,c.id,$2,$3,(CURRENT_DATE + $4::time) AT TIME ZONE 'Asia/Singapore',
         ((CURRENT_DATE + $4::time) AT TIME ZONE 'Asia/Singapore') + interval '30 minutes',$5,'demo'
       FROM contacts c WHERE c.clinic_id=$1 AND c.phone=$6
         AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.clinic_id=$1 AND a.external_booking_id=$2)`,
      [clinicId, externalId, service, time, status, phone]
    );
  }

  const campaigns = [
    ["September health screening reminder", "health_screening_reminder", "scheduled", 84],
    ["Clinic holiday hours", "holiday_hours", "draft", 0],
  ];
  for (const [name, templateName, status, audienceCount] of campaigns) {
    await client.query(
      `INSERT INTO campaigns (clinic_id,name,template_name,status,audience_count,scheduled_at)
       SELECT $1,$2,$3,$4,$5,CASE WHEN $4='scheduled' THEN now()+interval '2 days' END
       WHERE NOT EXISTS (SELECT 1 FROM campaigns WHERE clinic_id=$1 AND name=$2)`,
      [clinicId, name, templateName, status, audienceCount]
    );
  }

  const usage = [
    ["meta", "whatsapp_message", 126, 2.36],
    ["vertex_ai", "knowledge_answer", 48, 0.18],
  ];
  for (const [provider, eventType, quantity, cost] of usage) {
    await client.query(
      `INSERT INTO usage_events (clinic_id,provider,event_type,quantity,estimated_cost_usd,metadata)
       SELECT $1,$2,$3,$4,$5,'{"demoSeed":"v1"}'::jsonb
       WHERE NOT EXISTS (SELECT 1 FROM usage_events WHERE clinic_id=$1 AND provider=$2 AND event_type=$3 AND metadata->>'demoSeed'='v1')`,
      [clinicId, provider, eventType, quantity, cost]
    );
  }
}

export async function checkDatabase() {
  if (!isDatabaseConfigured()) return false;
  const result = await getDatabase().query("SELECT 1 AS ok");
  return result.rows[0]?.ok === 1;
}

async function demoClinicId(client: PoolClient) {
  const result = await client.query<{ id: string }>("SELECT id FROM clinics WHERE slug = $1 LIMIT 1", [process.env.DEFAULT_CLINIC_SLUG ?? "demo-clinic"]);
  if (!result.rows[0]) throw new Error("Default clinic is not initialized");
  return result.rows[0].id;
}

export async function saveWhatsAppExchange(input: {
  clinicId?: string;
  phone: string;
  name?: string;
  threadId: string;
  incomingMessageId?: string;
  incomingText: string;
  outgoingMessageId?: string;
  outgoingText: string;
}) {
  if (!isDatabaseConfigured()) return;
  const client = await getDatabase().connect();
  try {
    await client.query("BEGIN");
    const clinicId = input.clinicId ?? await demoClinicId(client);
    const contact = await client.query<{ id: string }>(
      `INSERT INTO contacts (clinic_id, phone, name)
       VALUES ($1, $2, $3)
       ON CONFLICT (clinic_id, phone) DO UPDATE SET name = COALESCE(EXCLUDED.name, contacts.name), updated_at = now()
       RETURNING id`,
      [clinicId, input.phone, input.name ?? null]
    );
    const conversation = await client.query<{ id: string }>(
      `INSERT INTO conversations (clinic_id, contact_id, whatsapp_thread_id, last_message_at)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (clinic_id, whatsapp_thread_id) DO UPDATE SET last_message_at = now()
       RETURNING id`,
      [clinicId, contact.rows[0].id, input.threadId]
    );
    await client.query(
      `INSERT INTO messages (clinic_id, conversation_id, external_message_id, direction, author_type, body, delivery_status)
       VALUES ($1, $2, $3, 'inbound', 'patient', $4, 'received')
       ON CONFLICT (external_message_id) WHERE external_message_id IS NOT NULL DO NOTHING`,
      [clinicId, conversation.rows[0].id, input.incomingMessageId ?? null, input.incomingText]
    );
    await client.query(
      `INSERT INTO messages (clinic_id, conversation_id, external_message_id, direction, author_type, body, delivery_status)
       VALUES ($1, $2, $3, 'outbound', 'assistant', $4, $5)
       ON CONFLICT (external_message_id) WHERE external_message_id IS NOT NULL DO NOTHING`,
      [clinicId, conversation.rows[0].id, input.outgoingMessageId ?? null, input.outgoingText, input.outgoingMessageId ? "sent" : "not_sent"]
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function withdrawWhatsAppConsent(clinicId:string,phone:string){if(!isDatabaseConfigured())return;await getDatabase().query(`UPDATE contacts SET consent_status='withdrawn',opted_out_at=now(),updated_at=now() WHERE clinic_id=$1 AND phone=$2`,[clinicId,phone]);await getDatabase().query(`DELETE FROM outbound_messages WHERE clinic_id=$1 AND recipient_phone=$2 AND category='marketing' AND status IN('queued','waiting_for_connection')`,[clinicId,phone]);await getDatabase().query(`INSERT INTO audit_logs(clinic_id,actor_type,action,resource_type,metadata) VALUES($1,'contact','consent.withdrawn','contact',jsonb_build_object('channel','whatsapp'))`,[clinicId]);}

export async function requestConversationHandover(clinicId:string,threadId:string){if(!isDatabaseConfigured())return;await getDatabase().query(`UPDATE conversations SET handover_state='staff_requested',status='open',last_message_at=now() WHERE clinic_id=$1 AND whatsapp_thread_id=$2`,[clinicId,threadId]);}

export async function updateWhatsAppDeliveryStatus(externalMessageId: string, status: string) {
  if (!isDatabaseConfigured()) return;
  const db=getDatabase();const client=await db.connect();try{await client.query("BEGIN");await client.query("UPDATE messages SET delivery_status=$1 WHERE external_message_id=$2",[status,externalMessageId]);const current=await client.query<{id:string;campaign_id:string|null;status:string}>("SELECT id,campaign_id,status FROM outbound_messages WHERE external_message_id=$1 FOR UPDATE",[externalMessageId]);const row=current.rows[0];if(row&&row.status!==status){await client.query("UPDATE outbound_messages SET status=$2 WHERE id=$1",[row.id,status]);if(row.campaign_id&&["sent","delivered","read","failed"].includes(status)){const column=status==="sent"?"sent_count":status==="delivered"?"delivered_count":status==="read"?"read_count":"failed_count";await client.query(`UPDATE campaigns SET ${column}=${column}+1 WHERE id=$1`,[row.campaign_id]);}}await client.query("COMMIT");}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
}
