/**
 * Admin roles, permissions and route authorization.
 *
 * Pure TypeScript with no server-only imports, so the request proxy
 * (`src/proxy.ts`), server layouts and server actions all share the exact
 * same authorization table.
 *
 * Model:
 * - owner             → everything, plus owner-only user/role operations
 * - super_admin       → everything except Main Owner operations
 * - institution_manager → content, academic and administration
 * - content_editor    → notices, events, news/posts, gallery, downloads, donations
 * - results_manager   → students, teachers, examinations, results (Academic Manager)
 * - technical_support → dashboard overview and media library only
 *
 * Sidebar filtering uses the same table, but hiding a menu item is only UX —
 * every route is additionally enforced in the proxy and every server action
 * re-checks permissions server-side.
 */

export type AdminRoleId =
  | "owner"
  | "super_admin"
  | "institution_manager"
  | "content_editor"
  | "results_manager"
  | "technical_support"

/** Permission areas a role may operate in. */
export type AdminPermission =
  | "content"
  | "academic"
  | "administration"
  | "manage"
  | "technical"

/**
 * Roles that represent an administrative account (and therefore appear in
 * User Management). `teacher` and `user` are intentionally excluded.
 */
export const ADMIN_ROLE_IDS: AdminRoleId[] = [
  "owner",
  "super_admin",
  "institution_manager",
  "content_editor",
  "results_manager",
  "technical_support",
]

/** Roles assignable through the dashboard (owner is never assignable). */
export const ASSIGNABLE_ADMIN_ROLE_IDS: AdminRoleId[] = [
  "super_admin",
  "institution_manager",
  "content_editor",
  "results_manager",
  "technical_support",
]

export type AdminRoleMeta = {
  id: AdminRoleId
  label: string
  /** Where the role lands after login / when blocked from a route. */
  homePath: string
  permissions: AdminPermission[]
}

export const ADMIN_ROLES: Record<AdminRoleId, AdminRoleMeta> = {
  owner: {
    id: "owner",
    label: "মালিক",
    homePath: "/admin",
    permissions: ["content", "academic", "administration", "manage"],
  },
  super_admin: {
    id: "super_admin",
    label: "সুপার অ্যাডমিন",
    homePath: "/admin",
    permissions: ["content", "academic", "administration", "manage"],
  },
  institution_manager: {
    id: "institution_manager",
    label: "প্রতিষ্ঠান ম্যানেজার",
    homePath: "/admin",
    permissions: ["content", "academic", "administration"],
  },
  content_editor: {
    id: "content_editor",
    label: "কনটেন্ট এডিটর",
    homePath: "/admin",
    permissions: ["content"],
  },
  results_manager: {
    id: "results_manager",
    label: "একাডেমিক ম্যানেজার",
    homePath: "/admin",
    permissions: ["academic"],
  },
  technical_support: {
    id: "technical_support",
    label: "টেকনিক্যাল সাপোর্ট",
    homePath: "/admin",
    permissions: ["technical"],
  },
}

/**
 * The subset of Better Auth user fields this project uses for authorization.
 *
 * Typed structurally and with optional members so it accepts both the
 * `auth.api.getSession()` user and the username-plugin sign-in user. In
 * better-auth 1.7.x the username plugin's endpoint signature does not surface
 * the app's `additionalFields`, even though they are present at runtime.
 */
export type AuthUserClaims = {
  id: string
  email?: string | null
  role?: string | null
  banned?: boolean | null
  banExpires?: Date | string | null
  mustChangePassword?: boolean | null
}

export function isUserBanned(user: AuthUserClaims | null | undefined): boolean {
  if (!user || user.banned !== true) return false
  if (!user.banExpires) return true
  const expiresAt = user.banExpires instanceof Date
    ? user.banExpires
    : new Date(String(user.banExpires))
  if (Number.isNaN(expiresAt.getTime())) return true
  return expiresAt.getTime() > Date.now()
}

/** The user's role as a plain string ("" when absent or malformed). */
export function getUserRole(user: AuthUserClaims | null | undefined): string {
  return typeof user?.role === "string" ? user.role : ""
}

/** The user's admin role, or null when the account is not an admin. */
export function getAdminRoleId(
  user: AuthUserClaims | null | undefined
): AdminRoleId | null {
  const role = getUserRole(user)
  return isAdminRoleId(role) ? role : null
}

export function isAdminRoleId(value: string): value is AdminRoleId {
  return (
    value === "owner" ||
    value === "super_admin" ||
    value === "institution_manager" ||
    value === "content_editor" ||
    value === "results_manager" ||
    value === "technical_support"
  )
}

/** Is this a role that can be granted an administrative account? */
export function isAssignableAdminRole(value: string): value is AdminRoleId {
  return ASSIGNABLE_ADMIN_ROLE_IDS.includes(value as AdminRoleId)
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
    "/admin/homepage",
  ],
  academic: [
    "/admin", // dashboard overview (read-only for every role)
    "/admin/students",
    "/admin/teachers",
    "/admin/exams",
    "/admin/results",
    "/admin/media",
    "/admin/homepage",
  ],
  administration: ["/admin/administration"],
  manage: ["/admin", "/admin/users", "/admin/settings", "/admin/media"],
  technical: ["/admin", "/admin/media"],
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
  // Every authenticated administrator may manage their own profile and account.
  if (pathname === "/admin/profile" || pathname === "/admin/account") return true
  return rolePermissions(role).some((permission) =>
    PERMISSION_ROUTES[permission].some((route) => matchesRoute(pathname, route))
  )
}
