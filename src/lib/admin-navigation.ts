export function isAdminNavigationActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  if (href === "/admin/clinics") {
    if (pathname === href) return true;
    return pathname.startsWith("/admin/") && !["/admin/system", "/admin/usage"].some((route) => pathname === route || pathname.startsWith(`${route}/`));
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
