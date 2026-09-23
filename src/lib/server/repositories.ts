import type { PoolClient } from "pg";
import { ensureDatabaseSchema, getDatabase } from "@/lib/server/database";
import { checkGoogleCalendarAvailability, createGoogleCalendarEvent, deleteGoogleCalendarEvent, getClinicCalendarId, updateGoogleCalendarEvent } from "@/lib/server/google-calendar";
import { hashPassword, verifyPassword, type UserRole } from "@/lib/auth";
import { decryptIntegrationCredentials, encryptIntegrationCredentials } from "@/lib/server/integration-credentials";

const DEFAULT_CLINIC_SLUG = process.env.DEFAULT_CLINIC_SLUG?.trim() || "demo-clinic";

async function ready() {
  await ensureDatabaseSchema();
  return getDatabase();
}

export async function getDefaultClinic() {
  const db = await ready();
  const result = await db.query("SELECT * FROM clinics WHERE slug = $1 LIMIT 1", [DEFAULT_CLINIC_SLUG]);
  if (!result.rows[0]) throw new Error("Clinic not found");
  return result.rows[0];
}

export async function getDefaultClinicId() {
  return (await getDefaultClinic()).id as string;
}

export async function listClinics() {
  const db = await ready();
  const result = await db.query(
    `SELECT c.*,
       (SELECT count(*)::int FROM clinic_users u WHERE u.clinic_id = c.id) AS user_count,
       (SELECT count(*)::int FROM contacts x WHERE x.clinic_id = c.id) AS contact_count,
       (SELECT count(*)::int FROM messages m WHERE m.clinic_id = c.id) AS message_count,
       (SELECT count(*)::int FROM appointments a WHERE a.clinic_id = c.id) AS appointment_count,
       (SELECT count(*)::int FROM documents d WHERE d.clinic_id = c.id AND d.status='ready') AS document_count,
       (SELECT count(*)::int FROM conversations v WHERE v.clinic_id = c.id AND v.handover_state<>'none') AS handover_count,
       (SELECT status FROM clinic_integrations i WHERE i.clinic_id=c.id AND i.provider='meta_whatsapp' LIMIT 1) AS whatsapp_status,
       (SELECT status FROM clinic_integrations i WHERE i.clinic_id=c.id AND i.provider='google_calendar' LIMIT 1) AS calendar_status,
       (SELECT max(m.created_at) FROM messages m WHERE m.clinic_id=c.id) AS last_activity_at,
       (SELECT COALESCE(sum(u.quantity),0) FROM usage_events u WHERE u.clinic_id = c.id AND u.created_at >= date_trunc('month',now())) AS usage_this_month,
       (SELECT COALESCE(sum(u.estimated_cost_usd),0) FROM usage_events u WHERE u.clinic_id = c.id AND u.created_at >= date_trunc('month',now())) AS estimated_cost_usd
     FROM clinics c ORDER BY c.created_at DESC`
  );
  return result.rows;
}

export async function createClinic(input: Record<string, unknown>) {
  const db = await ready();
  const result = await db.query(
    `INSERT INTO clinics (name, slug, status, timezone, privacy_contact, address, website, support_number, settings)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb) RETURNING *`,
    [input.name, input.slug, input.status ?? "draft", input.timezone ?? "Asia/Singapore", input.privacyContact ?? null,
      input.address ?? null, input.website ?? null, input.supportNumber ?? null, JSON.stringify(input.settings ?? {})]
  );
  await createAuditLog(result.rows[0].id,"clinic.created","clinic",result.rows[0].id);
  return result.rows[0];
}

export async function updateClinic(id: string, input: Record<string, unknown>) {
  const db = await ready();
  const result = await db.query(
    `UPDATE clinics SET
       name = COALESCE($2, name), status = COALESCE($3, status), timezone = COALESCE($4, timezone),
       privacy_contact = COALESCE($5, privacy_contact), address = COALESCE($6, address),
       website = COALESCE($7, website), support_number = COALESCE($8, support_number),
       settings = COALESCE($9::jsonb, settings), updated_at = now()
     WHERE id = $1 RETURNING *`,
    [id, input.name ?? null, input.status ?? null, input.timezone ?? null, input.privacyContact ?? null,
      input.address ?? null, input.website ?? null, input.supportNumber ?? null,
      input.settings === undefined ? null : JSON.stringify(input.settings)]
  );
  if (!result.rows[0]) throw new Error("Record not found");
  await createAuditLog(id,"clinic.updated","clinic",id,{fields:Object.keys(input)});
  return result.rows[0];
}

export async function getClinic(id:string){const result=await(await ready()).query(`SELECT c.*,
  (SELECT count(*)::int FROM clinic_users u WHERE u.clinic_id=c.id) AS user_count,
  (SELECT count(*)::int FROM contacts x WHERE x.clinic_id=c.id) AS contact_count,
  (SELECT count(*)::int FROM messages m WHERE m.clinic_id=c.id) AS message_count,
  (SELECT count(*)::int FROM appointments a WHERE a.clinic_id=c.id) AS appointment_count,
  (SELECT count(*)::int FROM documents d WHERE d.clinic_id=c.id AND d.status='ready') AS document_count,
  (SELECT COALESCE(sum(u.quantity),0) FROM usage_events u WHERE u.clinic_id=c.id AND u.created_at>=date_trunc('month',now())) AS usage_this_month,
  (SELECT COALESCE(sum(u.estimated_cost_usd),0) FROM usage_events u WHERE u.clinic_id=c.id AND u.created_at>=date_trunc('month',now())) AS estimated_cost_usd,
  (SELECT status FROM clinic_integrations i WHERE i.clinic_id=c.id AND i.provider='meta_whatsapp' LIMIT 1) AS whatsapp_status,
  (SELECT status FROM clinic_integrations i WHERE i.clinic_id=c.id AND i.provider='google_calendar' LIMIT 1) AS calendar_status
  FROM clinics c WHERE c.id=$1`,[id]);if(!result.rows[0])throw new Error("Clinic not found");return result.rows[0];}
