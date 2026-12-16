import "server-only"

import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { isOwnerAccount, resolveEffectiveAdminRole } from "@/lib/owner"
import {
  ADMIN_ROLES,
  getAdminRoleId,
  isUserBanned,
  roleHasPermission,
  type AdminPermission,
  type AdminRoleId,
} from "./admin-roles"

export type AdminSession = {
  role: AdminRoleId
  roleLabel: string
  homePath: string
  userId: string
  name: string
  email: string
  username: string | null
  mobile: string | null
  isOwner: boolean
  mustChangePassword: boolean
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const result = await auth.api.getSession({ headers: await headers() })
  const user = result?.user
  if (!user || isUserBanned(user)) return null

  // Main Owner authority comes from the deployment designation, never from a
  // plain role string. A non-designated `role = "owner"` account is treated as
  // super admin and cannot perform owner-only operations.
  const role = getAdminRoleId({ ...user, role: resolveEffectiveAdminRole(user) })
  if (!role) return null

  const meta = ADMIN_ROLES[role]
  return {
    role,
    roleLabel: meta.label,
    homePath: meta.homePath,
    userId: user.id,
    name: user.name,
    email: user.email,
    username: typeof user.username === "string" ? user.username : null,
    mobile: typeof user.mobile === "string" ? user.mobile : null,
    isOwner: role === "owner" && isOwnerAccount(user),
    mustChangePassword: user.mustChangePassword === true,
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

export async function requireOwner(): Promise<AdminSession> {
  const session = await getAdminSession()
  if (!session) throw new Error("Unauthorized")
  if (!session.isOwner) throw new Error("Forbidden")
  return session
}
