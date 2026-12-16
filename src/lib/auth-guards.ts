import "server-only"

import { prisma } from "./prisma"
import { isUserBanned } from "./admin-roles"

/**
 * Central session-creation guard. Used by Better Auth's
 * `databaseHooks.session.create.before` so banned accounts cannot create a
 * session through ANY sign-in endpoint (email, username, or future providers),
 * not just through the dashboard login actions.
 */
export async function canCreateSessionForUser(userId: string): Promise<boolean> {
  if (!userId) return false
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, banned: true, banExpires: true },
  })
  if (!user) return false
  return !isUserBanned(user)
}
