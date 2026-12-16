"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit"

export async function forgotPassword(formData: FormData): Promise<void> {
  const requestHeaders = await headers()
  const ip = getClientIp(requestHeaders)
  const email = String(formData.get("email") ?? "").trim().toLowerCase()

  const rate = await checkDistributedRateLimit(`forgot-pw:${ip}`, {
    limit: 5,
    windowMs: 10 * 60 * 1000,
  })
  if (!rate.allowed) {
    redirect("/login/forgot-password?status=sent")
  }

  if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    await auth.api.requestPasswordResetEmailOTP({
      body: { email },
      headers: requestHeaders,
    }).catch(() => null)
  }
  redirect("/login/forgot-password?status=sent")
}

export async function resetPasswordWithOtp(formData: FormData): Promise<void> {
  const requestHeaders = await headers()
  const ip = getClientIp(requestHeaders)
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const otp = String(formData.get("otp") ?? "").trim()
  const password = String(formData.get("password") ?? "")

  const rate = await checkDistributedRateLimit(`reset-pw:${ip}:${email}`, {
    limit: 10,
    windowMs: 10 * 60 * 1000,
  })
  if (!rate.allowed) {
    redirect("/login/forgot-password?status=invalid")
  }

  if (!email || !/^[0-9]{6}$/.test(otp) || password.length < 12 || password.length > 128) {
    redirect("/login/forgot-password?status=invalid")
  }
  const result = await auth.api.resetPasswordEmailOTP({
    body: { email, otp, password },
    headers: requestHeaders,
  }).catch(() => null)
  if (!result) redirect("/login/forgot-password?status=invalid")
  redirect("/login?error=reset")
}
