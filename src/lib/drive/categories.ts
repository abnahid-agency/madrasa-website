/**
 * Google Drive integration — shared domain model.
 *
 * This module is deliberately free of server-only imports so the admin and
 * teacher dashboards can import the same category table and types that the
 * server uses for authorization. Nothing here contains credentials.
 */

export const DRIVE_CATEGORY_IDS = [
  "teachers.profiles",
  "administration.profiles",
  "teachers.documents",
  "notices",
  "academic.syllabus",
  "academic.class-routines",
  "academic.exam-routines",
  "results",
  "events.posters",
  "gallery",
  "downloads",
  "administration",
  "students.documents",
  "academic.documents",
] as const

export type DriveCategoryId = (typeof DRIVE_CATEGORY_IDS)[number]

export type DriveCategory = {
  id: DriveCategoryId
  label: { bn: string; en: string }
  /** Folder path below the Madrasa root, in order. */
  path: readonly string[]
  /** What the category accepts. */
  kind: "image" | "document" | "any"
}

export const DRIVE_CATEGORIES: Record<DriveCategoryId, DriveCategory> = {
  "teachers.profiles": {
    id: "teachers.profiles",
    label: { bn: "শিক্ষক — প্রোফাইল ছবি", en: "Teachers — Profiles" },
    path: ["Teachers", "Profiles"],
    kind: "image",
  },
  "administration.profiles": {
    id: "administration.profiles",
    label: { bn: "প্রশাসন — প্রোফাইল ছবি", en: "Administration — Profiles" },
    path: ["Administration", "Profiles"],
    kind: "image",
  },
  "teachers.documents": {
    id: "teachers.documents",
    label: { bn: "শিক্ষক — নথিপত্র", en: "Teachers — Documents" },
    path: ["Teachers", "Documents"],
    kind: "document",
  },
  notices: {
    id: "notices",
    label: { bn: "নোটিশ", en: "Notices" },
    path: ["Notices"],
    kind: "document",
  },
  "academic.syllabus": {
    id: "academic.syllabus",
    label: { bn: "একাডেমিক — সিলেবাস", en: "Academic — Syllabus" },
    path: ["Academic", "Syllabus"],
    kind: "document",
  },
  "academic.class-routines": {
    id: "academic.class-routines",
    label: { bn: "একাডেমিক — ক্লাস রুটিন", en: "Academic — Class Routines" },
    path: ["Academic", "Class-Routines"],
    kind: "document",
  },
  "academic.exam-routines": {
    id: "academic.exam-routines",
    label: { bn: "একাডেমিক — পরীক্ষার রুটিন", en: "Academic — Exam Routines" },
    path: ["Academic", "Exam-Routines"],
    kind: "document",
  },
  results: {
    id: "results",
    label: { bn: "ফলাফল", en: "Results" },
    path: ["Results"],
    kind: "document",
  },
  "events.posters": {
    id: "events.posters",
    label: { bn: "ইভেন্ট — পোস্টার", en: "Events — Posters" },
    path: ["Events", "Posters"],
    kind: "image",
  },
  gallery: {
    id: "gallery",
    label: { bn: "গ্যালারি", en: "Gallery" },
    path: ["Gallery"],
    kind: "image",
  },
  downloads: {
    id: "downloads",
    label: { bn: "ডাউনলোড", en: "Downloads" },
    path: ["Downloads"],
    kind: "document",
  },
  administration: {
    id: "administration",
    label: { bn: "প্রশাসন", en: "Administration" },
    path: ["Administration"],
    kind: "document",
  },
  "students.documents": {
    id: "students.documents",
    label: { bn: "শিক্ষার্থী — নথিপত্র", en: "Students — Documents" },
    path: ["Students", "Documents"],
    kind: "document",
  },
  "academic.documents": {
    id: "academic.documents",
    label: { bn: "একাডেমিক — নথিপত্র", en: "Academic — Documents" },
    path: ["Academic", "Documents"],
    kind: "document",
  },
}

export const DRIVE_CATEGORY_LIST: DriveCategory[] = DRIVE_CATEGORY_IDS.map(
  (id) => DRIVE_CATEGORIES[id]
)

export function isDriveCategoryId(value: string): value is DriveCategoryId {
  return (DRIVE_CATEGORY_IDS as readonly string[]).includes(value)
}