export async function listClinicUsers(clinicId:string){return(await(await ready()).query(`SELECT id,clinic_id,email,name,role,status,must_change_password,last_login_at,created_at FROM clinic_users WHERE clinic_id=$1 ORDER BY created_at`,[clinicId])).rows;}
export async function createClinicUser(clinicId:string,input:{email:string;name:string;role:UserRole;password:string}){
  if(input.role==="platform_admin")throw new Error("Invalid role");
  const result=await(await ready()).query(`INSERT INTO clinic_users(clinic_id,email,name,role,password_hash,must_change_password) VALUES($1,lower($2),$3,$4,$5,true) RETURNING id,clinic_id,email,name,role,status,must_change_password,created_at`,[clinicId,input.email,input.name,input.role,hashPassword(input.password)]);await createAuditLog(clinicId,"user.created","clinic_user",result.rows[0].id,{role:input.role});return result.rows[0];
}
export async function updateClinicUser(clinicId:string,id:string,input:Record<string,unknown>){
  if(input.role==="platform_admin")throw new Error("Invalid role");
  const passwordHash=typeof input.password==="string"&&input.password?hashPassword(input.password):null;
  const result=await(await ready()).query(`UPDATE clinic_users SET name=COALESCE($3,name),email=COALESCE(lower($4),email),role=COALESCE($5,role),status=COALESCE($6,status),password_hash=COALESCE($7,password_hash),must_change_password=CASE WHEN $7::text IS NOT NULL THEN true ELSE must_change_password END WHERE clinic_id=$1 AND id=$2 RETURNING id,clinic_id,email,name,role,status,must_change_password,last_login_at,created_at`,[clinicId,id,input.name??null,input.email??null,input.role??null,input.status??null,passwordHash]);if(!result.rows[0])throw new Error("Record not found");await createAuditLog(clinicId,"user.updated","clinic_user",id,{fields:Object.keys(input).filter(key=>key!=="password"),passwordReset:Boolean(passwordHash)});return result.rows[0];
}
export async function deleteClinicUser(clinicId:string,id:string){const result=await(await ready()).query("DELETE FROM clinic_users WHERE clinic_id=$1 AND id=$2 RETURNING id",[clinicId,id]);if(!result.rows[0])throw new Error("Record not found");await createAuditLog(clinicId,"user.deleted","clinic_user",id);}
export async function authenticateClinicUser(email:string,password:string){const db=await ready();const result=await db.query(`SELECT u.*,c.name AS clinic_name,c.status AS clinic_status FROM clinic_users u JOIN clinics c ON c.id=u.clinic_id WHERE lower(u.email)=lower($1) LIMIT 1`,[email]);const user=result.rows[0];if(!user||user.status!=="active"||user.clinic_status==="paused"||!user.password_hash||!verifyPassword(password,user.password_hash))return null;await db.query("UPDATE clinic_users SET last_login_at=now() WHERE id=$1",[user.id]);return user;}
export async function changeClinicUserPassword(userId:string,password:string){const result=await(await ready()).query("UPDATE clinic_users SET password_hash=$2,must_change_password=false WHERE id=$1 RETURNING id",[userId,hashPassword(password)]);if(!result.rows[0])throw new Error("Record not found");}

export async function getClinicIntegration(clinicId:string,provider:"meta_whatsapp"|"google_calendar"){
  const result=await(await ready()).query("SELECT id,clinic_id,provider,status,configuration,created_at,updated_at FROM clinic_integrations WHERE clinic_id=$1 AND provider=$2",[clinicId,provider]);return result.rows[0]??null;
}
export async function saveClinicIntegration(input:{clinicId:string;provider:"meta_whatsapp"|"google_calendar";status:string;configuration:Record<string,unknown>;credentials?:Record<string,unknown>}){
  const encrypted=input.credentials?encryptIntegrationCredentials(input.credentials):null;
  const result=await(await ready()).query(`INSERT INTO clinic_integrations(clinic_id,provider,status,configuration,encrypted_credentials) VALUES($1,$2,$3,$4::jsonb,$5) ON CONFLICT(clinic_id,provider) DO UPDATE SET status=EXCLUDED.status,configuration=EXCLUDED.configuration,encrypted_credentials=COALESCE(EXCLUDED.encrypted_credentials,clinic_integrations.encrypted_credentials),updated_at=now() RETURNING id,clinic_id,provider,status,configuration,created_at,updated_at`,[input.clinicId,input.provider,input.status,JSON.stringify(input.configuration),encrypted]);return result.rows[0];
}

