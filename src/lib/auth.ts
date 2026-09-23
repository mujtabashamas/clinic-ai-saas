import crypto from "crypto";

export const AUTH_COOKIE = "clinic_ai_auth";
const DEV_SITE_PASSWORD = "REDACTED";
const DEV_AUTH_TOKEN = "REDACTED";

export type UserRole = "platform_admin" | "clinic_admin" | "staff";
export type AuthSession = { userId:string; email:string; name:string; role:UserRole; clinicId:string|null; clinicName:string|null; mustChangePassword:boolean; expiresAt:number };

export function getSitePassword() { return process.env.CLINIC_AI_SITE_PASSWORD || process.env.VOICE_CRM_SITE_PASSWORD || process.env.SITE_PASSWORD || (process.env.NODE_ENV === "production" ? "" : DEV_SITE_PASSWORD); }
export function getAdminEmail() { return process.env.CLINIC_AI_ADMIN_EMAIL || (process.env.NODE_ENV === "production" ? "" : "user@example.com"); }
export function getAuthToken() { return process.env.CLINIC_AI_AUTH_TOKEN || process.env.VOICE_CRM_AUTH_TOKEN || process.env.AUTH_TOKEN || (process.env.NODE_ENV === "production" ? "" : DEV_AUTH_TOKEN); }

function signature(value:string) { return crypto.createHmac("sha256",getAuthToken()).update(value).digest("base64url"); }
export function createSessionToken(session:Omit<AuthSession,"expiresAt">,maxAgeSeconds=60*60*8) {
  const payload=Buffer.from(JSON.stringify({...session,expiresAt:Date.now()+maxAgeSeconds*1000})).toString("base64url");
  return `${payload}.${signature(payload)}`;
}
export function parseSessionToken(token?:string|null):AuthSession|null {
  if(!token||!getAuthToken()) return null;
  const [payload,received]=token.split("."); if(!payload||!received)return null;
  const expected=signature(payload),a=Buffer.from(expected),b=Buffer.from(received);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return null;
  try { const s=JSON.parse(Buffer.from(payload,"base64url").toString("utf8")) as AuthSession; return s.email&&s.role&&s.expiresAt>Date.now()&&(s.role==="platform_admin"||Boolean(s.clinicId))?s:null; } catch{return null;}
}
export function hashPassword(password:string){const salt=crypto.randomBytes(16).toString("hex");return `scrypt:${salt}:${crypto.scryptSync(password,salt,64).toString("hex")}`;}
export function verifyPassword(password:string,encoded:string){const [algorithm,salt,stored]=encoded.split(":");if(algorithm!=="scrypt"||!salt||!stored)return false;const a=crypto.scryptSync(password,salt,64),b=Buffer.from(stored,"hex");return a.length===b.length&&crypto.timingSafeEqual(a,b);}

export function safeRedirectPath(value: unknown, fallback = "/dashboard") {
  const path = typeof value === "string" ? value : "";
  if (!path.startsWith("/") || path.startsWith("//")) return fallback;
  if (path.includes("\\") || path.includes("\n") || path.includes("\r")) return fallback;
  return path;
}