export type DriveVisibility = "private" | "institutional" | "public"
export type DrivePublicationStatus = "draft" | "published"

/**
 * The metadata record stored by the site. The file bytes live in Google Drive;
 * only these references are stored locally.
 */
export type DriveFileRecord = {
  /** Site record id (stable, used in URLs). */
  id: string
  driveFileId: string
  name: string
  originalName: string | null
  storedName: string | null
  title: string
  mimeType: string
  size: number | null
  category: DriveCategoryId
  folderId: string
  ownerId: string
  ownerName: string
  ownerKind: "admin" | "teacher"
  visibility: DriveVisibility
  publicationStatus: DrivePublicationStatus
  /** Provider URL; public URLs are set only for explicitly published files. */
  sharingUrl: string | null
  webContentLink: string | null
  thumbnailLink: string | null
  publicPermissionId: string | null
  uploadedAt: string
  updatedAt: string
  deletedAt: string | null
}

/** Fields safe to send to the browser. */
export type PublicDriveFile = Omit<DriveFileRecord, "publicPermissionId">

export function toPublicDriveFile(record: DriveFileRecord): PublicDriveFile {
  const safe: Partial<DriveFileRecord> = { ...record }
  delete safe.publicPermissionId
  return safe as PublicDriveFile
}

export type DriveAuditAction =
  | "connect"
  | "disconnect"
  | "upload"
  | "replace"
  | "delete"
  | "publish"
  | "unpublish"
  | "metadata-refresh"

export type DriveAuditEntry = {
  id: string
  action: DriveAuditAction
  actorId: string
  actorName: string
  actorKind: "admin" | "teacher" | "system"
  driveFileId?: string
  recordId?: string
  fileName?: string
  outcome: "success" | "failure"
  detail?: string
  at: string
}

export type DriveConnectionStatus = {
  configured: boolean
  missingConfig: string[]
  connected: boolean
  needsReconnect: boolean
  accountEmail: string | null
  accountName: string | null
  connectedAt: string | null
  lastCheckedAt: string | null
  lastError: string | null
  rootFolderName: string
  maxUploadMb: number
}

export type DriveStorageQuota = {
  limit: number | null
  usage: number | null
  usageInDrive: number | null
} | null

export type DriveDashboardData = {
  connection: DriveConnectionStatus
  storage: DriveStorageQuota
  files: PublicDriveFile[]
  audit: DriveAuditEntry[]
}

export const DRIVE_MAX_UPLOAD_MB_DEFAULT = 20

/** MIME types accepted by the integration (by category kind). */
export const DRIVE_ALLOWED_MIME: Record<DriveCategory["kind"], readonly string[]> = {
  image: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  document: [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "text/plain",
    "text/csv",
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
  ],
  any: [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "text/plain",
    "text/csv",
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
  ],
}

export const DRIVE_EXTENSION_MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  csv: "text/csv",
}

export const NOTICE_ATTACHMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const

export function drivePublicFileUrl(
  fileId: string,
  mimeType: string,
  download = false
): string {
  const encodedId = encodeURIComponent(fileId)
  if (download) {
    return `https://drive.google.com/uc?export=download&id=${encodedId}`
  }
  if (mimeType === "application/pdf") {
    return `https://drive.google.com/file/d/${encodedId}/preview`
  }
  if (mimeType.startsWith("image/")) {
    return `https://drive.google.com/uc?export=view&id=${encodedId}`
  }
  return `https://drive.google.com/file/d/${encodedId}/view`
}

export function formatFileSize(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) return "—"
  if (bytes < 1024) return `${bytes} B`
  const units = ["KB", "MB", "GB", "TB"]
  let value = bytes / 1024
  let index = 0
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index += 1
  }
  return `${value.toFixed(value >= 10 ? 1 : 2).replace(/\.0+$/, "")} ${units[index]}`
}

export function fileKind(mimeType: string): "pdf" | "image" | "document" | "other" {
  if (mimeType === "application/pdf") return "pdf"
  if (mimeType.startsWith("image/")) return "image"
  if (
    mimeType.startsWith("text/") ||
    mimeType.includes("word") ||
    mimeType.includes("sheet") ||
    mimeType.includes("presentation") ||
    mimeType.includes("excel") ||
    mimeType.includes("powerpoint")
  ) {
    return "document"
  }
  return "other"
}
