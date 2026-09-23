import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireClinicSession,unauthorized } from "@/lib/server/api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const session=requireClinicSession(request,["clinic_admin"]);if(!session)return unauthorized();
  const appId = process.env.META_APP_ID;
  const redirectUri = process.env.META_OAUTH_REDIRECT_URI ?? `${request.nextUrl.origin}/api/whatsapp/callback`;
  if (!appId) {
    return NextResponse.json({ ok: false, error: "Meta onboarding is not configured yet." }, { status: 503 });
  }

  const state = crypto.randomBytes(24).toString("hex");
  const oauthUrl = new URL(`https://www.facebook.com/${process.env.META_GRAPH_API_VERSION ?? "v22.0"}/dialog/oauth`);
  oauthUrl.searchParams.set("client_id", appId);
  oauthUrl.searchParams.set("redirect_uri", redirectUri);
  oauthUrl.searchParams.set("state", state);
  if (process.env.META_EMBEDDED_SIGNUP_CONFIG_ID) oauthUrl.searchParams.set("config_id", process.env.META_EMBEDDED_SIGNUP_CONFIG_ID);
  const response = NextResponse.redirect(oauthUrl);
  response.cookies.set("meta_oauth_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/" });
  response.cookies.set("meta_oauth_clinic", session.clinicId!, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/" });
  return response;
}
