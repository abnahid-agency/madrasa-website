import { beforeEach, describe, expect, it, vi } from "vitest"

const authApi = vi.hoisted(() => ({
  signInEmail: vi.fn(),
  signInUsername: vi.fn(),
  signOut: vi.fn(),
}))

const redirectMock = vi.hoisted(() =>
  vi.fn((url: string): never => {
    throw new Error(`REDIRECT:${url}`)
  })
)

vi.mock("@/lib/auth", () => ({ auth: { api: authApi } }))
vi.mock("next/navigation", () => ({ redirect: redirectMock }))
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.10" }),
}))

import { adminLogin, adminLogout } from "@/app/login/actions"

const PASSWORD = "correct-horse-battery"

let counter = 0
function identifier(prefix = "admin"): string {
  counter += 1
  return `${prefix}${counter}@example.com`
}

async function submit(fields: Record<string, string>): Promise<string> {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) form.set(key, value)
  try {
    await adminLogin(form)
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) {
      return error.message.slice("REDIRECT:".length)
    }
    throw error
  }
  throw new Error("adminLogin finished without redirecting")
}

beforeEach(() => {
  authApi.signInEmail.mockReset()
  authApi.signInUsername.mockReset()
  authApi.signOut.mockReset()
  authApi.signOut.mockResolvedValue(undefined)
})

describe("adminLogin", () => {
  it("signs in a valid super admin with email and password", async () => {
    const email = identifier()
    authApi.signInEmail.mockResolvedValue({
      user: { id: "user-1", email, role: "super_admin", banned: false },
    })

    const target = await submit({ identifier: email, password: PASSWORD, next: "/admin" })

    expect(target).toBe("/admin")
    expect(authApi.signInEmail).toHaveBeenCalledWith({
      body: { email, password: PASSWORD },
      headers: expect.any(Headers),
    })
    expect(authApi.signOut).not.toHaveBeenCalled()
  })

  it("signs in a content editor by username and honours an allowed next path", async () => {
    const username = `editor-${counter + 1}`
    authApi.signInUsername.mockResolvedValue({
      user: { id: "user-2", username, role: "content_editor", banned: false },
    })

    const target = await submit({
      identifier: username,
      password: PASSWORD,
      next: "/admin/posts/new",
    })

    expect(target).toBe("/admin/posts/new")
    expect(authApi.signInUsername).toHaveBeenCalledWith({
      body: { username, password: PASSWORD },
      headers: expect.any(Headers),
    })
    expect(authApi.signInEmail).not.toHaveBeenCalled()
  })

  it("sends a role to its home path when the requested route is forbidden", async () => {
    authApi.signInEmail.mockResolvedValue({
      user: { id: "user-3", role: "content_editor", banned: false },
    })

    const target = await submit({
      identifier: identifier(),
      password: PASSWORD,
      next: "/admin/teachers",
    })

    expect(target).toBe("/admin")
  })

  it("rejects invalid credentials without signing out", async () => {
    authApi.signInEmail.mockRejectedValue(new Error("Invalid email or password"))

    const target = await submit({ identifier: identifier(), password: PASSWORD, next: "/admin" })

    expect(target).toBe("/login?error=invalid&next=%2Fadmin")
    expect(authApi.signOut).not.toHaveBeenCalled()
  })

  it("signs out and rejects a non-admin account", async () => {
    authApi.signInEmail.mockResolvedValue({
      user: { id: "user-4", role: "teacher", banned: false },
    })

    const target = await submit({ identifier: identifier(), password: PASSWORD })

    expect(target).toBe("/login?error=norole&next=%2Fadmin")
    expect(authApi.signOut).toHaveBeenCalledTimes(1)
  })

  it("signs out and rejects a banned admin", async () => {
    authApi.signInEmail.mockResolvedValue({
      user: { id: "user-5", role: "super_admin", banned: true },
    })

    const target = await submit({ identifier: identifier(), password: PASSWORD })

    expect(target).toBe("/login?error=banned&next=%2Fadmin")
    expect(authApi.signOut).toHaveBeenCalledTimes(1)
  })

  it("allows an admin whose temporary ban has expired", async () => {
    authApi.signInEmail.mockResolvedValue({
      user: {
        id: "user-6",
        role: "super_admin",
        banned: true,
        banExpires: new Date(Date.now() - 60_000).toISOString(),
      },
    })

    const target = await submit({ identifier: identifier(), password: PASSWORD })

    expect(target).toBe("/admin")
    expect(authApi.signOut).not.toHaveBeenCalled()
  })

  it("rejects short passwords before calling Better Auth", async () => {
    const target = await submit({ identifier: identifier(), password: "short" })

    expect(target).toBe("/login?error=invalid&next=%2Fadmin")
    expect(authApi.signInEmail).not.toHaveBeenCalled()
    expect(authApi.signInUsername).not.toHaveBeenCalled()
  })

  it("discards an unsafe next path", async () => {
    authApi.signInEmail.mockResolvedValue({
      user: { id: "user-7", role: "owner", banned: false },
    })

    const target = await submit({
      identifier: identifier(),
      password: PASSWORD,
      next: "https://evil.example/admin",
    })

    expect(target).toBe("/admin")
  })
})

describe("adminLogout", () => {
  it("destroys the session server-side and returns to /login", async () => {
    await expect(adminLogout()).rejects.toThrow("REDIRECT:/login")
    expect(authApi.signOut).toHaveBeenCalledTimes(1)
  })
})
