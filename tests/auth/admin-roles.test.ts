import { describe, expect, it, vi } from "vitest"
import {
  ADMIN_ROLES,
  ASSIGNABLE_ADMIN_ROLE_IDS,
  canAccessAdminRoute,
  getAdminRoleId,
  getUserRole,
  isAdminRoleId,
  isUserBanned,
  roleHasPermission,
} from "@/lib/admin-roles"

describe("role helpers", () => {
  it("reads a configured role string", () => {
    expect(getUserRole({ id: "u1", role: "super_admin" })).toBe("super_admin")
    expect(getUserRole({ id: "u1", role: null })).toBe("")
    expect(getUserRole(null)).toBe("")
  })

  it("only recognises the approved admin roles", () => {
    expect(getAdminRoleId({ id: "u1", role: "owner" })).toBe("owner")
    expect(getAdminRoleId({ id: "u1", role: "super_admin" })).toBe("super_admin")
    expect(getAdminRoleId({ id: "u1", role: "institution_manager" })).toBe("institution_manager")
    expect(getAdminRoleId({ id: "u1", role: "content_editor" })).toBe("content_editor")
    expect(getAdminRoleId({ id: "u1", role: "results_manager" })).toBe("results_manager")
    expect(getAdminRoleId({ id: "u1", role: "technical_support" })).toBe("technical_support")
    expect(getAdminRoleId({ id: "u1", role: "teacher" })).toBeNull()
    expect(getAdminRoleId({ id: "u1", role: "user" })).toBeNull()
    expect(getAdminRoleId({ id: "u1" })).toBeNull()
    expect(isAdminRoleId("super_admin")).toBe(true)
    expect(isAdminRoleId("teacher")).toBe(false)
  })
})

describe("isUserBanned", () => {
  it("treats missing or false flags as active", () => {
    expect(isUserBanned(null)).toBe(false)
    expect(isUserBanned({ id: "u1" })).toBe(false)
    expect(isUserBanned({ id: "u1", banned: false })).toBe(false)
  })

  it("treats an indefinite ban as active rejection", () => {
    expect(isUserBanned({ id: "u1", banned: true })).toBe(true)
    expect(isUserBanned({ id: "u1", banned: true, banExpires: null })).toBe(true)
  })

  it("blocks while the ban window is open and allows after it expires", () => {
    const now = Date.now()
    vi.useFakeTimers()
    vi.setSystemTime(now)
    try {
      expect(
        isUserBanned({ id: "u1", banned: true, banExpires: new Date(now + 60_000) })
      ).toBe(true)
      expect(
        isUserBanned({ id: "u1", banned: true, banExpires: new Date(now - 60_000) })
      ).toBe(false)
      expect(
        isUserBanned({ id: "u1", banned: true, banExpires: new Date(now + 60_000).toISOString() })
      ).toBe(true)
      expect(isUserBanned({ id: "u1", banned: true, banExpires: "not-a-date" })).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe("route authorization", () => {
  it("lets every admin role reach the dashboard", () => {
    for (const role of Object.keys(ADMIN_ROLES) as Array<keyof typeof ADMIN_ROLES>) {
      expect(canAccessAdminRoute(role, "/admin")).toBe(true)
    }
  })

  it("keeps content editors out of academic management", () => {
    expect(canAccessAdminRoute("content_editor", "/admin/notices")).toBe(true)
    expect(canAccessAdminRoute("content_editor", "/admin/results")).toBe(false)
    expect(canAccessAdminRoute("content_editor", "/admin/teachers")).toBe(false)
    expect(canAccessAdminRoute("content_editor", "/admin/settings")).toBe(false)
  })

  it("keeps results managers out of content and administration", () => {
    expect(canAccessAdminRoute("results_manager", "/admin/teachers")).toBe(true)
    expect(canAccessAdminRoute("results_manager", "/admin/notices")).toBe(false)
    expect(canAccessAdminRoute("results_manager", "/admin/administration")).toBe(false)
  })

  it("restricts administration by role", () => {
    expect(canAccessAdminRoute("owner", "/admin/administration")).toBe(true)
    expect(canAccessAdminRoute("super_admin", "/admin/administration")).toBe(true)
    expect(canAccessAdminRoute("institution_manager", "/admin/administration")).toBe(true)
    expect(canAccessAdminRoute("content_editor", "/admin/administration")).toBe(false)
    expect(canAccessAdminRoute("results_manager", "/admin/administration")).toBe(false)
    expect(canAccessAdminRoute("technical_support", "/admin/administration")).toBe(false)
  })

  it("gives institution managers content, academic and administration", () => {
    expect(roleHasPermission("institution_manager", "content")).toBe(true)
    expect(roleHasPermission("institution_manager", "academic")).toBe(true)
    expect(roleHasPermission("institution_manager", "administration")).toBe(true)
    expect(roleHasPermission("institution_manager", "manage")).toBe(false)
    expect(canAccessAdminRoute("institution_manager", "/admin/users")).toBe(false)
    expect(canAccessAdminRoute("institution_manager", "/admin/settings")).toBe(false)
  })

  it("keeps technical support to the dashboard and media library", () => {
    expect(canAccessAdminRoute("technical_support", "/admin")).toBe(true)
    expect(canAccessAdminRoute("technical_support", "/admin/media")).toBe(true)
    expect(canAccessAdminRoute("technical_support", "/admin/notices")).toBe(false)
    expect(canAccessAdminRoute("technical_support", "/admin/teachers")).toBe(false)
    expect(canAccessAdminRoute("technical_support", "/admin/users")).toBe(false)
  })

  it("lets every administrator reach their own profile and account", () => {
    for (const role of Object.keys(ADMIN_ROLES) as Array<keyof typeof ADMIN_ROLES>) {
      expect(canAccessAdminRoute(role, "/admin/profile")).toBe(true)
      expect(canAccessAdminRoute(role, "/admin/account")).toBe(true)
    }
  })

  it("never treats the owner role as assignable", () => {
    expect(ASSIGNABLE_ADMIN_ROLE_IDS).not.toContain("owner")
    expect(ASSIGNABLE_ADMIN_ROLE_IDS).toEqual([
      "super_admin",
      "institution_manager",
      "content_editor",
      "results_manager",
      "technical_support",
    ])
  })

  it("does not leak permissions for unknown paths", () => {
    expect(canAccessAdminRoute("super_admin", "/admin/unknown")).toBe(false)
    expect(canAccessAdminRoute("content_editor", "/public/notices")).toBe(false)
  })

  it("matches permission areas through roleHasPermission", () => {
    expect(roleHasPermission("content_editor", "content")).toBe(true)
    expect(roleHasPermission("content_editor", "academic")).toBe(false)
    expect(roleHasPermission("results_manager", "academic")).toBe(true)
    expect(roleHasPermission("results_manager", "content")).toBe(false)
  })
})
