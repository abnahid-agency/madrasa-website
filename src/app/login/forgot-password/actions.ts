"use server"

import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"

export async function forgotPassword(formData: FormData): Promise<void> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  if (email) {
    const result = await auth.api.requestPasswordResetEmailOTP({
      body: { email },
    }).catch(() => null)
    if (!result) redirect("/login/forgot-password?status=error")
  }
  redirect("/login/forgot-password?status=sent")
}

export async function resetPasswordWithOtp(formData: FormData): Promise<void> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const otp = String(formData.get("otp") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  if (!email || !/^[0-9]{6}$/.test(otp) || password.length < 12) {
    redirect("/login/forgot-password?status=invalid")
  }
  const result = await auth.api.resetPasswordEmailOTP({
    body: { email, otp, password },
  }).catch(() => null)
  if (!result) redirect("/login/forgot-password?status=invalid")
  redirect("/login?error=reset")
}
