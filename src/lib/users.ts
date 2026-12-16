import "server-only"

import { Prisma } from "@prisma/client"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { isOwnerAccount } from "@/lib/owner"
import {
  ADMIN_ROLE_IDS,
  ADMIN_ROLES,
  ASSIGNABLE_ADMIN_ROLE_IDS,
  isAdminRoleId,
  isAssignableAdminRole,
  type AdminRoleId,
} from "@/lib/admin-roles"
import type { AdminSession } from "@/lib/admin-auth"

export const ADMIN_USERS_PAGE_SIZE = 10

export type AdminUserListItem = {
  id: string
  name: string
  email: string
  username: string | null
  role: string
  roleLabel: string
  isOwner: boolean
  banned: boolean
  banExpires: Date | null
  banActive: boolean
  mustChangePassword: boolean
  createdAt: Date
  lastLoginAt: Date | null
  sessionCount: number
  teacherId: string | null
}

export type AdminUserStats = {
  total: number
  active: number
  suspended: number
  byRole: Array<{ role: string; label: string; count: number }>
}

export type AdminUserListResult = {
  users: AdminUserListItem[]
  total: number
  page: number
  pageCount: number
  pageSize: number
}

function roleLabel(role: string): string {
  return isAdminRoleId(role) ? ADMIN_ROLES[role].label : role
}

/** Effective role for management checks (owner designation wins). */
export function effectiveRole(user: {
  id: string
  email: string
  role: string
}): string {
  if (isOwnerAccount(user)) return "owner"
  return user.role === "owner" ? "super_admin" : user.role
}

export function isRoleActive(banned: boolean, banExpires: Date | null, now = new Date()): boolean {
  if (!banned) return true
  return Boolean(banExpires && banExpires.getTime() <= now.getTime())
}

export function canManageTarget(
  actor: AdminSession,
  target: { id: string; email: string; role: string }
): boolean {
  const targetRole = effectiveRole(target)
  // The Main Owner account is never managed through ordinary user management.
  if (targetRole === "owner") return false
  if (actor.isOwner) return true
  if (actor.role !== "super_admin") return false
  // Super Admin may manage approved non-owner roles, never another Super Admin.
  return targetRole !== "super_admin"
}

export function assignableRolesFor(
  actor: AdminSession,
  target: { id: string; email: string; role: string; hasTeacherProfile: boolean },
  currentUserId: string
): Array<{ value: string; label: string }> {
  if (!canManageTarget(actor, target)) return []
  if (target.id === currentUserId) return []

  const removalRole = target.hasTeacherProfile ? "teacher" : "user"
  const removalLabel = target.hasTeacherProfile
    ? "শিক্ষক (প্রশাসনিক ভূমিকা ছাড়া)"
    : "সাধারণ ব্যবহারকারী"

  const adminRoles = (actor.isOwner
    ? ASSIGNABLE_ADMIN_ROLE_IDS
    : ASSIGNABLE_ADMIN_ROLE_IDS.filter((role) => role !== "super_admin")
  ).map((role) => ({ value: role, label: ADMIN_ROLES[role].label }))

  return [...adminRoles, { value: removalRole, label: removalLabel }]
}

export function canAssignRole(
  actor: AdminSession,
  target: { id: string; email: string; role: string },
  nextRole: string,
  currentUserId: string
): boolean {
  if (!canManageTarget(actor, target)) return false
  if (target.id === currentUserId) return false
  if (nextRole === "owner") return false
  if (nextRole === "super_admin") return actor.isOwner
  if (nextRole === "teacher" || nextRole === "user") return true
  return isAssignableAdminRole(nextRole)
}

export function canCreateAdminRole(actor: AdminSession, role: string): boolean {
  if (!isAssignableAdminRole(role)) return false
  if (role === "super_admin") return actor.isOwner
  return actor.isOwner || actor.role === "super_admin"
}

export const createAdminUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "পূর্ণ নাম কমপক্ষে ২ অক্ষরের হতে হবে।")
    .max(80, "নাম ৮০ অক্ষরের বেশি হতে পারবে না।"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("একটি বৈধ ইমেইল ঠিকানা দিন।")
    .max(160, "ইমেইল ঠিকানাটি খুব বড়।"),
  username: z
    .string()
    .trim()
    .min(3, "ইউজারনেম কমপক্ষে ৩ অক্ষরের হতে হবে।")
    .max(30, "ইউজারনেম ৩০ অক্ষরের বেশি হতে পারবে না।")
    .regex(/^[a-zA-Z0-9_]+$/, "ইউজারনেমে শুধু ইংরেজি অক্ষর, সংখ্যা ও আন্ডারস্কোর ব্যবহার করুন।"),
  password: z
    .string()
    .min(12, "পাসওয়ার্ড কমপক্ষে ১২ অক্ষরের হতে হবে।")
    .max(128, "পাসওয়ার্ড ১২৮ অক্ষরের বেশি হতে পারবে না।"),
  role: z
    .string()
    .trim()
    .refine((value) => isAssignableAdminRole(value), "অনুমোদিত প্রশাসনিক ভূমিকা নির্বাচন করুন।"),
})

