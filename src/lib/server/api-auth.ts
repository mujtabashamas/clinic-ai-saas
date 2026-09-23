import type { NextRequest } from "next/server";
import { AUTH_COOKIE, parseSessionToken } from "@/lib/auth";

export function isAuthenticatedRequest(request: NextRequest) {
  return Boolean(parseSessionToken(request.cookies.get(AUTH_COOKIE)?.value));
}
