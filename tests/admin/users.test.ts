import { beforeEach, describe, expect, it, vi } from "vitest"
import type { AdminSession } from "@/lib/admin-auth"

const db = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    groupBy: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  session: { deleteMany: vi.fn() },
  $transaction: vi.fn(),
}))

const internal = vi.hoisted(() => ({
  createUser: vi.fn(),
  linkAccount: vi.fn(),
  deleteUserSessions: vi.fn(),
}))

const hashPassword = vi.hoisted(() => vi.fn())

vi.mock("@/lib/prisma", () => ({ prisma: db }))
vi.mock("@/lib/auth", () => ({
  auth: {
    $context: Promise.resolve({
      internalAdapter: internal,
      password: { hash: hashPassword },
    }),
  },
}))

import {
  assignableRolesFor,
  canAssignRole,
  canCreateAdminRole,
  canManageTarget,
  changeAdminUserRole,
  createAdminUser,
  createAdminUserSchema,
  effectiveRole,
  getAdminUserStats,
  isRoleActive,
  listAdminUsers,
  revokeManagedUserSessions,
  setAdminUserSuspended,
  UserManagementError,
} from "@/lib/users"

function actor(overrides: Partial<AdminSession> = {}): AdminSession {
  return {
    role: "super_admin",
    roleLabel: "সুপার অ্যাডমিন",
    homePath: "/admin",
    userId: "actor-1",
    name: "Actor",
    email: "actor@example.com",
    username: "actor",
    mobile: null,
    isOwner: false,
    mustChangePassword: false,
    ...overrides,
  }
}

const ownerActor = actor({ role: "owner", userId: "owner-1", isOwner: true })
const editorTarget = {
  id: "target-1",
  email: "editor@example.com",
  role: "content_editor",
  name: "Editor",
}

beforeEach(() => {
  db.$transaction.mockImplementation(async (operations: unknown) => operations)
  internal.createUser.mockReset()
  internal.linkAccount.mockReset()
  internal.deleteUserSessions.mockReset()
  hashPassword.mockReset()
  hashPassword.mockImplementation(async (value: string) => `hashed:${value}`)
})

describe("target protection", () => {
  it("never lets anyone manage the Main Owner through user management", () => {
    const ownerTarget = { id: "owner-1", email: "owner@example.com", role: "owner" }

    expect(canManageTarget(ownerActor, ownerTarget)).toBe(false)
    expect(canManageTarget(actor(), ownerTarget)).toBe(false)
  })

  it("lets Super Admin manage scoped roles but never another Super Admin", () => {
    expect(canManageTarget(actor(), editorTarget)).toBe(true)
    expect(
      canManageTarget(actor(), { id: "sa-2", email: "sa2@example.com", role: "super_admin" })
    ).toBe(false)
    expect(canManageTarget(actor({ role: "content_editor" }), editorTarget)).toBe(false)
  })

  it("gives the Main Owner full control over non-owner roles", () => {
    expect(canManageTarget(ownerActor, editorTarget)).toBe(true)
    expect(
      canManageTarget(ownerActor, { id: "sa-2", email: "sa2@example.com", role: "super_admin" })
    ).toBe(true)
  })
})

describe("role assignment rules", () => {
  it("only the Main Owner may appoint a Super Admin", () => {
    expect(canAssignRole(ownerActor, editorTarget, "super_admin", ownerActor.userId)).toBe(true)
    expect(canAssignRole(actor(), editorTarget, "super_admin", "actor-1")).toBe(false)
  })

  it("never allows granting the owner role", () => {
    expect(canAssignRole(ownerActor, editorTarget, "owner", ownerActor.userId)).toBe(false)
    expect(canAssignRole(actor(), editorTarget, "owner", "actor-1")).toBe(false)
  })

  it("blocks self role changes", () => {
    expect(
      canAssignRole(ownerActor, { id: "owner-1", email: "owner@example.com", role: "owner" }, "content_editor", "owner-1")
    ).toBe(false)
    expect(canAssignRole(actor(), { ...editorTarget, id: "actor-1" }, "content_editor", "actor-1")).toBe(
      false
    )
  })

  it("only offers assignable roles and a safe removal role", () => {
    const options = assignableRolesFor(actor(), { ...editorTarget, hasTeacherProfile: false }, "actor-1")
    expect(options.map((option) => option.value)).not.toContain("super_admin")
    expect(options.map((option) => option.value)).not.toContain("owner")
    expect(options.at(-1)?.value).toBe("user")

    const ownerOptions = assignableRolesFor(
      ownerActor,
      { ...editorTarget, hasTeacherProfile: true },
      "owner-1"
    )
    expect(ownerOptions.map((option) => option.value)).toContain("super_admin")
    expect(ownerOptions.at(-1)?.value).toBe("teacher")
  })

  it("limits account creation by actor and role", () => {
    expect(canCreateAdminRole(ownerActor, "super_admin")).toBe(true)
    expect(canCreateAdminRole(actor(), "super_admin")).toBe(false)
    expect(canCreateAdminRole(actor(), "content_editor")).toBe(true)
    expect(canCreateAdminRole(actor({ role: "content_editor" }), "content_editor")).toBe(false)
    expect(canCreateAdminRole(ownerActor, "owner")).toBe(false)
  })
})

