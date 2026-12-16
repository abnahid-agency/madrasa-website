import "server-only"

import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getAdminSession } from "@/lib/admin-auth"
import { isUserBanned, type AdminRoleId } from "@/lib/admin-roles"
import {
  DRIVE_CATEGORY_IDS,
  type DriveCategoryId,
  type DriveFileRecord,
} from "./categories"
import { DriveIntegrationError } from "./client"

/**
 * A single authorization model for every Drive operation, shared by server
 * components, route handlers and server actions.
 *
 * - super_admin: every category, connection management, publish, delete any.
 * - content_editor: content categories only (notices, events, gallery, downloads).
 * - results_manager: academic/teacher/results categories only.
 * - teacher: only the categories granted in TEACHER_ACCOUNTS, only their own
 *   files, and never public publishing or connection management.
 */

export type DriveActor = {
  id: string
  name: string
  kind: "admin" | "teacher"
  roleLabel: string
  adminRole: AdminRoleId | null
  allowedCategories: DriveCategoryId[]
  canManageConnection: boolean
  canPublish: boolean
  canDeleteAny: boolean
  isSuperAdmin: boolean
}

const CONTENT_CATEGORIES: DriveCategoryId[] = [
  "notices",
  "events.posters",
  "gallery",
  "downloads",
]

const ACADEMIC_CATEGORIES: DriveCategoryId[] = [
  "teachers.profiles",
  "teachers.documents",
  "academic.syllabus",
  "academic.class-routines",
  "academic.exam-routines",
  "results",
]

const ADMIN_CATEGORIES: Record<AdminRoleId, DriveCategoryId[]> = {
  owner: [...DRIVE_CATEGORY_IDS],
  super_admin: [...DRIVE_CATEGORY_IDS],
  institution_manager: [
    ...CONTENT_CATEGORIES,
    ...ACADEMIC_CATEGORIES,
    "administration.profiles",
    "administration",
    "academic.documents",
  ],
  content_editor: CONTENT_CATEGORIES,
  results_manager: ACADEMIC_CATEGORIES,
  // Technical support gets public-facing asset categories only. It must not
  // receive student/results documents or other private institutional files.
  technical_support: [
    "notices",
    "events.posters",
    "gallery",
    "downloads",
    "administration.profiles",
    "administration",
  ],
}

function adminActor(userId: string, role: AdminRoleId, roleLabel: string, name: string): DriveActor {
  const isFullAdmin = role === "owner" || role === "super_admin"
  return {
    id: userId,
    name,
    kind: "admin",
    roleLabel,
    adminRole: role,
    allowedCategories: [...ADMIN_CATEGORIES[role]],
    canManageConnection: isFullAdmin,
    canPublish:
      isFullAdmin ||
      role === "institution_manager" ||
      role === "content_editor" ||
      role === "results_manager",
    canDeleteAny: isFullAdmin,
    isSuperAdmin: isFullAdmin,
  }
}

/** Resolve the signed-in admin or teacher. Null when signed out. */
export async function getDriveActor(): Promise<DriveActor | null> {
  const admin = await getAdminSession()
  if (admin) return adminActor(admin.userId, admin.role, admin.roleLabel, admin.name)
  return getTeacherDriveActor()
}

/** Resolve ONLY the teacher session (used by the teacher portal itself). */
export async function getTeacherDriveActor(): Promise<DriveActor | null> {
  const session = await auth.api.getSession({ headers: await headers() })
  const user = session?.user
  if (!user || isUserBanned(user) || user.role !== "teacher") return null
  const profile = await prisma.teacherProfile.findUnique({ where: { userId: user.id } })
  const allowed = Array.isArray(profile?.allowedCategories)
    ? (profile.allowedCategories as string[]).filter((category) =>
        DRIVE_CATEGORY_IDS.includes(category as DriveCategoryId)
      ) as DriveCategoryId[]
    : []
  return {
    id: `teacher:${user.id}`,
    name: user.name,
    kind: "teacher",
    roleLabel: "শিক্ষক",
    adminRole: null,
    allowedCategories: allowed,
    canManageConnection: false,
    canPublish: false,
    canDeleteAny: false,
    isSuperAdmin: false,
  }
}

export async function requireDriveActor(): Promise<DriveActor> {
  const actor = await getDriveActor()
  if (!actor) {
    throw new DriveIntegrationError(
      "AUTH_REQUIRED",
      "Please sign in to manage files.",
      401
    )
  }
  return actor
}

export function assertCategoryAllowed(actor: DriveActor, category: DriveCategoryId): void {
  if (!actor.allowedCategories.includes(category)) {
    throw new DriveIntegrationError(
      "CATEGORY_FORBIDDEN",
      "Your role does not have permission for this file category.",
      403
    )
  }
}

export function canAccessRecord(actor: DriveActor, record: DriveFileRecord): boolean {
  if (record.deletedAt) return false
  if (!actor.allowedCategories.includes(record.category)) return false
  if (actor.kind === "teacher") return record.ownerId === actor.id
  if (actor.isSuperAdmin) return true
  // Scoped admins may read their categories; mutation is checked separately.
  return true
}

export function canManageRecord(actor: DriveActor, record: DriveFileRecord): boolean {
  if (!canAccessRecord(actor, record)) return false
  // Institutional admin media is shared. Category access and the explicit
  // mutation permission determine management rights; only teachers remain
  // scoped to their own files.
  if (actor.kind === "admin") return true
  return record.ownerId === actor.id
}

export function assertCanManageRecord(actor: DriveActor, record: DriveFileRecord): void {
  if (!canAccessRecord(actor, record)) {
    throw new DriveIntegrationError("FORBIDDEN", "You cannot access this file.", 403)
  }
  if (!canManageRecord(actor, record)) {
    throw new DriveIntegrationError(
      "FORBIDDEN",
      "You do not have permission to change this file.",
      403
    )
  }
}

export function assertCanPublish(actor: DriveActor, record: DriveFileRecord): void {
  if (!canAccessRecord(actor, record)) {
    throw new DriveIntegrationError("FORBIDDEN", "You cannot access this file.", 403)
  }
  if (!actor.canPublish) {
    throw new DriveIntegrationError(
      "PUBLISH_FORBIDDEN",
      "Only authorized administrators can publish documents publicly.",
      403
    )
  }
}

export function assertCanConnect(actor: DriveActor): void {
  if (!actor.canManageConnection) {
    throw new DriveIntegrationError(
      "CONNECT_FORBIDDEN",
      "Only a super admin can connect or disconnect Google Drive.",
      403
    )
  }
}
