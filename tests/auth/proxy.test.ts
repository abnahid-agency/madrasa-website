import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const authApi = vi.hoisted(() => ({ getSession: vi.fn() }))

vi.mock("@/lib/auth", () => ({ auth: { api: authApi } }))
vi.mock("next/headers", () => ({ headers: async () => new Headers() }))

import { proxy } from "@/proxy"

function request(path: string): NextRequest {
  return new NextRequest(new URL(path, "http://localhost:3000"))
}

function session(
  role: string,
  extra: {
    banned?: boolean
    banExpires?: Date | string | null
    mustChangePassword?: boolean
  } = {}
) {
  return {
    session: { id: "session-1", userId: "user-30", expiresAt: new Date(Date.now() + 60_000) },
    user: { id: "user-30", name: "Test User", email: "user-30@example.com", role, ...extra },
  }
}

function location(response: Response): string | null {
  const value = response.headers.get("location")
  return value ? new URL(value).pathname + new URL(value).search : null
}

function passes(response: Response): boolean {
  return response.headers.get("x-middleware-next") === "1"
}

async function run(path: string): Promise<Response> {
  return proxy(request(path))
}

beforeEach(() => {
  authApi.getSession.mockReset()
  authApi.getSession.mockResolvedValue(null)
})

describe("protected admin routes", () => {
  it("sends unauthenticated visitors to /login with the intended path", async () => {
    const response = await run("/admin/notices")

    expect(response.status).toBe(307)
    expect(location(response)).toBe("/login?next=%2Fadmin%2Fnotices")
  })

  it("keeps a banned admin out even though the session cookie is valid", async () => {
    authApi.getSession.mockResolvedValue(session("super_admin", { banned: true }))

    expect(location(await run("/admin"))).toBe("/login?next=%2Fadmin")
  })

  it("keeps a teacher account out of the admin dashboard", async () => {
    authApi.getSession.mockResolvedValue(session("teacher"))

    expect(location(await run("/admin"))).toBe("/login?next=%2Fadmin")
  })

  it("lets a valid admin through", async () => {
    authApi.getSession.mockResolvedValue(session("super_admin"))

    expect(passes(await run("/admin"))).toBe(true)
  })

  it("redirects a scoped role away from a forbidden route", async () => {
    authApi.getSession.mockResolvedValue(session("content_editor"))

    expect(location(await run("/admin/teachers"))).toBe("/admin")
  })

  it("lets a results manager open academic routes", async () => {
    authApi.getSession.mockResolvedValue(session("results_manager"))

    expect(passes(await run("/admin/teachers"))).toBe(true)
  })

  it("keeps administration routes owner/admin only", async () => {
    authApi.getSession.mockResolvedValue(session("content_editor"))
    expect(location(await run("/admin/administration"))).toBe("/admin")

    authApi.getSession.mockResolvedValue(session("owner"))
    expect(passes(await run("/admin/administration"))).toBe(true)
  })
})

describe("user management and settings routes", () => {
  it("reserves /admin/users and /admin/settings for management roles", async () => {
    authApi.getSession.mockResolvedValue(session("content_editor"))
    expect(location(await run("/admin/users"))).toBe("/admin")
    expect(location(await run("/admin/settings"))).toBe("/admin")

    authApi.getSession.mockResolvedValue(session("institution_manager"))
    expect(location(await run("/admin/users"))).toBe("/admin")
    expect(location(await run("/admin/settings"))).toBe("/admin")

    authApi.getSession.mockResolvedValue(session("super_admin"))
    expect(passes(await run("/admin/users"))).toBe(true)
    expect(passes(await run("/admin/settings"))).toBe(true)
  })

  it("lets every administrator open their own profile and account", async () => {
    for (const role of [
      "owner",
      "super_admin",
      "institution_manager",
      "content_editor",
      "results_manager",
      "technical_support",
    ]) {
      authApi.getSession.mockResolvedValue(session(role))
      expect(passes(await run("/admin/profile"))).toBe(true)
      expect(passes(await run("/admin/account"))).toBe(true)
    }
  })

  it("keeps technical support inside the dashboard and media library", async () => {
    authApi.getSession.mockResolvedValue(session("technical_support"))
    expect(passes(await run("/admin"))).toBe(true)
    expect(passes(await run("/admin/media"))).toBe(true)
    expect(location(await run("/admin/notices"))).toBe("/admin")
    expect(location(await run("/admin/teachers"))).toBe("/admin")
    expect(location(await run("/admin/users"))).toBe("/admin")
  })

  it("forces a first-login password change before other admin pages", async () => {
    authApi.getSession.mockResolvedValue(session("super_admin", { mustChangePassword: true }))

    expect(location(await run("/admin/notices"))).toBe("/admin/account?first=1")
    expect(passes(await run("/admin/account"))).toBe(true)
  })
})

describe("login route handling", () => {
  it("does not re-render the login page for a signed-in admin", async () => {
    authApi.getSession.mockResolvedValue(session("owner"))

    expect(location(await run("/login"))).toBe("/admin")
  })

  it("lets a signed-out visitor open /login", async () => {
    expect(passes(await run("/login"))).toBe(true)
  })
})

describe("protected teacher routes", () => {
  it("sends unauthenticated visitors to /teacher/login", async () => {
    expect(location(await run("/teacher"))).toBe("/teacher/login?next=%2Fteacher")
  })

  it("lets a teacher through", async () => {
    authApi.getSession.mockResolvedValue(session("teacher"))

    expect(passes(await run("/teacher"))).toBe(true)
  })

  it("does not let an admin enter the teacher portal", async () => {
    authApi.getSession.mockResolvedValue(session("super_admin"))

    expect(location(await run("/teacher"))).toBe("/teacher/login?next=%2Fteacher")
  })

  it("does not bounce a banned teacher between portal and login (no redirect loop)", async () => {
    authApi.getSession.mockResolvedValue(session("teacher", { banned: true }))

    expect(passes(await run("/teacher/login"))).toBe(true)
  })

  it("sends a signed-in teacher away from the login page", async () => {
    authApi.getSession.mockResolvedValue(session("teacher"))

    expect(location(await run("/teacher/login"))).toBe("/teacher")
  })
})