describe("role/status helpers", () => {
  it("treats an unexpired suspension as inactive", () => {
    const now = new Date("2026-12-12T10:00:00Z")
    expect(isRoleActive(false, null, now)).toBe(true)
    expect(isRoleActive(true, null, now)).toBe(false)
    expect(isRoleActive(true, new Date("2026-12-13T10:00:00Z"), now)).toBe(false)
    expect(isRoleActive(true, new Date("2026-12-11T10:00:00Z"), now)).toBe(true)
  })

  it("uses the designated-owner effective role", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("MAIN_OWNER_USER_ID", "owner-9")
    vi.stubEnv("MAIN_OWNER_EMAIL", "")
    try {
      expect(effectiveRole({ id: "owner-9", email: "x@example.com", role: "content_editor" })).toBe(
        "owner"
      )
      expect(effectiveRole({ id: "other", email: "x@example.com", role: "owner" })).toBe("super_admin")
    } finally {
      vi.unstubAllEnvs()
    }
  })
})

describe("account creation", () => {
  it("validates whitelisted roles and password strength", () => {
    const base = {
      name: "New Admin",
      email: "New.Admin@Example.com",
      username: "new_admin",
      password: "a-very-strong-password",
      role: "technical_support",
    }
    const parsed = createAdminUserSchema.safeParse(base)
    expect(parsed.success).toBe(true)
    if (parsed.success) expect(parsed.data.email).toBe("new.admin@example.com")

    expect(createAdminUserSchema.safeParse({ ...base, role: "owner" }).success).toBe(false)
    expect(createAdminUserSchema.safeParse({ ...base, password: "short" }).success).toBe(false)
  })

  it("hashes the password and never stores it in plain text", async () => {
    db.user.findUnique.mockResolvedValue(null)
    db.user.findFirst.mockResolvedValue(null)
    internal.createUser.mockResolvedValue({ id: "new-user" })
    internal.linkAccount.mockResolvedValue({})

    await createAdminUser({
      name: "New Admin",
      email: "new.admin@example.com",
      username: "new_admin",
      password: "a-very-strong-password",
      role: "content_editor",
    })

    expect(internal.createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "new.admin@example.com",
        role: "content_editor",
        mustChangePassword: true,
      }),
      { method: "admin" }
    )
    expect(JSON.stringify(internal.createUser.mock.calls[0][0])).not.toContain(
      "a-very-strong-password"
    )
    expect(hashPassword).toHaveBeenCalledWith("a-very-strong-password")
    expect(internal.linkAccount).toHaveBeenCalledWith(
      expect.objectContaining({ password: "hashed:a-very-strong-password" })
    )
  })

  it("rejects duplicate email and username before creating an account", async () => {
    db.user.findUnique.mockResolvedValue({ id: "existing" })
    db.user.findFirst.mockResolvedValue(null)

    await expect(
      createAdminUser({
        name: "New Admin",
        email: "existing@example.com",
        username: "new_admin",
        password: "a-very-strong-password",
        role: "content_editor",
      })
    ).rejects.toMatchObject({ code: "EMAIL_TAKEN" })
    expect(internal.createUser).not.toHaveBeenCalled()

    db.user.findUnique.mockResolvedValue(null)
    db.user.findFirst.mockResolvedValue({ id: "existing" })
    await expect(
      createAdminUser({
        name: "New Admin",
        email: "new.admin@example.com",
        username: "taken_name",
        password: "a-very-strong-password",
        role: "content_editor",
      })
    ).rejects.toMatchObject({ code: "USERNAME_TAKEN" })
  })
})

