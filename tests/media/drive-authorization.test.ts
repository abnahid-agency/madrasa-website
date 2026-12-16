import { describe, expect, it } from "vitest"
import { canAccessRecord, canManageRecord, type DriveActor } from "@/lib/drive/auth"
import type { DriveFileRecord } from "@/lib/drive/categories"

const record: DriveFileRecord = {
  id: "file-1",
  driveFileId: "drive-1",
  name: "notice.pdf",
  originalName: "notice.pdf",
  storedName: "notice.pdf",
  title: "Notice",
  mimeType: "application/pdf",
  size: 100,
  category: "notices",
  folderId: "folder-1",
  ownerId: "admin-a",
  ownerName: "Admin A",
  ownerKind: "admin",
  visibility: "institutional",
  publicationStatus: "draft",
  sharingUrl: null,
  webContentLink: null,
  thumbnailLink: null,
  publicPermissionId: null,
  uploadedAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  deletedAt: null,
}

function admin(id: string, allowedCategories: DriveActor["allowedCategories"]): DriveActor {
  return {
    id,
    name: id,
    kind: "admin",
    roleLabel: "Content Editor",
    adminRole: "content_editor",
    allowedCategories,
    canManageConnection: false,
    canPublish: true,
    canDeleteAny: false,
    isSuperAdmin: false,
  }
}

function teacher(id: string): DriveActor {
  return {
    id,
    name: id,
    kind: "teacher",
    roleLabel: "Teacher",
    adminRole: null,
    allowedCategories: ["notices"],
    canManageConnection: false,
    canPublish: false,
    canDeleteAny: false,
    isSuperAdmin: false,
  }
}

describe("shared institutional media authorization", () => {
  it("allows authorized admins to manage media uploaded by another admin", () => {
    const actor = admin("admin-b", ["notices"])
    expect(canAccessRecord(actor, record)).toBe(true)
    expect(canManageRecord(actor, record)).toBe(true)
  })

  it("keeps admins out of categories they do not manage", () => {
    const actor = admin("admin-b", ["gallery"])
    expect(canAccessRecord(actor, record)).toBe(false)
    expect(canManageRecord(actor, record)).toBe(false)
  })

  it("keeps teachers restricted to their own files", () => {
    expect(canManageRecord(teacher("teacher-a"), { ...record, ownerId: "teacher-a", ownerKind: "teacher" })).toBe(true)
    expect(canManageRecord(teacher("teacher-b"), { ...record, ownerId: "teacher-a", ownerKind: "teacher" })).toBe(false)
  })
})
