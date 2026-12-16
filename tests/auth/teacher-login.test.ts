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
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.11" }),
}))

import { teacherLogin, teacherLogout } from "@/app/teacher/login/actions"

const PASSWORD = "correct-horse-battery"

let counter = 0
function identifier(prefix = "teacher"): string {
  counter += 1
  return `${prefix}${counter}@example.com`
}

async function submit(fields: Record<string, string>): Promise<string> {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) form.set(key, value)
  try {
    await teacherLogin(form)
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) {
      return error.message.slice("REDIRECT:".length)
    }
    throw error
  }
  throw new Error("teacherLogin finished without redirecting")
}

beforeEach(() => {
  authApi.signInEmail.mockReset()
  authApi.signInUsername.mockReset()
  authApi.signOut.mockReset()
  authApi.signOut.mockResolvedValue(undefined)
})

describe("teacherLogin", () => {
  it("signs in a teacher by username", async () => {
    const username = `teacher-${counter + 1}`
    authApi.signInUsername.mockResolvedValue({
      user: { id: "user-10", username, role: "teacher", banned: false },
    })

    const target = await submit({ identifier: username, password: PASSWORD, next: "/teacher" })

    expect(target).toBe("/teacher")
    expect(authApi.signInUsername).toHaveBeenCalledWith({
      body: { username, password: PASSWORD },
      headers: expect.any(Headers),
    })
  })

  it("signs in a teacher by email and keeps an allowed next path", async () => {
    const email = identifier("teacher-mail")
    authApi.signInEmail.mockResolvedValue({
      user: { id: "user-11", email, role: "teacher", banned: false },
    })

    const target = await submit({ identifier: email, password: PASSWORD, next: "/teacher/files" })

    expect(target).toBe("/teacher/files")
  })

  it("rejects invalid credentials", async () => {
    authApi.signInEmail.mockRejectedValue(new Error("Invalid email or password"))

    const target = await submit({ identifier: identifier(), password: PASSWORD })

    expect(target).toBe("/teacher/login?error=1&next=%2Fteacher")
    expect(authApi.signOut).not.toHaveBeenCalled()
  })

  it("does not grant a teacher session to an admin account", async () => {
    authApi.signInEmail.mockResolvedValue({
      user: { id: "user-12", role: "super_admin", banned: false },
    })

    const target = await submit({ identifier: identifier(), password: PASSWORD })

    expect(target).toBe("/teacher/login?error=1&next=%2Fteacher")
    expect(authApi.signOut).toHaveBeenCalledTimes(1)
  })

  it("rejects a banned teacher", async () => {
    authApi.signInEmail.mockResolvedValue({
      user: { id: "user-13", role: "teacher", banned: true },
    })

    const target = await submit({ identifier: identifier(), password: PASSWORD })

    expect(target).toBe("/teacher/login?error=1&next=%2Fteacher")
    expect(authApi.signOut).toHaveBeenCalledTimes(1)
  })

  it("rejects short passwords before calling Better Auth", async () => {
    const target = await submit({ identifier: identifier(), password: "short" })

    expect(target).toBe("/teacher/login?error=1&next=%2Fteacher")
    expect(authApi.signInEmail).not.toHaveBeenCalled()
    expect(authApi.signInUsername).not.toHaveBeenCalled()
  })

  it("discards an unsafe next path", async () => {
    authApi.signInEmail.mockResolvedValue({
      user: { id: "user-14", role: "teacher", banned: false },
    })

    const target = await submit({
      identifier: identifier(),
      password: PASSWORD,
      next: "//evil.example/teacher",
    })

    expect(target).toBe("/teacher")
  })
})

describe("teacherLogout", () => {
  it("destroys the session server-side and returns to /teacher/login", async () => {
    await expect(teacherLogout()).rejects.toThrow("REDIRECT:/teacher/login")
    expect(authApi.signOut).toHaveBeenCalledTimes(1)
  })
})
