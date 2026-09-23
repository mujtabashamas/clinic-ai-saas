import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, parseSessionToken, type AuthSession, type UserRole } from "@/lib/auth";

export function getApiSession(request:NextRequest){return parseSessionToken(request.cookies.get(AUTH_COOKIE)?.value);}
export function requireClinicSession(request:NextRequest,roles:UserRole[]=["clinic_admin","staff"]):AuthSession|null{const session=getApiSession(request);return session?.clinicId&&roles.includes(session.role)?session:null;}
export function requirePlatformAdmin(request:NextRequest){const session=getApiSession(request);return session?.role==="platform_admin"?session:null;}

export function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export function jsonError(error: unknown) {
  console.error("API request failed", error instanceof Error ? {name:error.name,message:error.message,stack:error.stack} : {error:String(error)});
  const message = error instanceof Error ? error.message : "Unexpected server error";
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  const status = code === "23505" ? 409
    : code === "23503" || code === "23514" || code === "22P02" ? 400
    : message === "DATABASE_URL is not configured" ? 503
    : message === "Clinic not found" ? 404
      : message === "Record not found" ? 404
        : message === "Appointment overlaps an existing appointment" || message === "Google Calendar slot is unavailable" ? 409
          : message.startsWith("Invalid ") || message.startsWith("Missing ") ? 400
            : 500;
  const safeMessage = status >= 500 ? "The server could not complete this request" : message;
  return NextResponse.json({ error: safeMessage }, { status });
}

export function phoneNumber(value:unknown,name="phone",required=false){
  const raw=text(value,name,required);
  if(!raw)return undefined;
  const normalized=`${raw.startsWith("+")?"+":""}${raw.replace(/\D/g,"")}`;
  if(!/^\+[1-9]\d{7,14}$/.test(normalized))throw new Error(`Invalid ${name}`);
  return normalized;
}

export async function readJson(request: NextRequest) {
  try {
    return await request.json() as Record<string, unknown>;
  } catch {
    throw new Error("Invalid JSON body");
  }
}

export function text(value: unknown, name: string, required = false) {
  if (value === undefined || value === null || value === "") {
    if (required) throw new Error(`Missing ${name}`);
    return undefined;
  }
  if (typeof value !== "string") throw new Error(`Invalid ${name}`);
  const normalized = value.trim();
  if (required && !normalized) throw new Error(`Missing ${name}`);
  return normalized;
}

export function integer(value: unknown, name: string) {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) throw new Error(`Invalid ${name}`);
  return parsed;
}

export function dateTime(value: unknown, name: string, required = false) {
  const raw = text(value, name, required);
  if (!raw) return undefined;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid ${name}`);
  return date.toISOString();
}
