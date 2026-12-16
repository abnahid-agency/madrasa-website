"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { getUserRole, isUserBanned, type AuthUserClaims } from "@/lib/admin-roles"
import { sanitizeTeacherRedirect } from "@/lib/auth-redirects"
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit"

export async function teacherLogin(formData: FormData): Promise<void> {
  const requestHeaders = await headers()
  const ip = getClientIp(requestHeaders)
  const identifier = String(formData.get("identifier") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  const target = sanitizeTeacherRedirect(String(formData.get("next") ?? "/teacher"))

  const rate = await checkDistributedRateLimit(`teacher-login:${ip}:${identifier.toLowerCase()}`, {
    limit: 10,
    windowMs: 5 * 60 * 1000,
  })
  if (!rate.allowed) {
    redirect(`/teacher/login?error=ratelimit&next=${encodeURIComponent(target)}`)
  }

  if (!identifier || password.length < 12 || password.length > 128) {
    redirect(`/teacher/login?error=1&next=${encodeURIComponent(target)}`)
  }

  // See adminLogin: the username plugin's return type omits `additionalFields`,
  // so normalise both sign-in paths to the shared structural claim type.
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
    redirect(`/teacher/login?error=1&next=${encodeURIComponent(target)}`)
  }

  if (!signedInUser || isUserBanned(signedInUser) || getUserRole(signedInUser) !== "teacher") {
    await auth.api.signOut({ headers: requestHeaders }).catch(() => undefined)
    redirect(`/teacher/login?error=1&next=${encodeURIComponent(target)}`)
  }

  redirect(target)
}

export async function teacherLogout(): Promise<void> {
  await auth.api.signOut({ headers: await headers() })
  redirect("/teacher/login")
}
