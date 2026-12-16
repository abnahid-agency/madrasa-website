import { beforeEach, describe, expect, it, vi } from "vitest"

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
}))

vi.mock("@/lib/prisma", () => ({ prisma: db }))

import { canCreateSessionForUser } from "@/lib/auth-guards"

beforeEach(() => {
  db.user.findUnique.mockReset()
})

describe("session creation guard", () => {
  it("rejects a missing account", async () => {
    db.user.findUnique.mockResolvedValue(null)
    await expect(canCreateSessionForUser("missing")).resolves.toBe(false)
    await expect(canCreateSessionForUser("")).resolves.toBe(false)
  })

  it("allows an active account", async () => {
    db.user.findUnique.mockResolvedValue({ id: "u1", banned: false, banExpires: null })
    await expect(canCreateSessionForUser("u1")).resolves.toBe(true)
  })

  it("blocks an indefinite suspension at session creation", async () => {
    db.user.findUnique.mockResolvedValue({ id: "u1", banned: true, banExpires: null })
    await expect(canCreateSessionForUser("u1")).resolves.toBe(false)
  })

  it("blocks while a temporary suspension is still running", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "u1",
      banned: true,
      banExpires: new Date(Date.now() + 60_000),
    })
    await expect(canCreateSessionForUser("u1")).resolves.toBe(false)
  })

  it("allows sign-in after a temporary suspension expires", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "u1",
      banned: true,
      banExpires: new Date(Date.now() - 60_000),
    })
    await expect(canCreateSessionForUser("u1")).resolves.toBe(true)
  })
})
