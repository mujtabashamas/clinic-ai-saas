import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, parseSessionToken, safeRedirectPath } from "@/lib/auth";
import { sessionStillActive } from "@/lib/server/session-access";

const PUBLIC_PATHS = [
  "/",
  "/login",
  "/change-password",
  "/favicon.ico",
  "/icon",
  "/icon.svg",
  "/privacy",
  "/terms",
  "/support",
  "/data-deletion",
  "/api/whatsapp",
  "/api/health",
];

const SCANNER_PATH_PATTERNS = [
  /^\/\./,
  /\/\.env(?:$|\/)/i,
  /\/\.git(?:$|\/)/i,
  /\/[^/]+\.php$/i,
  /^\/(?:cgi-bin|wp-[^/]*|wordpress|vendor|storage|config|backup|backups|old|tmp)(?:$|\/)/i,
  /^\/(?:phpinfo|pinfo|info|debug|server-status|server-info|_profiler|_fragment|ueditor)(?:$|\/)/i,
];

function isPublicPath(pathname: string) {
  return pathname.startsWith("/api/jobs/")||PUBLIC_PATHS.some((p) => pathname === p || ((p === "/icon" || p === "/favicon.ico") && pathname.startsWith(p)));
}

function isScannerPath(pathname: string) {
  return SCANNER_PATH_PATTERNS.some((pattern) => pattern.test(pathname));
}

function isServerActionProbe(req: NextRequest) {
  return (
    req.headers.has("next-action") ||
    req.headers.has("x-next-action") ||
    req.headers.has("x-nextjs-action")
  );
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (isScannerPath(pathname)) {
    return new NextResponse(null, { status: 404 });
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const session=parseSessionToken(req.cookies.get(AUTH_COOKIE)?.value);
  if(session){
    if(!await sessionStillActive(session)){
      const response=pathname.startsWith("/api/")?NextResponse.json({error:"Session expired"},{status:401}):NextResponse.redirect(new URL("/login",req.url));
      response.cookies.delete(AUTH_COOKIE);
      return response;
    }
    if(session.mustChangePassword&&pathname!=="/change-password")return NextResponse.redirect(new URL("/change-password",req.url));
    if(session.role==="platform_admin"&&(pathname==="/"||pathname==="/dashboard"))return NextResponse.redirect(new URL("/admin",req.url));
    const adminPath=pathname.startsWith("/admin")||pathname.startsWith("/onboarding")||pathname.startsWith("/api/clinics")||pathname.startsWith("/api/users")||pathname.startsWith("/api/platform");
    if(session.role==="platform_admin"&&!adminPath)return NextResponse.redirect(new URL("/admin",req.url));
    if(session.role!=="platform_admin"&&adminPath)return NextResponse.redirect(new URL("/dashboard",req.url));
    const clinicAdminOnly=pathname.startsWith("/campaigns")||pathname.startsWith("/reports")||pathname.startsWith("/compliance")||pathname.startsWith("/settings")||pathname.startsWith("/api/campaigns")||pathname.startsWith("/api/reports")||pathname.startsWith("/api/compliance")||pathname.startsWith("/api/clinic");
    if(session.role==="staff"&&clinicAdminOnly)return pathname.startsWith("/api/")?NextResponse.json({error:"Unauthorized"},{status:401}):NextResponse.redirect(new URL("/dashboard",req.url));
    return NextResponse.next();
  }

  if(isServerActionProbe(req))return new NextResponse(null,{status:404});

  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set("from", safeRedirectPath(pathname));
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
