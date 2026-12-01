import "server-only"

import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import {
  ADMIN_ROLES,
  isAdminRoleId,
  roleHasPermission,
  type AdminPermission,
  type AdminRoleId,
} from "./admin-roles"

export const ADMIN_COOKIE = "ghdm-admin"
export const ROLE_COOKIE = "ghdm-role"

export type AdminSession = {
  role: AdminRoleId
  roleLabel: string
  secretEnv: string
  homePath: string
  userId: string
  name: string
  email: string
}

export function isValidLogin(): boolean {
  return false
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const result = await auth.api.getSession({ headers: await headers() })
  const user = result?.user
  if (!user) return null

  const rawRole = String(user.role ?? "")
  const role: AdminRoleId | null =
    rawRole === "owner"
      ? "owner"
      : rawRole === "super_admin"
        ? "super_admin"
        : isAdminRoleId(rawRole)
          ? rawRole
          : null
  if (!role || role === "owner" && rawRole !== "owner") return null
  if (!["owner", "super_admin", "content_editor", "results_manager"].includes(role)) return null

  const meta = ADMIN_ROLES[role]
  return {
    role,
    roleLabel: meta.label,
    secretEnv: meta.secretEnv,
    homePath: meta.homePath,
    userId: user.id,
    name: user.name,
    email: user.email,
  }
}

export async function requirePermission(permission: AdminPermission): Promise<AdminSession> {
  const session = await getAdminSession()
  if (!session) throw new Error("Unauthorized")
  if (!roleHasPermission(session.role, permission) && session.role !== "owner") {
    throw new Error("Forbidden")
  }
  return session
}
