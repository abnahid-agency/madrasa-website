import { beforeEach, describe, expect, it, vi } from "vitest"

const db = vi.hoisted(() => ({
  user: { findFirst: vi.fn(), update: vi.fn() },
}))

const revalidate = vi.hoisted(() => vi.fn())

vi.mock("@/lib/prisma", () => ({ prisma: db }))
vi.mock("next/cache", () => ({ revalidatePath: revalidate }))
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

import { updateOwnProfileAction } from "@/app/admin/profile/actions"

function formData(values: Record<string, string>): FormData {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

const validProfile = {
  name: "Updated Admin",
  username: "updated_admin",
  mobile: "+8801700000000",
}

const initialState = { error: null, fieldErrors: {}, success: null }

beforeEach(() => {
  db.user.findFirst.mockResolvedValue(null)
  db.user.update.mockResolvedValue({})
})

describe("own profile updates", () => {
  it("rejects any email field supplied by the client", async () => {
    const state = await updateOwnProfileAction(
      initialState,
      formData({ ...validProfile, email: "attacker@example.com" })
    )

    expect(state.error).toContain("ইমেইল")
    expect(db.user.update).not.toHaveBeenCalled()
  })

  it("rejects an invalid mobile number", async () => {
    const state = await updateOwnProfileAction(
      initialState,
      formData({ ...validProfile, mobile: "not-a-phone" })
    )

    expect(state.error).toBeTruthy()
    expect(state.fieldErrors.mobile).toBeTruthy()
    expect(db.user.update).not.toHaveBeenCalled()
  })

  it("reports a username collision without writing", async () => {
    db.user.findFirst.mockResolvedValue({ id: "someone-else" })

    const state = await updateOwnProfileAction(initialState, formData(validProfile))

    expect(state.fieldErrors.username).toBeTruthy()
    expect(db.user.update).not.toHaveBeenCalled()
  })

  it("allows clearing an optional mobile number", async () => {
    const state = await updateOwnProfileAction(
      initialState,
      formData({ name: "Updated Admin", username: "updated_admin", mobile: "" })
    )

    expect(state.error).toBeNull()
    expect(db.user.update.mock.calls[0][0].data.mobile).toBeNull()
  })

  it("rejects a crafted email field before any database write", async () => {
    const data = formData(validProfile)
    data.set("email", "attacker@example.com")

    const state = await updateOwnProfileAction(initialState, data)

    expect(state.error).toContain("ইমেইল")
    expect(db.user.update).not.toHaveBeenCalled()
  })
})