export async function getClinicSettings(clinicId:string){const clinic=await getClinic(clinicId);return {clinicId,name:clinic.name,privacyContact:clinic.privacy_contact,timezone:clinic.timezone,settings:clinic.settings??{}};}
export async function saveClinicSettings(clinicId:string,input:Record<string,unknown>){
  const current=await getClinic(clinicId);const settings={...(current.settings??{}),...input};
  const result=await(await ready()).query("UPDATE clinics SET settings=$2::jsonb,privacy_contact=COALESCE($3,privacy_contact),updated_at=now() WHERE id=$1 RETURNING id,name,privacy_contact,timezone,settings",[clinicId,JSON.stringify(settings),input.privacyContact??null]);
  await createAuditLog(clinicId,"settings.updated","clinic",clinicId,{fields:Object.keys(input)});return result.rows[0];
}
export async function createAuditLog(clinicId:string|null,action:string,resourceType:string,resourceId?:string|null,metadata:Record<string,unknown>={}){await(await ready()).query("INSERT INTO audit_logs(clinic_id,actor_type,action,resource_type,resource_id,metadata) VALUES($1,'user',$2,$3,$4,$5::jsonb)",[clinicId,action,resourceType,resourceId??null,JSON.stringify(metadata)]);}
export async function listAuditLogs(clinicId:string,limit=100){return(await(await ready()).query("SELECT id,actor_type,actor_id,action,resource_type,resource_id,metadata,created_at FROM audit_logs WHERE clinic_id=$1 ORDER BY created_at DESC LIMIT $2",[clinicId,Math.min(Math.max(limit,1),500)])).rows;}
export async function recordUsage(clinicId:string,provider:string,eventType:string,quantity:number,cost:number,metadata:Record<string,unknown>={}){await(await ready()).query("INSERT INTO usage_events(clinic_id,provider,event_type,quantity,estimated_cost_usd,metadata) VALUES($1,$2,$3,$4,$5,$6::jsonb)",[clinicId,provider,eventType,quantity,cost,JSON.stringify(metadata)]);}
export async function listDataRequests(clinicId:string){return(await(await ready()).query(`SELECT r.*,c.name AS contact_name,c.phone FROM data_requests r LEFT JOIN contacts c ON c.id=r.contact_id AND c.clinic_id=r.clinic_id WHERE r.clinic_id=$1 ORDER BY r.created_at DESC`,[clinicId])).rows;}
export async function createDataRequest(clinicId:string,input:Record<string,unknown>){const result=await(await ready()).query(`INSERT INTO data_requests(clinic_id,contact_id,request_type,requested_by,notes) VALUES($1,$2,$3,$4,$5) RETURNING *`,[clinicId,input.contactId||null,input.requestType,input.requestedBy??null,input.notes??null]);await createAuditLog(clinicId,"data_request.created","data_request",result.rows[0].id,{requestType:input.requestType});return result.rows[0];}
export async function completeDataRequest(clinicId:string,id:string){const db=await ready();const client=await db.connect();try{await client.query("BEGIN");const existing=await client.query("SELECT * FROM data_requests WHERE clinic_id=$1 AND id=$2 FOR UPDATE",[clinicId,id]);if(!existing.rows[0])throw new Error("Record not found");if(existing.rows[0].request_type==="deletion"&&existing.rows[0].contact_id)await client.query("DELETE FROM contacts WHERE clinic_id=$1 AND id=$2",[clinicId,existing.rows[0].contact_id]);if(existing.rows[0].request_type==="consent_withdrawal"&&existing.rows[0].contact_id)await client.query("UPDATE contacts SET consent_status='withdrawn',opted_out_at=now(),updated_at=now() WHERE clinic_id=$1 AND id=$2",[clinicId,existing.rows[0].contact_id]);const result=await client.query("UPDATE data_requests SET status='completed',completed_at=now() WHERE clinic_id=$1 AND id=$2 RETURNING *",[clinicId,id]);await client.query("INSERT INTO audit_logs(clinic_id,actor_type,action,resource_type,resource_id) VALUES($1,'user','data_request.completed','data_request',$2)",[clinicId,id]);await client.query("COMMIT");return result.rows[0];}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}}
export async function exportClinicData(clinicId:string){const db=await ready();const [clinic,contacts,appointments,campaigns,requests]=await Promise.all([db.query("SELECT id,name,timezone,privacy_contact,address,website,support_number,created_at FROM clinics WHERE id=$1",[clinicId]),db.query("SELECT id,phone,name,consent_status,consent_source,consent_wording,consent_purpose,consent_category,consent_at,opted_out_at,created_at FROM contacts WHERE clinic_id=$1",[clinicId]),db.query("SELECT id,contact_id,service,starts_at,ends_at,status,source,created_at FROM appointments WHERE clinic_id=$1",[clinicId]),db.query("SELECT id,name,template_name,status,audience_count,scheduled_at,created_at FROM campaigns WHERE clinic_id=$1",[clinicId]),db.query("SELECT * FROM data_requests WHERE clinic_id=$1",[clinicId])]);await createAuditLog(clinicId,"data.exported","clinic",clinicId);return {clinic:clinic.rows[0],contacts:contacts.rows,appointments:appointments.rows,campaigns:campaigns.rows,dataRequests:requests.rows,exportedAt:new Date().toISOString()};}
export async function findClinicMetaConnection(phoneNumberId:string){const result=await(await ready()).query(`SELECT clinic_id,configuration,encrypted_credentials FROM clinic_integrations WHERE provider='meta_whatsapp' AND status='connected' AND configuration->>'phoneNumberId'=$1 LIMIT 1`,[phoneNumberId]);if(!result.rows[0])return null;return {...result.rows[0],credentials:decryptIntegrationCredentials<{accessToken:string}>(result.rows[0].encrypted_credentials)};}
export async function getClinicMetaConnection(clinicId:string){const result=await(await ready()).query(`SELECT clinic_id,configuration,encrypted_credentials FROM clinic_integrations WHERE clinic_id=$1 AND provider='meta_whatsapp' AND status='connected' LIMIT 1`,[clinicId]);if(!result.rows[0])return null;return {...result.rows[0],credentials:decryptIntegrationCredentials<{accessToken:string}>(result.rows[0].encrypted_credentials)};}
export async function queueOutboundMessage(input:{clinicId:string;phone:string;contactId?:string|null;conversationId?:string|null;appointmentId?:string|null;campaignId?:string|null;category?:string;templateName?:string|null;body?:string|null;scheduledAt?:string}){const result=await(await ready()).query(`INSERT INTO outbound_messages(clinic_id,contact_id,conversation_id,appointment_id,campaign_id,recipient_phone,category,template_name,body,scheduled_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,COALESCE($10::timestamptz,now())) ON CONFLICT DO NOTHING RETURNING *`,[input.clinicId,input.contactId??null,input.conversationId??null,input.appointmentId??null,input.campaignId??null,input.phone,input.category??"service",input.templateName??null,input.body??null,input.scheduledAt??null]);return result.rows[0]??null;}
export async function listOutboundMessages(clinicId:string,limit=100){return(await(await ready()).query("SELECT * FROM outbound_messages WHERE clinic_id=$1 ORDER BY created_at DESC LIMIT $2",[clinicId,Math.min(limit,500)])).rows;}
export async function claimDueOutboundMessages(limit=50){const db=await ready();const result=await db.query(`WITH due AS(SELECT id FROM outbound_messages WHERE status IN('queued','waiting_for_connection') AND scheduled_at<=now() ORDER BY scheduled_at FOR UPDATE SKIP LOCKED LIMIT $1) UPDATE outbound_messages o SET status='processing' FROM due WHERE o.id=due.id RETURNING o.*`,[limit]);return result.rows;}
export async function finishOutboundMessage(id:string,input:{status:string;externalMessageId?:string;failureReason?:string}){const db=await ready();const updated=await db.query<{message_id:string|null;campaign_id:string|null}>("UPDATE outbound_messages SET status=$2,external_message_id=COALESCE($3,external_message_id),failure_reason=$4,sent_at=CASE WHEN $2='sent' THEN now() ELSE sent_at END WHERE id=$1 RETURNING message_id,campaign_id",[id,input.status,input.externalMessageId??null,input.failureReason??null]);const row=updated.rows[0];if(row?.message_id)await db.query("UPDATE messages SET delivery_status=$2,external_message_id=COALESCE($3,external_message_id) WHERE id=$1",[row.message_id,input.status,input.externalMessageId??null]);if(row?.campaign_id&&input.status==="sent")await db.query(`UPDATE campaigns SET sent_count=(SELECT count(*) FROM outbound_messages WHERE campaign_id=$1 AND status IN('sent','delivered','read')),status=CASE WHEN NOT EXISTS(SELECT 1 FROM outbound_messages WHERE campaign_id=$1 AND status IN('queued','processing','waiting_for_connection')) THEN 'sent' ELSE status END WHERE id=$1`,[row.campaign_id]);}

