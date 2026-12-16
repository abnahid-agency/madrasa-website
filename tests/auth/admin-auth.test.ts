import { beforeEach, describe, expect, it, vi } from "vitest"

const authApi = vi.hoisted(() => ({ getSession: vi.fn() }))

vi.mock("@/lib/auth", () => ({ auth: { api: authApi } }))
vi.mock("next/headers", () => ({ headers: async () => new Headers() }))

import { getAdminSession, requirePermission } from "@/lib/admin-auth"

function session(
  role: string,
  extra: { banned?: boolean; banExpires?: Date | string | null } = {},
  id = "user-20"
) {
  return {
    session: { id: "session-1", userId: id, expiresAt: new Date(Date.now() + 60_000) },
    user: { id, name: "Test Admin", email: `${id}@example.com`, role, ...extra },
  }
}

beforeEach(() => {
  authApi.getSession.mockReset()
})

describe("getAdminSession (session validation)", () => {
  it("returns null without a session", async () => {
    authApi.getSession.mockResolvedValue(null)
    await expect(getAdminSession()).resolves.toBeNull()
  })

  it("returns the role metadata for a valid admin session", async () => {
    authApi.getSession.mockResolvedValue(session("super_admin"))

    await expect(getAdminSession()).resolves.toEqual({
      role: "super_admin",
      roleLabel: "সুপার অ্যাডমিন",
      homePath: "/admin",
      userId: "user-20",
      name: "Test Admin",
      email: "user-20@example.com",
      username: null,
      mobile: null,
      isOwner: false,
      mustChangePassword: false,
    })
  })

  it("rejects a banned session", async () => {
    authApi.getSession.mockResolvedValue(session("super_admin", { banned: true }))
    await expect(getAdminSession()).resolves.toBeNull()
  })

  it("rejects an account whose ban is still active", async () => {
    authApi.getSession.mockResolvedValue(
      session("owner", { banned: true, banExpires: new Date(Date.now() + 60_000) })
    )
    await expect(getAdminSession()).resolves.toBeNull()
  })

  it("accepts an account whose temporary ban has expired", async () => {
    authApi.getSession.mockResolvedValue(
      session("owner", { banned: true, banExpires: new Date(Date.now() - 60_000) })
    )
    await expect(getAdminSession()).resolves.toMatchObject({ role: "owner" })
  })

  it("rejects non-admin roles and unknown roles", async () => {
    authApi.getSession.mockResolvedValue(session("teacher"))
    await expect(getAdminSession()).resolves.toBeNull()

    authApi.getSession.mockResolvedValue(session("user"))
    await expect(getAdminSession()).resolves.toBeNull()

    authApi.getSession.mockResolvedValue(session("root"))
    await expect(getAdminSession()).resolves.toBeNull()
  })
})

describe("requirePermission (server-side authorization)", () => {
  it("throws Unauthorized when no admin session exists", async () => {
    authApi.getSession.mockResolvedValue(null)
    await expect(requirePermission("content")).rejects.toThrow("Unauthorized")
  })

  it("throws Unauthorized for a banned admin", async () => {
    authApi.getSession.mockResolvedValue(session("super_admin", { banned: true }))
    await expect(requirePermission("content")).rejects.toThrow("Unauthorized")
  })

  it("allows a content editor only within the content area", async () => {
    authApi.getSession.mockResolvedValue(session("content_editor"))

    await expect(requirePermission("content")).resolves.toMatchObject({
      role: "content_editor",
    })
    await expect(requirePermission("academic")).rejects.toThrow("Forbidden")
    await expect(requirePermission("administration")).rejects.toThrow("Forbidden")
  })

  it("allows a results manager only within the academic area", async () => {
    authApi.getSession.mockResolvedValue(session("results_manager"))

    await expect(requirePermission("academic")).resolves.toMatchObject({
      role: "results_manager",
    })
    await expect(requirePermission("content")).rejects.toThrow("Forbidden")
  })

  it("keeps administration exclusive to owner and super admin", async () => {
    authApi.getSession.mockResolvedValue(session("content_editor"))
    await expect(requirePermission("administration")).rejects.toThrow("Forbidden")

    authApi.getSession.mockResolvedValue(session("owner"))
    await expect(requirePermission("administration")).resolves.toMatchObject({
      role: "owner",
    })

    authApi.getSession.mockResolvedValue(session("super_admin"))
    await expect(requirePermission("manage")).resolves.toMatchObject({
      role: "super_admin",
    })
  })
})
