"use server";

import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_COOKIE, createSessionToken, getAdminEmail, getSitePassword, parseSessionToken, safeRedirectPath } from "@/lib/auth";
import { authenticateClinicUser, changeClinicUserPassword } from "@/lib/server/repositories";

function timingSafeStringEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function loginAction(formData: FormData) {
  const password = formData.get("password") as string;
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const from = safeRedirectPath(formData.get("from"), "/dashboard");
  const sitePassword = getSitePassword();
  let token = "";
  let destination = from;
  if (sitePassword && email === getAdminEmail().toLowerCase() && timingSafeStringEqual(password, sitePassword)) {
    token=createSessionToken({userId:"platform-admin",email,name:"Platform Admin",role:"platform_admin",clinicId:null,clinicName:null,mustChangePassword:false});
    destination="/admin";
  } else {
    const user=await authenticateClinicUser(email,password);
    if(user){token=createSessionToken({userId:user.id,email:user.email,name:user.name,role:user.role,clinicId:user.clinic_id,clinicName:user.clinic_name,mustChangePassword:user.must_change_password});destination=user.must_change_password?"/change-password":from;}
  }
  if (token) {
    const jar = await cookies();
    jar.set(AUTH_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 8,
    });
    redirect(destination);
  }

  redirect(`/login?error=1&from=${encodeURIComponent(from)}`);
}

export async function changePasswordAction(formData:FormData){
  const jar=await cookies();const session=parseSessionToken(jar.get(AUTH_COOKIE)?.value);
  if(!session||session.role==="platform_admin")redirect("/login");
  const password=String(formData.get("password")??"");const confirm=String(formData.get("confirm")??"");
  if(password.length<10||password!==confirm)redirect("/change-password?error=1");
  await changeClinicUserPassword(session.userId,password);
  const {expiresAt:_,...renewed}=session; void _;
  jar.set(AUTH_COOKIE,createSessionToken({...renewed,mustChangePassword:false}),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:60*60*8});
  redirect("/dashboard");
}

export async function logoutAction() {
  const jar = await cookies();
  jar.delete(AUTH_COOKIE);
  redirect("/login");
}
