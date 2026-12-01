"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { canAccessAdminRoute, type AdminRoleId } from "@/lib/admin-roles"

const ADMIN_ROLES: AdminRoleId[] = [
  "owner",
  "super_admin",
  "content_editor",
  "results_manager",
]

export async function adminLogin(formData: FormData): Promise<void> {
  const identifier = String(formData.get("identifier") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  const requested = String(formData.get("next") ?? "/admin")

  if (!identifier || password.length < 12) {
    redirect("/login?error=invalid&next=" + encodeURIComponent(requested))
  }

  const result = identifier.includes("@")
    ? await auth.api.signInEmail({ body: { email: identifier, password } })
    : await auth.api.signInUsername({ body: { username: identifier, password } })

  const user = result?.user as
    | (typeof result.user & { role?: string | null })
    | undefined
  if (!user || !ADMIN_ROLES.includes(String(user.role) as AdminRoleId)) {
    await auth.api.signOut({ headers: await headers() }).catch(() => undefined)
    redirect("/login?error=unauthorized&next=" + encodeURIComponent(requested))
  }

  const role = String(user.role) as AdminRoleId
  const target = requested.startsWith("/admin") ? requested : "/admin"
  redirect(canAccessAdminRoute(role, target) ? target : "/admin")
}

export async function adminLogout(): Promise<void> {
  await auth.api.signOut({ headers: await headers() })
  redirect("/login")
}