function singaporeDateTime(date:string,time:string){const value=new Date(`${date}T${time}:00+08:00`);if(Number.isNaN(value.getTime()))throw new Error("Invalid appointment time");return value.toISOString();}
export async function bookWhatsAppAppointment(input:{clinicId:string;phone:string;name?:string;service:string;date:string;time:string}){const db=await ready();const contact=await db.query<{id:string}>(`INSERT INTO contacts(clinic_id,phone,name,consent_status,consent_source,consent_category) VALUES($1,$2,$3,'service_only','WhatsApp conversation','service') ON CONFLICT(clinic_id,phone) DO UPDATE SET name=COALESCE(EXCLUDED.name,contacts.name),updated_at=now() RETURNING id`,[input.clinicId,input.phone,input.name??null]);const startsAt=singaporeDateTime(input.date,input.time);const endsAt=new Date(new Date(startsAt).getTime()+30*60_000).toISOString();return createAppointment(input.clinicId,{contactId:contact.rows[0].id,service:input.service,startsAt,endsAt,status:"confirmed",source:"whatsapp"});}
export async function cancelWhatsAppAppointment(input:{clinicId:string;phone:string;date:string;time:string}){const startsAt=singaporeDateTime(input.date,input.time);const result=await(await ready()).query(`SELECT a.id FROM appointments a JOIN contacts c ON c.id=a.contact_id AND c.clinic_id=a.clinic_id WHERE a.clinic_id=$1 AND c.phone=$2 AND abs(extract(epoch FROM(a.starts_at-$3::timestamptz)))<900 AND a.status<>'cancelled' ORDER BY a.created_at DESC LIMIT 1`,[input.clinicId,input.phone,startsAt]);if(!result.rows[0])throw new Error("Appointment not found");return updateAppointment(input.clinicId,result.rows[0].id,{status:"cancelled",skipNotification:true});}
export async function rescheduleWhatsAppAppointment(input:{clinicId:string;phone:string;oldDate:string;oldTime:string;newDate:string;newTime:string}){const oldStarts=singaporeDateTime(input.oldDate,input.oldTime);const result=await(await ready()).query(`SELECT a.id FROM appointments a JOIN contacts c ON c.id=a.contact_id AND c.clinic_id=a.clinic_id WHERE a.clinic_id=$1 AND c.phone=$2 AND abs(extract(epoch FROM(a.starts_at-$3::timestamptz)))<900 AND a.status<>'cancelled' ORDER BY a.created_at DESC LIMIT 1`,[input.clinicId,input.phone,oldStarts]);if(!result.rows[0])throw new Error("Appointment not found");const startsAt=singaporeDateTime(input.newDate,input.newTime);return updateAppointment(input.clinicId,result.rows[0].id,{startsAt,endsAt:new Date(new Date(startsAt).getTime()+30*60_000).toISOString(),status:"confirmed",skipNotification:true});}
export async function runRetentionCleanup(){const db=await ready();const clinics=await db.query<{id:string;months:number}>(`SELECT id,COALESCE(NULLIF(settings->>'retentionMonths','')::int,12) AS months FROM clinics`);let deletedMessages=0,deletedOutbox=0;for(const clinic of clinics.rows){const messages=await db.query("DELETE FROM messages WHERE clinic_id=$1 AND created_at<now()-make_interval(months=>$2) RETURNING id",[clinic.id,clinic.months]);const outbox=await db.query("DELETE FROM outbound_messages WHERE clinic_id=$1 AND created_at<now()-make_interval(months=>$2) AND status IN('sent','failed') RETURNING id",[clinic.id,clinic.months]);deletedMessages+=messages.rowCount??0;deletedOutbox+=outbox.rowCount??0;if((messages.rowCount??0)+(outbox.rowCount??0)>0)await createAuditLog(clinic.id,"retention.cleanup","clinic",clinic.id,{deletedMessages:messages.rowCount,deletedOutbox:outbox.rowCount});}return {clinics:clinics.rowCount,deletedMessages,deletedOutbox};}

