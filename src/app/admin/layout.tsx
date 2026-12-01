import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getAdminSession } from "@/lib/admin-auth"
import { adminLogout } from "@/app/login/actions"
import { AdminShell } from "@/components/admin/admin-shell"
import { countDraftNotices } from "@/lib/notices"

/**
 * The admin application layout — a completely separate area from the public
 * website. Public chrome (header/navbar/footer/tapestry) can never appear
 * here because it lives only in the (public) route group.
 *
 * Security model (all server-side):
 * 1. src/proxy.ts blocks every /admin/* request without an admin session and
 *    enforces role→route permissions before rendering.
 * 2. This layout re-verifies the session (defense in depth — the proxy is a
 *    fast filter, this is the gate) and redirects to /login when signed out.
 * 3. Every server action re-checks permissions via requirePermission().
 */
export const metadata: Metadata = {
  title: {
    default: "অ্যাডমিন প্যানেল",
    template: "%s | GHDM Admin",
  },
  robots: { index: false, follow: false },
}

/**
 * The layout reads the session and redirects unauthenticated visitors. With
 * cacheComponents, `instant = false` keeps this render blocking on the server
 * (no postponed static shell), so the redirect reaches the browser as a real
 * HTTP 307 — required for a security gate, not just client-side navigation.
 */
export const instant = false

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession()
  if (!session) redirect("/login")
  const draftCount = await countDraftNotices()

  return (
    <AdminShell
      adminName={session.name}
      adminRole={session.roleLabel}
      role={session.role}
      draftCount={draftCount}
      logoutAction={adminLogout}
    >
      {children}
    </AdminShell>
  )
}
