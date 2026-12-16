import { beforeEach, describe, expect, it, vi } from "vitest"

const authApi = vi.hoisted(() => ({
  changePassword: vi.fn(),
  requestPasswordResetEmailOTP: vi.fn(),
  resetPasswordEmailOTP: vi.fn(),
  getSession: vi.fn(),
  listSessions: vi.fn(),
  revokeSession: vi.fn(),
}))
const internal = vi.hoisted(() => ({ deleteSessions: vi.fn() }))
const db = vi.hoisted(() => ({ user: { update: vi.fn() } }))

const redirectMock = vi.hoisted(() =>
  vi.fn((url: string): never => {
    throw new Error(`REDIRECT:${url}`)
  })
)

vi.mock("@/lib/auth", () => ({
  auth: {
    api: authApi,
    $context: Promise.resolve({ internalAdapter: internal }),
  },
}))
vi.mock("@/lib/prisma", () => ({ prisma: db }))
vi.mock("next/headers", () => ({ headers: async () => new Headers() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: redirectMock }))
vi.mock("@/lib/admin-auth", () => ({
  getAdminSession: vi.fn(async () => ({
    role: "super_admin",
    roleLabel: "সুপার অ্যাডমিন",
    homePath: "/admin",
    userId: "user-1",
    name: "Admin",
    email: "admin@example.com",
    username: "admin",
    mobile: null,
    isOwner: false,
    mustChangePassword: false,
  })),
}))

import {
  changeOwnPasswordAction,
  resetOwnPasswordWithOtpAction,
  revokeOwnSessionAction,
} from "@/app/admin/account/actions"

const state = { error: null, success: null }
const PASSWORD = "a-very-strong-password"

function formData(values: Record<string, string>): FormData {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

async function redirectTarget(run: () => Promise<unknown>): Promise<string> {
  try {
    await run()
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) {
      return error.message.slice("REDIRECT:".length)
    }
    throw error
  }
  throw new Error("action finished without redirecting")
}

beforeEach(() => {
  authApi.getSession.mockResolvedValue({
    session: { token: "current-token" },
    user: { id: "user-1" },
  })
  db.user.update.mockResolvedValue({})
})

describe("changeOwnPasswordAction", () => {
  it("rejects short, mismatched and unchanged passwords before calling Better Auth", async () => {
    expect(
      (await changeOwnPasswordAction(state, formData({ currentPassword: "old-password-123", newPassword: "short", confirmPassword: "short" }))).error
    ).toBeTruthy()
    expect(
      (await changeOwnPasswordAction(state, formData({ currentPassword: "old-password-123", newPassword: PASSWORD, confirmPassword: "different-password" }))).error
    ).toBeTruthy()
    expect(
      (await changeOwnPasswordAction(state, formData({ currentPassword: PASSWORD, newPassword: PASSWORD, confirmPassword: PASSWORD }))).error
    ).toBeTruthy()
    expect(authApi.changePassword).not.toHaveBeenCalled()
  })

  it("changes the password, revokes other sessions and clears the first-login flag", async () => {
    authApi.changePassword.mockResolvedValue({})

    const result = await changeOwnPasswordAction(
      state,
      formData({ currentPassword: "old-password-123", newPassword: PASSWORD, confirmPassword: PASSWORD })
    )

    expect(result.error).toBeNull()
    expect(authApi.changePassword).toHaveBeenCalledWith({
      body: { currentPassword: "old-password-123", newPassword: PASSWORD, revokeOtherSessions: true },
      headers: expect.any(Headers),
    })
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { mustChangePassword: false },
    })
  })
})

describe("resetOwnPasswordWithOtpAction", () => {
  it("rejects a malformed OTP without calling Better Auth", async () => {
    const result = await resetOwnPasswordWithOtpAction(
      state,
      formData({ otp: "12ab", password: PASSWORD, confirmPassword: PASSWORD })
    )

    expect(result.error).toBeTruthy()
    expect(authApi.resetPasswordEmailOTP).not.toHaveBeenCalled()
  })

  it("resets via the existing Better Auth OTP flow and signs out", async () => {
    authApi.resetPasswordEmailOTP.mockResolvedValue({ status: true })

    const target = await redirectTarget(() =>
      resetOwnPasswordWithOtpAction(
        state,
        formData({ otp: "123456", password: PASSWORD, confirmPassword: PASSWORD })
      )
    )

    expect(authApi.resetPasswordEmailOTP).toHaveBeenCalledWith({
      body: { email: "admin@example.com", otp: "123456", password: PASSWORD },
      headers: expect.any(Headers),
    })
    expect(target).toBe("/login?error=reset")
  })

  it("reports an invalid OTP without claiming success", async () => {
    authApi.resetPasswordEmailOTP.mockRejectedValue(new Error("invalid"))

    const result = await resetOwnPasswordWithOtpAction(
      state,
      formData({ otp: "000000", password: PASSWORD, confirmPassword: PASSWORD })
    )

    expect(result.error).toBeTruthy()
    expect(result.success).toBeNull()
  })
})

describe("session revocation", () => {
  it("refuses to revoke the current session from the list", async () => {
    const target = await redirectTarget(() =>
      revokeOwnSessionAction(formData({ token: "current-token" }))
    )

    expect(target).toBe("/admin/account?error=current-session")
    expect(authApi.revokeSession).not.toHaveBeenCalled()
  })

  it("revokes another session", async () => {
    authApi.revokeSession.mockResolvedValue({})

    const target = await redirectTarget(() => revokeOwnSessionAction(formData({ token: "other-token" })))

    expect(authApi.revokeSession).toHaveBeenCalledWith({
      body: { token: "other-token" },
      headers: expect.any(Headers),
    })
    expect(target).toBe("/admin/account?revoked=1")
  })
})
