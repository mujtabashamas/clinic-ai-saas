import {OAuth2Client} from "google-auth-library";
import {NextRequest} from "next/server";
import {requirePlatformAdmin} from "@/lib/server/api";
export async function isJobAuthorized(request:NextRequest){if(requirePlatformAdmin(request))return true;const header=request.headers.get("authorization");if(!header?.startsWith("Bearer "))return false;try{const audience=process.env.WEBHOOK_BASE_URL?.replace(/\/$/,"");if(!audience)return false;const ticket=await new OAuth2Client().verifyIdToken({idToken:header.slice(7),audience});return ticket.getPayload()?.email===process.env.SCHEDULER_SERVICE_ACCOUNT;}catch{return false;}}