export async function listContacts(clinicId: string, search = "") {
  const result = await (await ready()).query(
    `SELECT * FROM contacts WHERE clinic_id = $1
       AND ($2 = '' OR name ILIKE '%' || $2 || '%' OR phone ILIKE '%' || $2 || '%')
     ORDER BY updated_at DESC`, [clinicId, search]
  );
  return result.rows;
}

export async function createContact(clinicId: string, input: Record<string, unknown>) {
  const result = await (await ready()).query(
    `INSERT INTO contacts (clinic_id, phone, name, consent_status, consent_source, consent_wording, consent_purpose, consent_category, consent_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [clinicId, input.phone, input.name ?? null, input.consentStatus ?? "unknown", input.consentSource ?? null,input.consentWording??null,input.consentPurpose??null,input.consentCategory??null, input.consentAt ?? null]
  );
  await createAuditLog(clinicId,"contact.created","contact",result.rows[0].id,{consentStatus:input.consentStatus??"unknown"});
  return result.rows[0];
}

export async function updateContact(clinicId: string, id: string, input: Record<string, unknown>) {
  const optedOut = input.consentStatus === "withdrawn" ? new Date().toISOString() : null;
  const result = await (await ready()).query(
    `UPDATE contacts SET phone=COALESCE($3,phone), name=COALESCE($4,name),
       consent_status=COALESCE($5,consent_status), consent_source=COALESCE($6,consent_source),
       consent_at=COALESCE($7,consent_at), opted_out_at=CASE WHEN $5='withdrawn' THEN COALESCE(opted_out_at,$8) WHEN $5 IS NOT NULL THEN NULL ELSE opted_out_at END,
       consent_purpose=COALESCE($9,consent_purpose),consent_category=COALESCE($10,consent_category),consent_wording=COALESCE($11,consent_wording),updated_at=now() WHERE clinic_id=$1 AND id=$2 RETURNING *`,
    [clinicId, id, input.phone ?? null, input.name ?? null, input.consentStatus ?? null, input.consentSource ?? null, input.consentAt ?? null, optedOut,input.consentPurpose??null,input.consentCategory??null,input.consentWording??null]
  );
  if (!result.rows[0]) throw new Error("Record not found");
  if(input.consentStatus==="withdrawn")await(await ready()).query("DELETE FROM outbound_messages WHERE clinic_id=$1 AND contact_id=$2 AND category='marketing' AND status IN('queued','waiting_for_connection')",[clinicId,id]);
  await createAuditLog(clinicId,"contact.updated","contact",id,{consentStatus:input.consentStatus??undefined});
  return result.rows[0];
}

export async function deleteContact(clinicId: string, id: string) {
  const result = await (await ready()).query("DELETE FROM contacts WHERE clinic_id=$1 AND id=$2 RETURNING id", [clinicId, id]);
  if (!result.rows[0]) throw new Error("Record not found");
  await createAuditLog(clinicId,"contact.deleted","contact",id);
}

export async function listConversations(clinicId: string, status?: string) {
  const result = await (await ready()).query(
    `SELECT c.*, x.name AS contact_name, x.phone,
       (SELECT body FROM messages m WHERE m.clinic_id=$1 AND m.conversation_id=c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
       (SELECT count(*)::int FROM messages m WHERE m.clinic_id=$1 AND m.conversation_id=c.id) AS message_count
     FROM conversations c JOIN contacts x ON x.id=c.contact_id AND x.clinic_id=c.clinic_id
     WHERE c.clinic_id=$1 AND ($2::text IS NULL OR c.status=$2)
     ORDER BY c.last_message_at DESC`, [clinicId, status ?? null]
  );
  return result.rows;
}

export async function getConversation(clinicId: string, id: string) {
  const db = await ready();
  const conversation = await db.query(
    `SELECT c.*, x.name AS contact_name, x.phone FROM conversations c
     JOIN contacts x ON x.id=c.contact_id AND x.clinic_id=c.clinic_id
     WHERE c.clinic_id=$1 AND c.id=$2`, [clinicId, id]
  );
  if (!conversation.rows[0]) throw new Error("Record not found");
  const messages = await db.query(
    "SELECT * FROM messages WHERE clinic_id=$1 AND conversation_id=$2 ORDER BY created_at ASC", [clinicId, id]
  );
  return { ...conversation.rows[0], messages: messages.rows };
}

export async function updateConversation(clinicId: string, id: string, input: Record<string, unknown>) {
  const db = await ready();
  if (input.assignedUserId) {
    const user = await db.query("SELECT id FROM clinic_users WHERE clinic_id=$1 AND id=$2", [clinicId, input.assignedUserId]);
    if (!user.rows[0]) throw new Error("Invalid assignedUserId");
  }
  const result = await db.query(
    `UPDATE conversations SET status=COALESCE($3,status), handover_state=COALESCE($4,handover_state),
       assigned_user_id=CASE WHEN $5::text IS NULL THEN assigned_user_id ELSE $5::uuid END
     WHERE clinic_id=$1 AND id=$2 RETURNING *`,
    [clinicId, id, input.status ?? null, input.handoverState ?? null, input.assignedUserId ?? null]
  );
  if (!result.rows[0]) throw new Error("Record not found");
  return result.rows[0];
}

export async function createMessage(clinicId: string, conversationId: string, input: Record<string, unknown>) {
  const db = await ready();const client=await db.connect();try{await client.query("BEGIN");
  const result = await client.query(
    `INSERT INTO messages (clinic_id, conversation_id, external_message_id, direction, author_type, body, delivery_status)
     SELECT $1,$2,$3,$4,$5,$6,$7 FROM conversations c WHERE c.clinic_id=$1 AND c.id=$2 RETURNING *`,
    [clinicId, conversationId, input.externalMessageId ?? null, input.direction ?? "outbound", input.authorType ?? "staff", input.body, input.deliveryStatus ?? "queued"]
  );
  if (!result.rows[0]) throw new Error("Record not found");
  await client.query("UPDATE conversations SET last_message_at=now() WHERE clinic_id=$1 AND id=$2", [clinicId, conversationId]);
  if((input.direction??"outbound")==="outbound")await client.query(`INSERT INTO outbound_messages(clinic_id,contact_id,conversation_id,message_id,recipient_phone,category,body) SELECT $1,c.contact_id,c.id,$4,x.phone,'service',$3 FROM conversations c JOIN contacts x ON x.id=c.contact_id AND x.clinic_id=c.clinic_id WHERE c.clinic_id=$1 AND c.id=$2`,[clinicId,conversationId,input.body,result.rows[0].id]);
  await client.query("COMMIT");return result.rows[0];
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
}

export async function listAppointments(clinicId: string, from?: string, to?: string) {
  const result = await (await ready()).query(
    `SELECT a.*, x.name AS contact_name, x.phone FROM appointments a
     LEFT JOIN contacts x ON x.id=a.contact_id AND x.clinic_id=a.clinic_id
     WHERE a.clinic_id=$1 AND ($2::timestamptz IS NULL OR a.starts_at >= $2)
       AND ($3::timestamptz IS NULL OR a.starts_at < $3) ORDER BY a.starts_at`, [clinicId, from ?? null, to ?? null]
  );
  return result.rows;
}

async function assertNoAppointmentOverlap(client: PoolClient, clinicId: string, startsAt: string, endsAt: string, excludeId?: string) {
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [clinicId]);
  const overlap = await client.query(
    `SELECT id FROM appointments WHERE clinic_id=$1 AND status <> 'cancelled'
       AND ($4::uuid IS NULL OR id <> $4) AND starts_at < $3::timestamptz
       AND COALESCE(ends_at, starts_at + interval '30 minutes') > $2::timestamptz LIMIT 1`,
    [clinicId, startsAt, endsAt, excludeId ?? null]
  );
  if (overlap.rows[0]) throw new Error("Appointment overlaps an existing appointment");
}

export async function createAppointment(clinicId: string, input: Record<string, unknown>) {
  const db = await ready();
  const client = await db.connect();
  let createdCalendarEvent: { calendarId: string; eventId: string } | null = null;
  try {
    await client.query("BEGIN");
    if (input.contactId) {
      const contact = await client.query("SELECT id FROM contacts WHERE clinic_id=$1 AND id=$2", [clinicId, input.contactId]);
      if (!contact.rows[0]) throw new Error("Invalid contactId");
    }
    await assertNoAppointmentOverlap(client, clinicId, input.startsAt as string, input.endsAt as string);
    let externalBookingId = input.externalBookingId ?? null;
    const calendarId = await getClinicCalendarId(clinicId);
    if (calendarId) {
      const available = await checkGoogleCalendarAvailability({
        calendarId,
        startsAt: input.startsAt as string,
        endsAt: input.endsAt as string,
      });
      if (!available) throw new Error("Google Calendar slot is unavailable");
      const event = await createGoogleCalendarEvent({
        calendarId,
        summary: input.service as string,
        description: "Created from the Clinic AI appointment calendar.",
        startsAt: input.startsAt as string,
        endsAt: input.endsAt as string,
      });
      externalBookingId = event.id;
      createdCalendarEvent = { calendarId, eventId: event.id };
    }
    const result = await client.query(
      `INSERT INTO appointments (clinic_id,contact_id,external_booking_id,service,starts_at,ends_at,status,source,reminder_state)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb) RETURNING *`,
      [clinicId, input.contactId ?? null, externalBookingId, input.service, input.startsAt, input.endsAt,
        input.status ?? "pending", input.source ?? "dashboard", JSON.stringify(input.reminderState ?? {})]
    );
    if(input.contactId){
      if(input.source!=="whatsapp")await client.query(`INSERT INTO outbound_messages(clinic_id,contact_id,appointment_id,recipient_phone,category,template_name) SELECT $1,c.id,$2,c.phone,'appointment_confirmation','appointment_confirmation' FROM contacts c WHERE c.clinic_id=$1 AND c.id=$3`,[clinicId,result.rows[0].id,input.contactId]);
      await client.query(`INSERT INTO outbound_messages(clinic_id,contact_id,appointment_id,recipient_phone,category,template_name,scheduled_at)
        SELECT $1,c.id,$2,c.phone,'appointment_reminder','appointment_reminder',reminder_at FROM contacts c
        CROSS JOIN LATERAL unnest(ARRAY[$3::timestamptz-interval '3 days',$3::timestamptz-interval '24 hours',$3::timestamptz-interval '2 hours']) reminder_at
        WHERE c.clinic_id=$1 AND c.id=$4 AND reminder_at>now() ON CONFLICT DO NOTHING`,[clinicId,result.rows[0].id,input.startsAt,input.contactId]);
    }
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    if (createdCalendarEvent) {
      await deleteGoogleCalendarEvent(createdCalendarEvent.calendarId, createdCalendarEvent.eventId).catch(() => undefined);
    }
    throw error;
  } finally { client.release(); }
}

export async function updateAppointment(clinicId: string, id: string, input: Record<string, unknown>) {
  const db = await ready();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query("SELECT * FROM appointments WHERE clinic_id=$1 AND id=$2 FOR UPDATE", [clinicId, id]);
    if (!current.rows[0]) throw new Error("Record not found");
    if (input.contactId) {
      const contact = await client.query("SELECT id FROM contacts WHERE clinic_id=$1 AND id=$2", [clinicId, input.contactId]);
      if (!contact.rows[0]) throw new Error("Invalid contactId");
    }
    const startsAt = input.startsAt as string | undefined ?? current.rows[0].starts_at.toISOString();
    const endsAt = input.endsAt as string | undefined ?? current.rows[0].ends_at?.toISOString() ?? new Date(new Date(startsAt).getTime() + 30 * 60_000).toISOString();
    if (new Date(endsAt) <= new Date(startsAt)) throw new Error("Invalid endsAt");
    if (input.status !== "cancelled") await assertNoAppointmentOverlap(client, clinicId, startsAt, endsAt, id);
    let externalBookingId = current.rows[0].external_booking_id as string | null;
    const scheduleChanged = input.startsAt !== undefined || input.endsAt !== undefined;
    const calendarId = await getClinicCalendarId(clinicId);
    if (input.status === "cancelled" && externalBookingId && calendarId) {
      await deleteGoogleCalendarEvent(calendarId, externalBookingId);
      externalBookingId = null;
    } else if (input.status !== "cancelled" && (!externalBookingId || scheduleChanged)) {
      if (calendarId) {
        const available = await checkGoogleCalendarAvailability({ calendarId, startsAt, endsAt, excludeEventId: externalBookingId ?? undefined });
        if (!available) throw new Error("Google Calendar slot is unavailable");
        const eventInput = { calendarId, summary: (input.service as string | undefined) ?? current.rows[0].service, description: "Created from the Clinic AI appointment calendar.", startsAt, endsAt };
        const event = externalBookingId
          ? await updateGoogleCalendarEvent({ ...eventInput, eventId: externalBookingId })
          : await createGoogleCalendarEvent(eventInput);
        externalBookingId = event.id;
      }
    }
    const result = await client.query(
      `UPDATE appointments SET contact_id=COALESCE($3,contact_id), service=COALESCE($4,service), starts_at=$5,
       ends_at=$6, status=COALESCE($7,status), source=COALESCE($8,source), reminder_state=COALESCE($9::jsonb,reminder_state),
       external_booking_id=$10
       WHERE clinic_id=$1 AND id=$2 RETURNING *`,
      [clinicId,id,input.contactId ?? null,input.service ?? null,startsAt,endsAt,input.status ?? null,input.source ?? null,
        input.reminderState === undefined ? null : JSON.stringify(input.reminderState), externalBookingId]
    );
    if(input.status==="cancelled"||scheduleChanged){
      await client.query("DELETE FROM outbound_messages WHERE clinic_id=$1 AND appointment_id=$2 AND status='queued'",[clinicId,id]);
    }
    if((input.status==="cancelled"||scheduleChanged)&&result.rows[0].contact_id&&!input.skipNotification){
      await client.query(`INSERT INTO outbound_messages(clinic_id,contact_id,appointment_id,recipient_phone,category,template_name) SELECT $1,c.id,$2,c.phone,$3,$4 FROM contacts c WHERE c.clinic_id=$1 AND c.id=$5`,[clinicId,id,input.status==="cancelled"?"appointment_cancelled":"appointment_updated",input.status==="cancelled"?"appointment_cancelled":"appointment_updated",result.rows[0].contact_id]);
    }
    if(input.status!=="cancelled"&&scheduleChanged&&result.rows[0].contact_id){
      await client.query(`INSERT INTO outbound_messages(clinic_id,contact_id,appointment_id,recipient_phone,category,template_name,scheduled_at)
        SELECT $1,c.id,$2,c.phone,'appointment_reminder','appointment_reminder',reminder_at FROM contacts c
        CROSS JOIN LATERAL unnest(ARRAY[$3::timestamptz-interval '3 days',$3::timestamptz-interval '24 hours',$3::timestamptz-interval '2 hours']) reminder_at
        WHERE c.clinic_id=$1 AND c.id=$4 AND reminder_at>now() ON CONFLICT DO NOTHING`,[clinicId,id,startsAt,result.rows[0].contact_id]);
    }
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}

export async function deleteAppointment(clinicId: string, id: string) {
  const result = await (await ready()).query<{ id: string; external_booking_id: string | null }>("DELETE FROM appointments WHERE clinic_id=$1 AND id=$2 RETURNING id, external_booking_id", [clinicId,id]);
  if (!result.rows[0]) throw new Error("Record not found");
  const calendarId = await getClinicCalendarId(clinicId);
  if (calendarId && result.rows[0].external_booking_id) {
    await deleteGoogleCalendarEvent(calendarId, result.rows[0].external_booking_id);
  }
}

export async function listCampaigns(clinicId: string) {
  return (await (await ready()).query("SELECT * FROM campaigns WHERE clinic_id=$1 ORDER BY created_at DESC", [clinicId])).rows;
}

export async function createCampaign(clinicId: string, input: Record<string, unknown>) {
  const db=await ready();const client=await db.connect();try{await client.query("BEGIN");
    const eligible=await client.query("SELECT count(*)::int AS count FROM contacts WHERE clinic_id=$1 AND consent_status='active' AND opted_out_at IS NULL",[clinicId]);
    const audienceCount=eligible.rows[0].count as number;
    const result=await client.query(`INSERT INTO campaigns(clinic_id,name,template_name,status,audience_count,scheduled_at,message_category) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,[clinicId,input.name,input.templateName??null,input.status??"draft",audienceCount,input.scheduledAt??null,input.messageCategory??"marketing"]);
    if(input.status==="scheduled")await client.query(`INSERT INTO outbound_messages(clinic_id,contact_id,campaign_id,recipient_phone,category,template_name,scheduled_at) SELECT $1,id,$2,phone,'marketing',$3,COALESCE($4::timestamptz,now()) FROM contacts WHERE clinic_id=$1 AND consent_status='active' AND opted_out_at IS NULL`,[clinicId,result.rows[0].id,input.templateName??null,input.scheduledAt??null]);
    await client.query("COMMIT");return result.rows[0];
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
}

