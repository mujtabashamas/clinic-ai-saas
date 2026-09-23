import type { AuthSession } from "@/lib/auth";
import { getDatabase } from "@/lib/server/database";

export async function sessionStillActive(session:AuthSession) {
  if(session.role==="platform_admin")return true;
  if(!session.clinicId)return false;
  try {
    const result=await getDatabase().query<{email:string;role:string;status:string;must_change_password:boolean;clinic_status:string}>(
      `SELECT u.email,u.role,u.status,u.must_change_password,c.status AS clinic_status
       FROM clinic_users u JOIN clinics c ON c.id=u.clinic_id
       WHERE u.id=$1 AND u.clinic_id=$2 LIMIT 1`,[session.userId,session.clinicId]
    );
    const user=result.rows[0];
    return Boolean(user&&user.status==="active"&&user.clinic_status!=="paused"&&user.email===session.email&&user.role===session.role&&user.must_change_password===session.mustChangePassword);
  } catch(error) {
    console.error("Session access check failed",error instanceof Error?error.message:String(error));
    return false;
  }
}