export type CreateAdminUserInput = {
  name: string
  email: string
  username: string
  password: string
  role: string
}

export class UserManagementError extends Error {
  constructor(
    message: string,
    readonly code:
      | "EMAIL_TAKEN"
      | "USERNAME_TAKEN"
      | "TARGET_PROTECTED"
      | "ROLE_FORBIDDEN"
      | "INVALID_INPUT"
      | "NOT_FOUND"
  ) {
    super(message)
    this.name = "UserManagementError"
  }
}

function adminRoleWhere(): Prisma.UserWhereInput {
  return { role: { in: ADMIN_ROLE_IDS } }
}

function activeWhere(now: Date): Prisma.UserWhereInput {
  return {
    OR: [{ banned: false }, { banExpires: { lte: now } }],
  }
}

function suspendedWhere(now: Date): Prisma.UserWhereInput {
  return {
    banned: true,
    AND: [{ OR: [{ banExpires: null }, { banExpires: { gt: now } }] }],
  }
}

export async function getAdminUserStats(): Promise<AdminUserStats> {
  const now = new Date()
  const [total, active, grouped] = await Promise.all([
    prisma.user.count({ where: adminRoleWhere() }),
    prisma.user.count({ where: { AND: [adminRoleWhere(), activeWhere(now)] } }),
    prisma.user.groupBy({
      by: ["role"],
      where: adminRoleWhere(),
      _count: { _all: true },
    }),
  ])

  const byRole = (ADMIN_ROLE_IDS as AdminRoleId[])
    .map((role) => ({
      role,
      label: ADMIN_ROLES[role].label,
      count: grouped.find((row) => row.role === role)?._count._all ?? 0,
    }))
    .filter((row) => row.count > 0)

  return { total, active, suspended: Math.max(0, total - active), byRole }
}

export async function listAdminUsers(input: {
  q?: string
  role?: string
  status?: string
  page?: number
}): Promise<AdminUserListResult> {
  const now = new Date()
  const pageSize = ADMIN_USERS_PAGE_SIZE
  const requestedPage = Number.isSafeInteger(input.page) && (input.page ?? 0) > 0 ? input.page! : 1
  const q = input.q?.trim() ?? ""
  const selectedRole = input.role && isAdminRoleId(input.role) ? input.role : ""
  const status = input.status === "active" || input.status === "suspended" ? input.status : ""

  const filters: Prisma.UserWhereInput[] = [adminRoleWhere()]
  if (q) {
    filters.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { username: { contains: q, mode: "insensitive" } },
      ],
    })
  }
  if (selectedRole) filters.push({ role: selectedRole })
  if (status === "active") filters.push(activeWhere(now))
  if (status === "suspended") filters.push(suspendedWhere(now))

  const where: Prisma.UserWhereInput = { AND: filters }

  const total = await prisma.user.count({ where })
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(requestedPage, pageCount)

  const records = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      name: true,
      email: true,
      username: true,
      role: true,
      banned: true,
      banExpires: true,
      mustChangePassword: true,
      createdAt: true,
      teacher: { select: { id: true } },
      sessions: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true },
      },
      _count: { select: { sessions: true } },
    },
  })

  const users = records.map((record) => ({
    id: record.id,
    name: record.name,
    email: record.email,
    username: record.username,
    role: record.role,
    roleLabel: roleLabel(record.role),
    isOwner: isOwnerAccount(record),
    banned: record.banned,
    banExpires: record.banExpires,
    banActive: Boolean(record.banned) && !isRoleActive(record.banned, record.banExpires, now),
    mustChangePassword: record.mustChangePassword,
    createdAt: record.createdAt,
    lastLoginAt: record.sessions[0]?.createdAt ?? null,
    sessionCount: record._count.sessions,
    teacherId: record.teacher?.id ?? null,
  }))

  return { users, total, page, pageCount, pageSize }
}

export async function getAdminUserById(id: string) {
  const record = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      username: true,
      mobile: true,
      role: true,
      banned: true,
      banReason: true,
      banExpires: true,
      mustChangePassword: true,
      createdAt: true,
      updatedAt: true,
      teacher: { select: { id: true, nameBn: true, designation: true } },
      teacherProfile: { select: { allowedCategories: true } },
      sessions: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          token: true,
          createdAt: true,
          expiresAt: true,
          ipAddress: true,
          userAgent: true,
        },
      },
    },
  })
  if (!record) return null
  return { ...record, isOwner: isOwnerAccount(record) }
}