describe("role changes and suspension", () => {
  it("changes a role and revokes every session in one transaction", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "target-1",
      email: "editor@example.com",
      role: "content_editor",
      name: "Editor",
      teacher: null,
    })

    await changeAdminUserRole(ownerActor, "target-1", "institution_manager")

    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "target-1" },
      data: { role: "institution_manager" },
    })
    expect(db.session.deleteMany).toHaveBeenCalledWith({ where: { userId: "target-1" } })
    expect(db.$transaction).toHaveBeenCalled()
  })

  it("refuses to change the Main Owner role", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "owner-1",
      email: "owner@example.com",
      role: "owner",
      name: "Owner",
      teacher: null,
    })

    await expect(changeAdminUserRole(actor(), "owner-1", "content_editor")).rejects.toBeInstanceOf(
      UserManagementError
    )
  })

  it("refuses escalation from Super Admin to Super Admin", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "sa-2",
      email: "sa2@example.com",
      role: "super_admin",
      name: "Second SA",
      teacher: null,
    })

    await expect(changeAdminUserRole(actor(), "sa-2", "content_editor")).rejects.toMatchObject({
      code: "TARGET_PROTECTED",
    })
  })

  it("suspends an account and revokes its sessions", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "target-1",
      email: "editor@example.com",
      role: "content_editor",
      name: "Editor",
      teacher: null,
    })

    await setAdminUserSuspended(ownerActor, "target-1", true, { reason: "policy" })

    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "target-1" },
      data: { banned: true, banReason: "policy", banExpires: null },
    })
    expect(db.session.deleteMany).toHaveBeenCalledWith({ where: { userId: "target-1" } })
  })

  it("revokes sessions without changing the role", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "target-1",
      email: "editor@example.com",
      role: "content_editor",
      name: "Editor",
      teacher: null,
    })

    await revokeManagedUserSessions(ownerActor, "target-1")

    expect(internal.deleteUserSessions).toHaveBeenCalledWith("target-1")
    expect(db.user.update).not.toHaveBeenCalled()
  })
})

describe("administrative listing", () => {
  it("excludes teachers and public users from the query and maps rows", async () => {
    db.user.count.mockResolvedValue(1)
    db.user.findMany.mockResolvedValue([
      {
        id: "u1",
        name: "Editor",
        email: "editor@example.com",
        username: "editor",
        role: "content_editor",
        banned: false,
        banExpires: null,
        mustChangePassword: false,
        createdAt: new Date("2026-01-01T00:00:00Z"),
        teacher: null,
        sessions: [{ createdAt: new Date("2026-02-01T00:00:00Z") }],
        _count: { sessions: 2 },
      },
    ])

    const result = await listAdminUsers({ q: "edit", role: "content_editor", status: "active" })

    const where = db.user.findMany.mock.calls[0][0].where
    expect(where.AND[0]).toEqual({
      role: { in: ["owner", "super_admin", "institution_manager", "content_editor", "results_manager", "technical_support"] },
    })
    expect(JSON.stringify(where)).not.toContain('"teacher"')
    expect(JSON.stringify(where)).not.toContain('"user"')
    expect(result.users[0]).toMatchObject({
      id: "u1",
      roleLabel: "কনটেন্ট এডিটর",
      sessionCount: 2,
      teacherId: null,
    })
    expect(result).toMatchObject({ total: 1, page: 1, pageCount: 1, pageSize: 10 })
  })

  it("reports statistics from the admin-role population only", async () => {
    db.user.count.mockResolvedValueOnce(10).mockResolvedValueOnce(7)
    db.user.groupBy.mockResolvedValue([
      { role: "content_editor", _count: { _all: 4 } },
      { role: "technical_support", _count: { _all: 3 } },
    ])

    const stats = await getAdminUserStats()

    expect(stats).toMatchObject({ total: 10, active: 7, suspended: 3 })
    expect(stats.byRole.map((row) => row.role)).toEqual(["content_editor", "technical_support"])
    const groupWhere = db.user.groupBy.mock.calls[0][0].where
    expect(groupWhere).toEqual({
      role: { in: ["owner", "super_admin", "institution_manager", "content_editor", "results_manager", "technical_support"] },
    })
  })
})
