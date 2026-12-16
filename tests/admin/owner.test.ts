import { afterEach, describe, expect, it, vi } from "vitest"
import {
  getOwnerIdentity,
  isOwnerAccount,
  isOwnerConfigured,
  resolveEffectiveAdminRole,
} from "@/lib/owner"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("Main Owner designation", () => {
  it("reads an explicit user id first", () => {
    vi.stubEnv("MAIN_OWNER_USER_ID", "user-owner")
    vi.stubEnv("MAIN_OWNER_EMAIL", "Owner@Example.com")

    expect(getOwnerIdentity()).toEqual({ userId: "user-owner", email: "owner@example.com" })
    expect(isOwnerConfigured()).toBe(true)
    expect(isOwnerAccount({ id: "user-owner", email: "someone@example.com", role: "super_admin" })).toBe(
      true
    )
    expect(isOwnerAccount({ id: "other", email: "owner@example.com", role: "super_admin" })).toBe(
      false
    )
  })

  it("falls back to a case-insensitive email match", () => {
    vi.stubEnv("MAIN_OWNER_USER_ID", "")
    vi.stubEnv("MAIN_OWNER_EMAIL", "Owner@Example.com")

    expect(isOwnerAccount({ id: "u1", email: "OWNER@example.com" })).toBe(true)
    expect(isOwnerAccount({ id: "u2", email: "other@example.com" })).toBe(false)
  })

  it("never lets a stray owner role act as owner in production", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("MAIN_OWNER_USER_ID", "")
    vi.stubEnv("MAIN_OWNER_EMAIL", "")

    const strayOwner = { id: "u1", email: "stray@example.com", role: "owner" }
    expect(isOwnerAccount(strayOwner)).toBe(false)
    expect(resolveEffectiveAdminRole(strayOwner)).toBe("super_admin")
  })

  it("gives production no owner authority without explicit configuration", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("MAIN_OWNER_USER_ID", "")
    vi.stubEnv("MAIN_OWNER_EMAIL", "")

    expect(isOwnerConfigured()).toBe(false)
    expect(isOwnerAccount({ id: "u1", email: "owner@example.com", role: "owner" })).toBe(false)
  })

  it("keeps the local development fallback for the seeded owner", () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("MAIN_OWNER_USER_ID", "")
    vi.stubEnv("MAIN_OWNER_EMAIL", "")

    expect(isOwnerAccount({ id: "seed", email: "owner@ghdm.local", role: "owner" })).toBe(true)
  })

  it("resolves the designated owner to the owner role regardless of the stored role", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("MAIN_OWNER_USER_ID", "owner-1")
    vi.stubEnv("MAIN_OWNER_EMAIL", "")

    expect(
      resolveEffectiveAdminRole({ id: "owner-1", email: "x@example.com", role: "content_editor" })
    ).toBe("owner")
  })
})
