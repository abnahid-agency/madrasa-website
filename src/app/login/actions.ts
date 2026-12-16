"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import {
  canAccessAdminRoute,
  getAdminRoleId,
  isUserBanned,
  type AuthUserClaims,
} from "@/lib/admin-roles"
import { sanitizeAdminRedirect } from "@/lib/auth-redirects"
import { resolveEffectiveAdminRole } from "@/lib/owner"
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit"

export async function adminLogin(formData: FormData): Promise<void> {
  const requestHeaders = await headers()
  const ip = getClientIp(requestHeaders)
  const identifier = String(formData.get("identifier") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  const target = sanitizeAdminRedirect(String(formData.get("next") ?? "/admin"))

  const rate = await checkDistributedRateLimit(`admin-login:${ip}:${identifier.toLowerCase()}`, {
    limit: 10,
    windowMs: 5 * 60 * 1000,
  })
  if (!rate.allowed) {
    redirect(`/login?error=ratelimit&next=${encodeURIComponent(target)}`)
  }

  if (!identifier || password.length < 12 || password.length > 128) {
    redirect(`/login?error=invalid&next=${encodeURIComponent(target)}`)
  }

  // `signInEmail` and `signInUsername` return compatible users at runtime, but
  // the username plugin's published type omits `additionalFields` in
  // better-auth 1.7.x. Normalise to the shared structural claim type here
  // instead of asserting the plugin's return type.
  let signedInUser: AuthUserClaims | null = null
  try {
    if (identifier.includes("@")) {
      const result = await auth.api.signInEmail({
        body: { email: identifier, password },
        headers: requestHeaders,
      })
      signedInUser = result.user
    } else {
      const result = await auth.api.signInUsername({
        body: { username: identifier, password },
        headers: requestHeaders,
      })
      signedInUser = result.user
    }
  } catch {
    redirect(`/login?error=invalid&next=${encodeURIComponent(target)}`)
  }

  const role = signedInUser
    ? getAdminRoleId({
        ...signedInUser,
        role: resolveEffectiveAdminRole({
          id: signedInUser.id,
          email: signedInUser.email ?? "",
          role: signedInUser.role,
        }),
      })
    : null

  if (!signedInUser || isUserBanned(signedInUser)) {
    await auth.api.signOut({ headers: requestHeaders }).catch(() => undefined)
    redirect(`/login?error=banned&next=${encodeURIComponent(target)}`)
  }
  if (!role) {
    // Credentials were valid; the account simply has no administrative role.
    // Sign the session out and show the dedicated message, not a misleading
    // "invalid credentials" error.
    await auth.api.signOut({ headers: requestHeaders }).catch(() => undefined)
    redirect(`/login?error=norole&next=${encodeURIComponent(target)}`)
  }

  redirect(
    canAccessAdminRoute(role, target) || target === "/admin/profile" || target === "/admin/account"
      ? target
      : "/admin"
  )
}

export async function adminLogout(): Promise<void> {
  await auth.api.signOut({ headers: await headers() })
  redirect("/login")
}
