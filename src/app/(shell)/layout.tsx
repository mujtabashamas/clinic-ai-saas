import Sidebar from "@/components/Sidebar";
import MobileNav from "@/components/MobileNav";
import ToastHost from "@/components/ToastHost";
import { cookies } from "next/headers";
import { AUTH_COOKIE, parseSessionToken } from "@/lib/auth";

export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const session=parseSessionToken((await cookies()).get(AUTH_COOKIE)?.value);
  return (
    <div className="app-shell flex min-h-screen bg-black">
      <Sidebar session={session} />
      <main className="min-h-screen flex-1 pb-24 md:pb-0 md:pl-64">{children}</main>
      <MobileNav role={session?.role} />
      <ToastHost />
    </div>
  );
}
