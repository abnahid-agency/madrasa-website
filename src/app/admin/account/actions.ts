"use server"

import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { getAdminSession } from "@/lib/admin-auth"
import { prisma } from "@/lib/prisma"

export type PasswordState = {
  error: string | null
  success: string | null
}

export async function changeOwnPasswordAction(
  _previousState: PasswordState,
  formData: FormData
): Promise<PasswordState> {
  const session = await getAdminSession()
  if (!session) return { error: "Unauthorized", success: null }

  const currentPassword = String(formData.get("currentPassword") ?? "")
  const newPassword = String(formData.get("newPassword") ?? "")
  const confirmPassword = String(formData.get("confirmPassword") ?? "")

  if (newPassword.length < 12 || newPassword.length > 128) {
    return { error: "নতুন পাসওয়ার্ড ১২ থেকে ১২৮ অক্ষরের হতে হবে।", success: null }
  }
  if (newPassword !== confirmPassword) {
    return { error: "নতুন পাসওয়ার্ড দুইবার একইভাবে দিন।", success: null }
  }
  if (currentPassword === newPassword) {
    return { error: "নতুন পাসওয়ার্ড বর্তমান পাসওয়ার্ড থেকে আলাদা হতে হবে।", success: null }
  }

  try {
    await auth.api.changePassword({
      body: {
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    })
  } catch {
    return { error: "বর্তমান পাসওয়ার্ড সঠিক নয় অথবা পাসওয়ার্ড পরিবর্তন করা যায়নি।", success: null }
  }

  await prisma.user.update({
    where: { id: session.userId },
    data: { mustChangePassword: false },
  }).catch(() => undefined)

  revalidatePath("/admin")
  revalidatePath("/admin/account")
  return { error: null, success: "পাসওয়ার্ড পরিবর্তন হয়েছে এবং অন্য সব সেশন বাতিল হয়েছে।" }
}

export async function requestOwnPasswordResetAction(): Promise<void> {
  const session = await getAdminSession()
  if (!session) redirect("/login")

  await auth.api
    .requestPasswordResetEmailOTP({
      body: { email: session.email },
      headers: await headers(),
    })
    .catch(() => undefined)

  redirect("/admin/account?reset=sent")
}

export async function resetOwnPasswordWithOtpAction(
  _previousState: PasswordState,
  formData: FormData
): Promise<PasswordState> {
  const session = await getAdminSession()
  if (!session) return { error: "Unauthorized", success: null }

  const otp = String(formData.get("otp") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  const confirmPassword = String(formData.get("confirmPassword") ?? "")

  if (!/^\d{6}$/.test(otp)) {
    return { error: "ইমেইলে পাঠানো ৬ সংখ্যার কোডটি দিন।", success: null }
  }
  if (password.length < 12 || password.length > 128) {
    return { error: "নতুন পাসওয়ার্ড ১২ থেকে ১২৮ অক্ষরের হতে হবে।", success: null }
  }
  if (password !== confirmPassword) {
    return { error: "নতুন পাসওয়ার্ড দুইবার একইভাবে দিন।", success: null }
  }

  try {
    await auth.api.resetPasswordEmailOTP({
      body: { email: session.email, otp, password },
      headers: await headers(),
    })
  } catch {
    return {
      error: "কোডটি সঠিক নয় অথবা মেয়াদ শেষ হয়েছে। নতুন কোড চেয়ে আবার চেষ্টা করুন।",
      success: null,
    }
  }

  // `revokeSessionsOnPasswordReset` is enabled, so every session (including
  // this one) is invalid. Send the user to the login page with a clear notice.
  revalidatePath("/admin")
  revalidatePath("/admin/account")
  redirect("/login?error=reset")
}

export async function revokeOwnSessionAction(formData: FormData): Promise<void> {
  const session = await getAdminSession()
  if (!session) redirect("/login")
  const token = String(formData.get("token") ?? "").trim()
  if (!token) redirect("/admin/account")

  const result = await auth.api.getSession({ headers: await headers() })
  if (result?.session.token === token) {
    redirect("/admin/account?error=current-session")
  }

  await auth.api
    .revokeSession({ body: { token }, headers: await headers() })
    .catch(() => undefined)
  redirect("/admin/account?revoked=1")
}

export async function revokeOtherSessionsAction(): Promise<void> {
  const session = await getAdminSession()
  if (!session) redirect("/login")

  const [current, sessions] = await Promise.all([
    auth.api.getSession({ headers: await headers() }),
    auth.api.listSessions({ headers: await headers() }),
  ])
  const tokens = sessions
    .map((item) => item.token)
    .filter((token) => token !== current?.session.token)
  if (tokens.length) {
    const context = await auth.$context
    await context.internalAdapter.deleteSessions(tokens)
  }
  redirect("/admin/account?revoked=all")
}
