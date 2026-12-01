"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"

export async function teacherLogin(formData: FormData): Promise<void> {
  const identifier = String(formData.get("identifier") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  const requested = String(formData.get("next") ?? "/teacher")
  const target = requested.startsWith("/teacher") ? requested : "/teacher"

  if (!identifier || password.length < 12) {
    redirect(`/teacher/login?error=1&next=${encodeURIComponent(target)}`)
  }

  const result = identifier.includes("@")
    ? await auth.api.signInEmail({ body: { email: identifier, password } })
    : await auth.api.signInUsername({ body: { username: identifier, password } })

  const user = result?.user as
    | (typeof result.user & { role?: string | null })
    | undefined
  if (!user || String(user.role) !== "teacher") {
    await auth.api.signOut({ headers: await headers() }).catch(() => undefined)
    redirect(`/teacher/login?error=1&next=${encodeURIComponent(target)}`)
  }

  redirect(target)
}

export async function teacherLogout(): Promise<void> {
  await auth.api.signOut({ headers: await headers() })
  redirect("/teacher/login")
}