export async function createAdminUser(input: CreateAdminUserInput): Promise<{ id: string }> {
  const parsed = createAdminUserSchema.safeParse(input)
  if (!parsed.success) {
    throw new UserManagementError(
      parsed.error.issues[0]?.message ?? "ইনপুট সঠিক নয়।",
      "INVALID_INPUT"
    )
  }
  const data = parsed.data

  const [emailOwner, usernameOwner] = await Promise.all([
    prisma.user.findUnique({ where: { email: data.email }, select: { id: true } }),
    prisma.user.findFirst({
      where: { username: { equals: data.username, mode: "insensitive" } },
      select: { id: true },
    }),
  ])
  if (emailOwner) throw new UserManagementError("এই ইমেইল ইতিমধ্যে ব্যবহৃত হয়েছে।", "EMAIL_TAKEN")
  if (usernameOwner) {
    throw new UserManagementError("এই ইউজারনেম ইতিমধ্যে ব্যবহৃত হয়েছে।", "USERNAME_TAKEN")
  }

  const context = await auth.$context
  let userId: string | null = null
  try {
    const user = await context.internalAdapter.createUser(
      {
        name: data.name,
        email: data.email,
        username: data.username,
        displayUsername: data.username,
        role: data.role,
        mustChangePassword: true,
      },
      { method: "admin" }
    )
    userId = user.id
    await context.internalAdapter.linkAccount({
      providerId: "credential",
      accountId: user.id,
      userId: user.id,
      password: await context.password.hash(data.password),
    })
    return { id: user.id }
  } catch (error) {
    // Never leave a half-created account behind.
    if (userId) {
      await prisma.user.delete({ where: { id: userId } }).catch(() => undefined)
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const target = String(error.meta?.target ?? "")
      if (target.toLowerCase().includes("username")) {
        throw new UserManagementError("এই ইউজারনেম ইতিমধ্যে ব্যবহৃত হয়েছে।", "USERNAME_TAKEN")
      }
      throw new UserManagementError("এই ইমেইল ইতিমধ্যে ব্যবহৃত হয়েছে।", "EMAIL_TAKEN")
    }
    throw error
  }
}

async function loadedTarget(id: string, actor: AdminSession) {
  const target = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      role: true,
      name: true,
      teacher: { select: { id: true } },
    },
  })
  if (!target) throw new UserManagementError("ব্যবহারকারী পাওয়া যায়নি।", "NOT_FOUND")
  if (!canManageTarget(actor, target)) {
    throw new UserManagementError("এই অ্যাকাউন্টটি পরিচালনা করার অনুমতি নেই।", "TARGET_PROTECTED")
  }
  return target
}

export async function changeAdminUserRole(
  actor: AdminSession,
  targetId: string,
  nextRole: string
): Promise<void> {
  if (targetId === actor.userId) {
    throw new UserManagementError("নিজের ভূমিকা পরিবর্তন করা যাবে না।", "ROLE_FORBIDDEN")
  }
  const target = await loadedTarget(targetId, actor)
  if (!canAssignRole(actor, target, nextRole, actor.userId)) {
    throw new UserManagementError("এই ভূমিকা নির্ধারণ করার অনুমতি নেই।", "ROLE_FORBIDDEN")
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: targetId }, data: { role: nextRole } }),
    prisma.session.deleteMany({ where: { userId: targetId } }),
  ])
}

export async function setAdminUserSuspended(
  actor: AdminSession,
  targetId: string,
  suspended: boolean,
  options: { reason?: string; expiresAt?: Date | null } = {}
): Promise<void> {
  if (targetId === actor.userId) {
    throw new UserManagementError("নিজের অ্যাকাউন্ট স্থগিত করা যাবে না।", "TARGET_PROTECTED")
  }
  await loadedTarget(targetId, actor)

  await prisma.$transaction([
    prisma.user.update({
      where: { id: targetId },
      data: suspended
        ? {
            banned: true,
            banReason: options.reason?.trim() || "প্রশাসনিকভাবে স্থগিত",
            banExpires: options.expiresAt ?? null,
          }
        : { banned: false, banReason: null, banExpires: null },
    }),
    ...(suspended ? [prisma.session.deleteMany({ where: { userId: targetId } })] : []),
  ])
}

export async function revokeManagedUserSessions(
  actor: AdminSession,
  targetId: string
): Promise<void> {
  if (targetId === actor.userId) {
    throw new UserManagementError("নিজের সেশন এই প্যানেল থেকে বাতিল করা যাবে না।", "TARGET_PROTECTED")
  }
  await loadedTarget(targetId, actor)
  const context = await auth.$context
  await context.internalAdapter.deleteUserSessions(targetId)
}
