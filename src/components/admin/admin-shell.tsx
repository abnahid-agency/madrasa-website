"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { plusJakarta } from "@/fonts/Fonts"
import { AdminSidebar } from "./admin-sidebar"
import { AdminTopbar } from "./admin-topbar"
import { AdminLanguageProvider } from "./admin-language-provider"
import { AdminToastProvider } from "./admin-toast"
import type { AdminRoleId } from "@/lib/admin-roles"

/**
 * Shared admin chrome: fixed sidebar + fixed topbar + content column.
 *
 * Responsive behaviour (from the dashboard reference, improved):
 * - < lg: sidebar is an off-canvas drawer with a dimmed overlay; the page
 *   behind it does not scroll while the drawer is open.
 * - >= lg: sidebar is docked; the close button collapses it and the content
 *   column reflows to full width.
 *
 * The sidebar NEVER closes by itself. Navigating does not move it: it closes
 * only when the visitor presses the close button (in the sidebar header or in
 * the topbar). Navigation instead shows a busy state — the clicked item spins
 * and a thin progress bar runs under the topbar — so a click is acknowledged
 * without the layout shifting under the pointer.
 *
 * Every admin page renders inside this shell, so typography, colors and
 * spacing stay identical across the dashboard and management pages.
 */

/** Keep the busy state visible briefly even when the route resolves instantly. */
const MIN_BUSY_MS = 280
/** Safety valve: never leave the shell stuck in a busy state. */
const MAX_BUSY_MS = 15_000

export function AdminShell({
  adminName,
  adminRole,
  role,
  draftCount,
  logoutAction,
  children,
}: {
  adminName: string
  adminRole: string
  role: string
  draftCount: number
  logoutAction: () => Promise<void>
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(true)
  const [isDesktop, setIsDesktop] = useState(false)
  const [pendingHref, setPendingHref] = useState<string | null>(null)
  const pathname = usePathname()
  const navigationStartedAt = useRef(0)
  const navigationFrom = useRef("")

  // Start collapsed on narrow screens and follow the viewport as it resizes.
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)")
    const apply = () => {
      setIsDesktop(query.matches)
      setOpen(query.matches)
    }
    apply()
    query.addEventListener("change", apply)
    return () => query.removeEventListener("change", apply)
  }, [])

  // Lock background scroll only while the mobile drawer is open.
  useEffect(() => {
    if (isDesktop) return
    document.body.style.overflow = open ? "hidden" : ""
    return () => {
      document.body.style.overflow = ""
    }
  }, [open, isDesktop])

  const startNavigation = useCallback(
    (href: string) => {
      // Clicking the page you are already on navigates nowhere, so it must not
      // leave a spinner running.
      if (href === pathname) return
      navigationStartedAt.current = Date.now()
      navigationFrom.current = pathname
      setPendingHref(href)
    },
    [pathname]
  )

  // Clear the busy state once the destination is rendered, after a minimum
  // visible time so an instant prefetched route does not just flicker.
  useEffect(() => {
    if (!pendingHref || pathname === navigationFrom.current) return
    const elapsed = Date.now() - navigationStartedAt.current
    const timer = window.setTimeout(
      () => setPendingHref(null),
      Math.max(0, MIN_BUSY_MS - elapsed)
    )
    return () => window.clearTimeout(timer)
  }, [pathname, pendingHref])

  useEffect(() => {
    if (!pendingHref) return
    const timer = window.setTimeout(() => setPendingHref(null), MAX_BUSY_MS)
    return () => window.clearTimeout(timer)
  }, [pendingHref])

  const navigating = pendingHref !== null

  return (
    <AdminToastProvider>
    <AdminLanguageProvider>
      <div
        className={`admin-shell min-h-screen bg-admin-surface text-body-md text-admin-on-surface antialiased ${plusJakarta.variable}`}
      >
        <AdminSidebar
          role={role as AdminRoleId}
          draftCount={draftCount}
          open={open}
          onClose={() => setOpen(false)}
          pendingHref={pendingHref}
          onNavigate={startNavigation}
          logoutAction={logoutAction}
        />
        <AdminTopbar
          adminName={adminName}
          adminRole={adminRole}
          sidebarOpen={open}
          onToggleSidebar={() => setOpen((previous) => !previous)}
          onNavigate={startNavigation}
          logoutAction={logoutAction}
        />

        {/* Navigation busy bar: spans the content column, never the sidebar. */}
        <div
          aria-hidden
          className={`pointer-events-none fixed top-16 right-0 z-30 h-0.5 overflow-hidden bg-admin-secondary/20 transition-opacity duration-150 ${
            open ? "left-0 lg:left-72" : "left-0"
          } ${navigating ? "opacity-100" : "opacity-0"}`}
        >
          {navigating ? (
            <span className="admin-nav-progress block h-full w-1/3 bg-admin-primary" />
          ) : null}
        </div>
        <p role="status" aria-live="polite" className="sr-only">
          {navigating ? "পৃষ্ঠা লোড হচ্ছে…" : ""}
        </p>

        <main
          aria-busy={navigating}
          className={`min-h-screen pt-16 transition-[padding] duration-200 ${open ? "lg:pl-72" : ""}`}
        >
          {/* Fluid full-width content column — the admin dashboard spans the
              whole viewport (minus the docked sidebar), like the reference. */}
          <div className="relative px-4 py-6 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
    </AdminLanguageProvider>
    </AdminToastProvider>
  )
}
