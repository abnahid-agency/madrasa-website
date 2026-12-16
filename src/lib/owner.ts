import "server-only"

/**
 * Main Owner designation.
 *
 * The Main Owner is deliberately NOT derived from the editable `User.role`
 * column. It is bound to an explicit deployment configuration:
 *
 * - `MAIN_OWNER_USER_ID` (preferred), or
 * - `MAIN_OWNER_EMAIL` (case-insensitive fallback).
 *
 * In development/test only, an unconfigured environment falls back to the
 * seeded `role = "owner"` account so local dashboards keep working. Production
 * never falls back: without configuration no account receives owner-only
 * authority. This prevents an ordinary role edit from creating an owner.
 */

export type OwnerIdentity = {
  userId: string | null
  email: string | null
}

export function getOwnerIdentity(): OwnerIdentity {
  const userId = process.env.MAIN_OWNER_USER_ID?.trim() || null
  const email = process.env.MAIN_OWNER_EMAIL?.trim().toLowerCase() || null
  return { userId, email }
}

export function isOwnerConfigured(): boolean {
  const identity = getOwnerIdentity()
  return Boolean(identity.userId || identity.email)
}

type OwnerCandidate = {
  id: string
  email: string
  role?: string | null
}

export function isOwnerAccount(user: OwnerCandidate | null | undefined): boolean {
  if (!user) return false
  const identity = getOwnerIdentity()
  if (identity.userId) return user.id === identity.userId
  if (identity.email) return user.email.trim().toLowerCase() === identity.email
  return process.env.NODE_ENV !== "production" && user.role === "owner"
}

/**
 * The role used for authorization. A designated owner always acts as owner.
 * A stray `role = "owner"` account that is not the designated owner is
 * downgraded to `super_admin` so it can never perform owner-only operations.
 */
export function resolveEffectiveAdminRole(
  user: OwnerCandidate & { role?: string | null }
): string {
  if (isOwnerAccount(user)) return "owner"
  if (user.role === "owner") return "super_admin"
  return user.role ?? ""
}