export async function updateCampaign(clinicId: string, id: string, input: Record<string, unknown>) {
  const result = await (await ready()).query(
    `UPDATE campaigns SET name=COALESCE($3,name),template_name=COALESCE($4,template_name),status=COALESCE($5,status),
      audience_count=COALESCE($6,audience_count),scheduled_at=COALESCE($7,scheduled_at)
     WHERE clinic_id=$1 AND id=$2 RETURNING *`,
    [clinicId,id,input.name ?? null,input.templateName ?? null,input.status ?? null,input.audienceCount ?? null,input.scheduledAt ?? null]
  );
  if (!result.rows[0]) throw new Error("Record not found");
  return result.rows[0];
}

export async function deleteCampaign(clinicId: string, id: string) {
  const result = await (await ready()).query("DELETE FROM campaigns WHERE clinic_id=$1 AND id=$2 RETURNING id", [clinicId,id]);
  if (!result.rows[0]) throw new Error("Record not found");
}

export async function getDashboardSummary(clinicId: string) {
  const result = await (await ready()).query(
    `SELECT
      (SELECT count(*)::int FROM contacts WHERE clinic_id=$1) AS contacts,
      (SELECT count(*)::int FROM conversations WHERE clinic_id=$1 AND status='open') AS open_conversations,
      (SELECT count(*)::int FROM conversations WHERE clinic_id=$1 AND handover_state<>'assistant') AS handovers,
      (SELECT count(*)::int FROM appointments WHERE clinic_id=$1 AND starts_at::date=(now() AT TIME ZONE 'Asia/Singapore')::date AND status<>'cancelled') AS appointments_today,
      (SELECT count(*)::int FROM messages WHERE clinic_id=$1 AND created_at >= (date_trunc('day',now() AT TIME ZONE 'Asia/Singapore') AT TIME ZONE 'Asia/Singapore')) AS messages_today,
      (SELECT COALESCE(sum(quantity),0) FROM usage_events WHERE clinic_id=$1 AND created_at >= (date_trunc('month',now() AT TIME ZONE 'Asia/Singapore') AT TIME ZONE 'Asia/Singapore')) AS usage_this_month,
      (SELECT COALESCE(sum(estimated_cost_usd),0) FROM usage_events WHERE clinic_id=$1 AND created_at >= (date_trunc('month',now() AT TIME ZONE 'Asia/Singapore') AT TIME ZONE 'Asia/Singapore')) AS estimated_cost_usd`, [clinicId]
  );
  const clinic=await getClinic(clinicId);const settings=clinic.settings??{};const performance=await(await ready()).query(`SELECT
    count(*) FILTER(WHERE source='whatsapp' AND status<>'cancelled' AND created_at>=date_trunc('month',now()))::int AS ai_bookings,
    count(*) FILTER(WHERE source='whatsapp' AND status<>'cancelled' AND (extract(hour FROM starts_at AT TIME ZONE 'Asia/Singapore')<9 OR extract(hour FROM starts_at AT TIME ZONE 'Asia/Singapore')>=18) AND created_at>=date_trunc('month',now()))::int AS after_hours_bookings,
    (SELECT count(DISTINCT conversation_id)::int FROM messages WHERE clinic_id=$1 AND author_type='assistant' AND created_at>=date_trunc('month',now())) AS conversations_handled,
    (SELECT count(*)::int FROM outbound_messages WHERE clinic_id=$1 AND category='appointment_reminder' AND status IN('sent','delivered','read') AND sent_at>=date_trunc('month',now())) AS reminders_sent
    FROM appointments WHERE clinic_id=$1`,[clinicId]);const metrics=performance.rows[0];const serviceValue=Number(settings.averageServiceValue||0);const hourlyCost=Number(settings.staffHourlyCost||0);const minutesSaved=Number(settings.minutesSavedPerConversation||5);return {...result.rows[0],...metrics,estimated_revenue_generated:Number(metrics.ai_bookings)*serviceValue,estimated_staff_cost_saved:Number(metrics.conversations_handled)*minutesSaved/60*hourlyCost};
}

export async function listUsage(clinicId: string, from?: string, to?: string) {
  const result = await (await ready()).query(
    `SELECT provider,event_type,sum(quantity) AS quantity,sum(estimated_cost_usd) AS estimated_cost_usd
     FROM usage_events WHERE clinic_id=$1 AND ($2::timestamptz IS NULL OR created_at >= $2)
       AND ($3::timestamptz IS NULL OR created_at < $3)
     GROUP BY provider,event_type ORDER BY provider,event_type`, [clinicId,from ?? null,to ?? null]
  );
  return result.rows;
}
