import { beforeEach, describe, expect, it, vi } from "vitest"

const authApi = vi.hoisted(() => ({
  requestPasswordResetEmailOTP: vi.fn(),
  resetPasswordEmailOTP: vi.fn(),
}))

const redirectMock = vi.hoisted(() =>
  vi.fn((url: string): never => {
    throw new Error(`REDIRECT:${url}`)
  })
)

vi.mock("@/lib/auth", () => ({ auth: { api: authApi } }))
vi.mock("next/navigation", () => ({ redirect: redirectMock }))
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.12" }),
}))

import {
  forgotPassword,
  resetPasswordWithOtp,
} from "@/app/login/forgot-password/actions"

const PASSWORD = "correct-horse-battery"

async function run(action: (form: FormData) => Promise<void>, fields: Record<string, string>) {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) form.set(key, value)
  try {
    await action(form)
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) {
      return error.message.slice("REDIRECT:".length)
    }
    throw error
  }
  throw new Error("action finished without redirecting")
}

let counter = 0
function email(): string {
  counter += 1
  return `reset${counter}@example.com`
}

beforeEach(() => {
  authApi.requestPasswordResetEmailOTP.mockReset()
  authApi.resetPasswordEmailOTP.mockReset()
  authApi.requestPasswordResetEmailOTP.mockResolvedValue(undefined)
  authApi.resetPasswordEmailOTP.mockResolvedValue({ status: true })
})

describe("forgotPassword", () => {
  it("requests an OTP for a valid email and always reports sent", async () => {
    const address = email()

    const target = await run(forgotPassword, { email: address.toUpperCase() })

    expect(target).toBe("/login/forgot-password?status=sent")
    expect(authApi.requestPasswordResetEmailOTP).toHaveBeenCalledWith({
      body: { email: address },
      headers: expect.any(Headers),
    })
  })

  it("does not call Better Auth for an invalid email", async () => {
    const target = await run(forgotPassword, { email: "not-an-email" })

    expect(target).toBe("/login/forgot-password?status=sent")
    expect(authApi.requestPasswordResetEmailOTP).not.toHaveBeenCalled()
  })

  it("does not reveal a provider failure", async () => {
    authApi.requestPasswordResetEmailOTP.mockRejectedValue(new Error("provider down"))

    const target = await run(forgotPassword, { email: email() })

    expect(target).toBe("/login/forgot-password?status=sent")
  })
})

describe("resetPasswordWithOtp", () => {
  it("resets the password and redirects to sign-in on success", async () => {
    const address = email()

    const target = await run(resetPasswordWithOtp, {
      email: address,
      otp: "123456",
      password: PASSWORD,
    })

    expect(target).toBe("/login?error=reset")
    expect(authApi.resetPasswordEmailOTP).toHaveBeenCalledWith({
      body: { email: address, otp: "123456", password: PASSWORD },
      headers: expect.any(Headers),
    })
  })

  it("rejects an invalid OTP without calling Better Auth", async () => {
    const target = await run(resetPasswordWithOtp, {
      email: email(),
      otp: "12ab",
      password: PASSWORD,
    })

    expect(target).toBe("/login/forgot-password?status=invalid")
    expect(authApi.resetPasswordEmailOTP).not.toHaveBeenCalled()
  })

  it("rejects a password that is too short", async () => {
    const target = await run(resetPasswordWithOtp, {
      email: email(),
      otp: "123456",
      password: "short",
    })

    expect(target).toBe("/login/forgot-password?status=invalid")
    expect(authApi.resetPasswordEmailOTP).not.toHaveBeenCalled()
  })

  it("rejects an OTP that Better Auth does not accept", async () => {
    authApi.resetPasswordEmailOTP.mockRejectedValue(new Error("invalid otp"))

    const target = await run(resetPasswordWithOtp, {
      email: email(),
      otp: "000000",
      password: PASSWORD,
    })

    expect(target).toBe("/login/forgot-password?status=invalid")
  })
})
