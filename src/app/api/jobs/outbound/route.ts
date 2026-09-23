import {NextRequest,NextResponse} from "next/server";
import {claimDueOutboundMessages} from "@/lib/server/repositories";
import {deliverOutboundMessage} from "@/lib/server/outbound";
import {unauthorized} from "@/lib/server/api";
import {isJobAuthorized} from "@/lib/server/job-auth";
export const runtime="nodejs";export async function POST(request:NextRequest){if(!await isJobAuthorized(request))return unauthorized();const messages=await claimDueOutboundMessages();const results={sent:0,failed:0,waiting:0};for(const message of messages){const status=await deliverOutboundMessage(message);results[status]++;}return NextResponse.json({processed:messages.length,...results});}
