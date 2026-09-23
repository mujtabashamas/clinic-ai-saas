import { NextRequest, NextResponse } from "next/server";
import { requireClinicSession } from "@/lib/server/api";
import { saveClinicIntegration } from "@/lib/server/repositories";

export const runtime = "nodejs";

function firstWhatsAppPhone(businesses:Array<Record<string,unknown>>){for(const business of businesses){const wabas=(business.owned_whatsapp_business_accounts as {data?:Array<Record<string,unknown>>}|undefined)?.data??[];for(const waba of wabas){const phones=(waba.phone_numbers as {data?:Array<Record<string,unknown>>}|undefined)?.data??[];if(phones[0])return {businessId:business.id,businessName:business.name,wabaId:waba.id,wabaName:waba.name,phoneNumberId:phones[0].id,displayPhoneNumber:phones[0].display_phone_number,verifiedName:phones[0].verified_name};}}return null;}

export async function GET(request: NextRequest) {
  const session=requireClinicSession(request,["clinic_admin"]);
  const error = request.nextUrl.searchParams.get("error");
  const state = request.nextUrl.searchParams.get("state");
  const savedState = request.cookies.get("meta_oauth_state")?.value;
  const code = request.nextUrl.searchParams.get("code");
  const clinicId=request.cookies.get("meta_oauth_clinic")?.value;
  const target = new URL("/settings", request.nextUrl.origin);

  if (!session||session.clinicId!==clinicId||error || !code || !state || !savedState || state !== savedState) {
    target.searchParams.set("connection", "cancelled");
    return NextResponse.redirect(target);
  }

  const appId=process.env.META_APP_ID;const appSecret=process.env.META_APP_SECRET;
  if(!appId||!appSecret){target.searchParams.set("connection","config_required");return NextResponse.redirect(target);}
  try{
    const apiVersion=process.env.META_GRAPH_API_VERSION??"v22.0";
    const redirectUri=process.env.META_OAUTH_REDIRECT_URI??`${request.nextUrl.origin}/api/whatsapp/callback`;
    const tokenUrl=new URL(`https://graph.facebook.com/${apiVersion}/oauth/access_token`);
    tokenUrl.searchParams.set("client_id",appId);tokenUrl.searchParams.set("client_secret",appSecret);tokenUrl.searchParams.set("redirect_uri",redirectUri);tokenUrl.searchParams.set("code",code);
    const tokenResponse=await fetch(tokenUrl,{headers:{Accept:"application/json"},cache:"no-store"});
    const tokenResult=await tokenResponse.json() as {access_token?:string;token_type?:string;expires_in?:number;error?:{message?:string}};
    if(!tokenResponse.ok||!tokenResult.access_token)throw new Error(tokenResult.error?.message||"Meta token exchange failed");
    const accountsUrl=new URL(`https://graph.facebook.com/${apiVersion}/me/businesses`);
    accountsUrl.searchParams.set("fields","id,name,owned_whatsapp_business_accounts{id,name,phone_numbers{id,display_phone_number,verified_name}}");
    accountsUrl.searchParams.set("access_token",tokenResult.access_token);
    const accountsResponse=await fetch(accountsUrl,{headers:{Accept:"application/json"},cache:"no-store"});
    const accounts=await accountsResponse.json() as {data?:Array<Record<string,unknown>>;error?:{message?:string}};
    if(!accountsResponse.ok)throw new Error(accounts.error?.message||"Meta business discovery failed");
    const selected=firstWhatsAppPhone(accounts.data??[]);
    await saveClinicIntegration({clinicId:session.clinicId!,provider:"meta_whatsapp",status:selected?"connected":"action_required",configuration:{businesses:accounts.data??[],...(selected??{}),connectedAt:new Date().toISOString()},credentials:{accessToken:tokenResult.access_token,tokenType:tokenResult.token_type??"bearer",expiresAt:tokenResult.expires_in?new Date(Date.now()+tokenResult.expires_in*1000).toISOString():null}});
    target.searchParams.set("connection","connected");
  }catch(error){console.warn("[meta] Clinic connection failed",error);target.searchParams.set("connection","failed");}
  const response = NextResponse.redirect(target);
  response.cookies.delete("meta_oauth_state");
  response.cookies.delete("meta_oauth_clinic");
  return response;
}
