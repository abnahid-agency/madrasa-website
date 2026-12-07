/**
 * Admin roles, permissions and route authorization.
 *
 * Pure TypeScript with no server-only imports, so the request proxy
 * (`src/proxy.ts`), server layouts and server actions all share the exact
 * same authorization table.
 *
 * Model:
 * - super_admin      → everything
 * - content_editor   → notices, events, news/posts, gallery, downloads, donations
 * - results_manager  → students, teachers, examinations, results
 *
 * Sidebar filtering uses the same table, but hiding a menu item is only UX —
 * every route is additionally enforced in the proxy and every server action
 * re-checks permissions server-side.
 */

export type AdminRoleId =
  | "owner"
  | "super_admin"
  | "content_editor"
  | "results_manager"

/** Permission areas a role may operate in. */
export type AdminPermission = "content" | "academic" | "administration" | "manage"

export type AdminRoleMeta = {
  id: AdminRoleId
  label: string
  /** Environment variable holding this role's shared secret. */
  secretEnv: string
  /** Where the role lands after login / when blocked from a route. */
  homePath: string
  permissions: AdminPermission[]
}

export const ADMIN_ROLES: Record<AdminRoleId, AdminRoleMeta> = {
  owner: {
    id: "owner",
    label: "মালিক",
    secretEnv: "ADMIN_OWNER_SECRET",
    homePath: "/admin",
    permissions: ["content", "academic", "administration", "manage"],
  },
  super_admin: {
    id: "super_admin",
    label: "সুপার অ্যাডমিন",
    secretEnv: "ADMIN_SECRET",
    homePath: "/admin",
    permissions: ["content", "academic", "administration", "manage"],
  },
  content_editor: {
    id: "content_editor",
    label: "কনটেন্ট এডিটর",
    secretEnv: "ADMIN_EDITOR_SECRET",
    homePath: "/admin",
    permissions: ["content"],
  },
  results_manager: {
    id: "results_manager",
    label: "ফলাফল ম্যানেজার",
    secretEnv: "ADMIN_RESULTS_SECRET",
    homePath: "/admin",
    permissions: ["academic"],
  },
}

export function isAdminRoleId(value: string): value is AdminRoleId {
  return (
    value === "owner" ||
    value === "super_admin" ||
    value === "content_editor" ||
    value === "results_manager"
  )
}

/** Route prefixes each permission area may access under /admin. */
const PERMISSION_ROUTES: Record<AdminPermission, string[]> = {
  content: [
    "/admin", // dashboard overview (read-only for every role)
    "/admin/notices",
    "/admin/events",
    "/admin/posts",
    "/admin/donation",
    "/admin/downloads",
    "/admin/media",
  ],
  academic: [
    "/admin", // dashboard overview (read-only for every role)
    "/admin/students",
    "/admin/teachers",
    "/admin/exams",
    "/admin/results",
    "/admin/media",
  ],
  administration: ["/admin/administration"],
  manage: ["/admin", "/admin/users", "/admin/settings", "/admin/media"],
}

/** Permission areas that only the super admin may operate in. */
export function rolePermissions(role: AdminRoleId): AdminPermission[] {
  return ADMIN_ROLES[role].permissions
}

export function roleHasPermission(role: AdminRoleId, permission: AdminPermission): boolean {
  return rolePermissions(role).includes(permission)
}

/** Exact-or-prefix match; "/admin" (the dashboard) matches only exactly. */
function matchesRoute(pathname: string, route: string): boolean {
  if (route === "/admin") return pathname === "/admin"
  return pathname === route || pathname.startsWith(`${route}/`)
}

/** Can this role open this admin path? Exact-match then prefix match. */
export function canAccessAdminRoute(role: AdminRoleId, pathname: string): boolean {
  return rolePermissions(role).some((permission) =>
    PERMISSION_ROUTES[permission].some((route) => matchesRoute(pathname, route))
  )
}
