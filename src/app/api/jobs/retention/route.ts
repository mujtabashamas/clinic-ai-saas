import {NextRequest,NextResponse} from "next/server";
import {runRetentionCleanup} from "@/lib/server/repositories";
import {unauthorized} from "@/lib/server/api";
import {isJobAuthorized} from "@/lib/server/job-auth";
export async function POST(request:NextRequest){if(!await isJobAuthorized(request))return unauthorized();return NextResponse.json(await runRetentionCleanup());}
