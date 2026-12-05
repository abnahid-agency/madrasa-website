import "server-only"

import { randomUUID } from "node:crypto"
import { prisma } from "@/lib/prisma"
import {
  DRIVE_CATEGORIES,
  type DriveAuditAction,
  type DriveCategoryId,
  type DriveDashboardData,
  type DriveFileRecord,
  type DriveStorageQuota,
  type DriveVisibility,
  drivePublicFileUrl,
  toPublicDriveFile,
} from "./categories"
import {
  assertCanManageRecord,
  assertCanPublish,
  assertCategoryAllowed,
  assertCanConnect,
  canAccessRecord,
  type DriveActor,
} from "./auth"
import {
  buildConnectionRecord,
  buildAuthorizationUrl,
  createFolder,
  createAnyonePermission,
  deleteDriveFile,
  deletePermission,
  downloadDriveFile,
  driveViewUrl,
  exchangeAuthorizationCode,
  fetchGoogleAccount,
  findFolder,
  getDriveFileMetadata,
  getDriveStorageQuota,
  listFilePermissions,
  updatePermission,
  refreshAccessToken,
  requireDriveConfig,
  revokeGoogleToken,
  uploadDriveFile,
  replaceDriveFileContent,
  DriveIntegrationError,
  DriveNotConnectedError,
  GOOGLE_DRIVE_SCOPES,
} from "./client"
import {
  decryptSecret,
  encryptSecret,
  pkceChallenge,
  randomUrlToken,
} from "./crypto"
import { getDriveConfig } from "./config"
import { validateDriveFile } from "./validate"
import {
  appendAuditEntry,
  findDriveFileRecord,
  getAuditEntries,
  getFolderRegistry,
  getStoredConnection,
  insertDriveFile,
  listDriveFileRecords,
  listPublicDriveFileRecords,
  saveFolderId,
  savePathFolder,
  saveRootFolderId,
  setStoredConnection,
  softDeleteDriveFile,
  updateDriveFile,
  updateStoredConnection,
} from "./store"

/* ------------------------------------------------------------------ */
/* Status                                                              */
/* ------------------------------------------------------------------ */

export async function getDriveConnectionStatus() {
  const config = getDriveConfig()
  const connection = await getStoredConnection()
  return {
    configured: config.configured,
    missingConfig: config.missing,
    connected: Boolean(connection && connection.status === "connected"),
    needsReconnect:
      connection?.status === "reauthorization_required" ||
      connection?.status === "revoked",
    accountEmail: connection?.accountEmail ?? null,
    accountName: connection?.accountName ?? null,
    connectedAt: connection?.connectedAt ?? null,
    lastCheckedAt: connection?.lastCheckedAt ?? null,
    lastError: connection?.lastError ?? null,
    rootFolderName: config.rootFolderName,
    maxUploadMb: Math.round(config.maxUploadBytes / (1024 * 1024)),
  }
}

export function createAuthorizationRequest(origin: string, loginHint?: string): {
  url: string
  state: string
  codeVerifier: string
} {
  const config = requireDriveConfig(origin)
  // PKCE: Google supports S256 for web applications in addition to the client
  // secret. The verifier is stored in an HttpOnly cookie by the start route.
  const codeVerifier = randomUrlToken(48)
  const state = randomUrlToken(24)
  const url = buildAuthorizationUrl({
    clientId: config.clientId,
    redirectUri: config.redirectUri!,
    state,
    codeChallenge: pkceChallenge(codeVerifier),
    loginHint,
  })
  return { url, state, codeVerifier }
}

export async function completeDriveConnection(input: {
  code: string
  codeVerifier: string
  redirectUri: string
  actor: DriveActor
}): Promise<{ accountEmail: string | null }> {
  const config = requireDriveConfig()
  const tokens = await exchangeAuthorizationCode({
    code: input.code,
    codeVerifier: input.codeVerifier,
    redirectUri: input.redirectUri,
    clientId: config.clientId,
    clientSecret: config.clientSecret,
  })
  const account = await fetchGoogleAccount(tokens.access_token)
  const connection = buildConnectionRecord({
    tokens,
    accountEmail: account.email,
    accountName: account.name,
    encryptionKey: config.encryptionKey,
    scopes: GOOGLE_DRIVE_SCOPES as unknown as string[],
  })

  await setStoredConnection(connection)
  await appendAuditEntry({
    action: "connect",
    actorId: input.actor.id,
    actorName: input.actor.name,
    actorKind: input.actor.kind,
    outcome: "success",
    detail: account.email ?? undefined,
  })

  try {
    await reconcilePublishedFilePermissions()
  } catch (error) {
    const message = userMessageOf(error)
    await updateStoredConnection({
      lastError: `Connected, but public preview permissions could not be restored: ${message}`,
    })
    throw new DriveIntegrationError(
      "DRIVE_PUBLIC_PERMISSION_SYNC_FAILED",
      `Google Drive connected, but public preview access could not be restored: ${message}`,
      502
    )
  }

  // Create the managed folder tree immediately so the first upload is fast and
  // the admin can see the structure without waiting. A folder failure does not
  // invalidate the OAuth connection.
  try {
    await ensureFolderTree()
  } catch (error) {
    const message = userMessageOf(error)
    await updateStoredConnection({ lastError: `Connected, but folder setup failed: ${message}` })
    throw new DriveIntegrationError(
      "DRIVE_FOLDER_SETUP_FAILED",
      `Google Drive connected, but the Madrasa folder tree could not be created: ${message}`,
      502
    )
  }

  return { accountEmail: account.email }
}

export async function disconnectDrive(actor: DriveActor): Promise<void> {
  assertCanConnect(actor)
  const config = getDriveConfig()
  const connection = await getStoredConnection()
  if (connection && config.configured) {
    try {
      const refreshToken = decryptSecret(connection.encryptedRefreshToken, config.encryptionKey)
      await revokeGoogleToken(refreshToken)
    } catch {
      // Revocation is best-effort. Clearing the local tokens is what stops
      // this installation from using the account.
    }
  }
  await setStoredConnection(null)
  await appendAuditEntry({
    action: "disconnect",
    actorId: actor.id,
    actorName: actor.name,
    actorKind: actor.kind,
    outcome: "success",
    detail: connection?.accountEmail ?? undefined,
  })
}

export async function getDriveDashboard(actor: DriveActor): Promise<DriveDashboardData> {
  const connection = await getDriveConnectionStatus()
  const all = await listDriveFileRecords()
  const visible = all.filter((record) => canAccessRecord(actor, record))
  const files = visible
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
    .map(toPublicDriveFile)

  const auditEntries = await getAuditEntries(40)
  const recordCategory = new Map(all.map((record) => [record.id, record.category]))
  const audit = auditEntries
    .filter((entry) => {
      if (actor.kind === "teacher") return entry.actorId === actor.id
      if (entry.action === "connect" || entry.action === "disconnect") {
        return actor.canManageConnection
      }
      if (entry.recordId) {
        const category = recordCategory.get(entry.recordId)
        return Boolean(category && actor.allowedCategories.includes(category))
      }
      return actor.isSuperAdmin
    })
    .slice(0, 15)

  let storage: DriveStorageQuota = null
  if (connection.connected) {
    const quota = await getDriveStorageQuota()
    if (quota) {
      storage = {
        limit: numberOrNull(quota.limit),
        usage: numberOrNull(quota.usage),
        usageInDrive: numberOrNull(quota.usageInDrive),
      }
    }
  }

  return {
    connection:
      actor.kind === "teacher"
        ? {
            ...connection,
            accountEmail: null,
            accountName: null,
            lastError: null,
          }
        : connection,
    storage,
    files,
    audit,
  }
}

function numberOrNull(value: string | undefined): number | null {
  if (!value) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/* ------------------------------------------------------------------ */
/* Folder tree                                                         */
/* ------------------------------------------------------------------ */

const folderNames = {
  teachers: "Teachers",
  documents: "Documents",
  students: "Students",
  profiles: "Profiles",
  notices: "Notices",
  academic: "Academic",
  syllabus: "Syllabus",
  classRoutines: "Class-Routines",
  examRoutines: "Exam-Routines",
  results: "Results",
  events: "Events",
  posters: "Posters",
  gallery: "Gallery",
  downloads: "Downloads",
  administration: "Administration",
} as const

export const DRIVE_FOLDER_TREE = {
  root: "Ghuradumbur Madrasa",
  children: [
    { name: folderNames.teachers, children: [{ name: folderNames.profiles }, { name: folderNames.documents }] },
    { name: folderNames.students, children: [{ name: folderNames.documents }] },
    { name: folderNames.notices },
    {
      name: folderNames.academic,
      children: [
        { name: folderNames.documents },
        { name: folderNames.syllabus },
        { name: folderNames.classRoutines },
        { name: folderNames.examRoutines },
      ],
    },
    { name: folderNames.results },
    { name: folderNames.events, children: [{ name: folderNames.posters }] },
    { name: folderNames.gallery },
    { name: folderNames.downloads },
    { name: folderNames.administration },
  ],
} as const

async function folderExists(folderId: string): Promise<boolean> {
  try {
    const metadata = await getDriveFileMetadata(folderId)
    return (
      !metadata.trashed &&
      metadata.mimeType === "application/vnd.google-apps.folder"
    )
  } catch {
    return false
  }
}

let folderTreeQueue: Promise<void> = Promise.resolve()

function withFolderLock<T>(task: () => Promise<T>): Promise<T> {
  const run = folderTreeQueue.then(task)
  folderTreeQueue = run.then(
    () => undefined,
    () => undefined
  )
  return run
}

async function ensureRootFolder(): Promise<string> {
  const config = requireDriveConfig()
  const registry = await getFolderRegistry()
  if (config.rootFolderId) {
    if (await folderExists(config.rootFolderId)) {
      await saveRootFolderId(config.rootFolderId)
      await savePathFolder("", config.rootFolderId)
      return config.rootFolderId
    }
  }
  if (registry.rootId && (await folderExists(registry.rootId))) {
    return registry.rootId
  }
  const existing = await findFolder(config.rootFolderName, "root")
  const id = existing ?? (await createFolder(config.rootFolderName, null))
  await saveRootFolderId(id)
  await savePathFolder("", id)
  return id
}

async function ensureCategoryFolderUnsafe(category: DriveCategoryId): Promise<string> {
  const categoryMeta = DRIVE_CATEGORIES[category]
  const registry = await getFolderRegistry()
  const cached = registry.byCategory[category]
  if (cached && (await folderExists(cached))) return cached

  const rootId = await ensureRootFolder()
  let parentId = rootId
  let pathKey = ""

  for (const segment of categoryMeta.path) {
    pathKey = pathKey ? `${pathKey}/${segment}` : segment
    const currentRegistry = await getFolderRegistry()
    const known = currentRegistry.byPath[pathKey]
    if (known && (await folderExists(known))) {
      parentId = known
      continue
    }
    const found = await findFolder(segment, parentId)
    if (found) {
      parentId = found
    } else {
      parentId = await createFolder(segment, parentId)
    }
    await savePathFolder(pathKey, parentId)
  }

  await saveFolderId(category, pathKey, parentId)
  return parentId
}

export function ensureCategoryFolder(category: DriveCategoryId): Promise<string> {
  return withFolderLock(() => ensureCategoryFolderUnsafe(category))
}

/** Create/verify the complete managed tree. Safe to call repeatedly. */
export async function ensureFolderTree(): Promise<void> {
  await withFolderLock(async () => {
    await ensureRootFolder()
    // Run sequentially so a shared parent (Academic/Teachers/Events) is only
    // created once even on a cold start.
    for (const category of Object.keys(DRIVE_CATEGORIES) as DriveCategoryId[]) {
      await ensureCategoryFolderUnsafe(category)
    }
  })
}

export async function listManagedFolders(): Promise<
  { category: DriveCategoryId; folderId: string }[]
> {
  const registry = await getFolderRegistry()
  return (Object.keys(DRIVE_CATEGORIES) as DriveCategoryId[])
    .filter((category) => Boolean(registry.byCategory[category]))
    .map((category) => ({ category, folderId: registry.byCategory[category]! }))
}

/* ------------------------------------------------------------------ */
/* File operations                                                     */
/* ------------------------------------------------------------------ */

function userMessageOf(error: unknown): string {
  if (error instanceof DriveIntegrationError) return error.userMessage
  if (error instanceof Error && /fetch failed|network/i.test(error.message)) {
    return "The Google Drive service could not be reached. Check the server network connection."
  }
  return "An unexpected error occurred while talking to Google Drive."
}

async function audit(input: {
  actor: DriveActor
  action: DriveAuditAction
  outcome: "success" | "failure"
  record?: DriveFileRecord | null
  recordId?: string
  fileName?: string
  driveFileId?: string
  detail?: string
}): Promise<void> {
  try {
    await appendAuditEntry({
      action: input.action,
      actorId: input.actor.id,
      actorName: input.actor.name,
      actorKind: input.actor.kind,
      outcome: input.outcome,
      recordId: input.record?.id ?? input.recordId,
      fileName: input.record?.name ?? input.fileName,
      driveFileId: input.record?.driveFileId ?? input.driveFileId,
      detail: input.detail,
    })
  } catch {
    // Auditing must never mask the operation result.
  }
}

async function ensureAnyoneReaderPermission(fileId: string): Promise<string> {
  const permissions = await listFilePermissions(fileId)
  const anyone = permissions.find((permission) => permission.type === "anyone")
  if (!anyone) return createAnyonePermission(fileId)
  if (anyone.role !== "reader" || anyone.allowFileDiscovery) {
    await updatePermission(fileId, anyone.id, {
      role: "reader",
      allowFileDiscovery: false,
    })
  }
  return anyone.id
}

async function removeAnyoneReaderPermissions(
  fileId: string,
  knownPermissionId?: string | null
): Promise<void> {
  const permissions = await listFilePermissions(fileId)
  const anyonePermissions = permissions.filter((permission) => permission.type === "anyone")
  if (
    knownPermissionId &&
    !anyonePermissions.some((permission) => permission.id === knownPermissionId)
  ) {
    anyonePermissions.push({ id: knownPermissionId, type: "anyone", role: "reader" })
  }
  for (const permission of anyonePermissions) {
    await deletePermission(fileId, permission.id)
  }
}

export type UploadInput = {
  category: DriveCategoryId
  title?: string
  visibility?: DriveVisibility
  fileName: string
  declaredMime: string
  bytes: Uint8Array
}

export async function uploadFile(
  actor: DriveActor,
  input: UploadInput
): Promise<DriveFileRecord> {
  requireDriveConfig()
  assertCategoryAllowed(actor, input.category)
  if (input.category === "downloads" && input.visibility === "public") {
    throw new DriveIntegrationError(
      "DOWNLOAD_PUBLICATION_MANAGED",
      "Publish download files from Download Management so unpublished documents remain private.",
      400
    )
  }
  if (input.visibility === "public" && !actor.canPublish) {
    throw new DriveIntegrationError(
      "PUBLISH_FORBIDDEN",
      "Only authorized administrators can publish documents publicly.",
      403
    )
  }

  const config = getDriveConfig()
  const connection = await getStoredConnection()
  if (connection?.status === "reauthorization_required" || connection?.status === "revoked") {
    throw new DriveIntegrationError(
      "DRIVE_RECONNECT_REQUIRED",
      "Google Drive authorization is no longer valid. Reconnect Google Drive to upload files.",
      401,
      connection.lastError ?? undefined
    )
  }
  if (!connection || connection.status !== "connected") throw new DriveNotConnectedError()

  const validation = validateDriveFile({
    fileName: input.fileName,
    declaredMime: input.declaredMime,
    size: input.bytes.length,
    bytes: input.bytes,
    category: input.category,
    maxBytes: config.maxUploadBytes,
  })
  if (!validation.ok) {
    await audit({
      actor,
      action: "upload",
      outcome: "failure",
      fileName: input.fileName,
      detail: validation.message,
    })
    throw new DriveIntegrationError("INVALID_FILE", validation.message, 400)
  }

  const folderId = await ensureCategoryFolder(input.category)
  const recordId = randomUUID()

  const isPublic = input.visibility === "public"
  let metadata: Awaited<ReturnType<typeof uploadDriveFile>> | null = null
  let publicPermissionId: string | null = null
  try {
    metadata = await uploadDriveFile({
      name: validation.safeName,
      mimeType: validation.mimeType,
      bytes: input.bytes,
      folderId,
      appProperties: {
        ghdmRecordId: recordId,
        ghdmCategory: input.category,
        ghdmOwner: actor.id,
      },
    })
    if (isPublic) {
      publicPermissionId = await ensureAnyoneReaderPermission(metadata.id)
    }
  } catch (error) {
    if (metadata) await deleteDriveFile(metadata.id).catch(() => undefined)
    await audit({
      actor,
      action: "upload",
      outcome: "failure",
      fileName: validation.safeName,
      detail: userMessageOf(error),
    })
    throw error
  }

  if (!metadata) throw new Error("Google Drive upload returned no file metadata.")
  const visibility: DriveVisibility = isPublic
    ? "public"
    : input.visibility === "private"
      ? "private"
      : "institutional"
  const publicationStatus = isPublic ? "published" : "draft"

  const now = new Date().toISOString()
  const record: DriveFileRecord = {
    id: recordId,
    driveFileId: metadata.id,
    name: metadata.name || validation.safeName,
    originalName: input.fileName,
    storedName: metadata.name || validation.safeName,
    title: (input.title || validation.safeName).trim().slice(0, 200),
    mimeType: metadata.mimeType || validation.mimeType,
    size: metadata.size ? Number(metadata.size) : validation.size,
    category: input.category,
    folderId,
    ownerId: actor.id,
    ownerName: actor.name,
    ownerKind: actor.kind,
    visibility,
    publicationStatus,
    sharingUrl: isPublic
      ? drivePublicFileUrl(metadata.id, metadata.mimeType || validation.mimeType)
      : (metadata.webViewLink ?? driveViewUrl(metadata.id)),
    webContentLink: metadata.webContentLink ?? null,
    thumbnailLink: metadata.thumbnailLink ?? null,
    publicPermissionId,
    uploadedAt: now,
    updatedAt: now,
    deletedAt: null,
  }

  try {
    await insertDriveFile(record)
  } catch (error) {
    // Do not leave an orphaned Drive file if metadata persistence failed.
    await deleteDriveFile(metadata.id).catch(() => undefined)
    await audit({
      actor,
      action: "upload",
      outcome: "failure",
      fileName: validation.safeName,
      driveFileId: metadata.id,
      detail: "Metadata could not be saved.",
    })
    throw new DriveIntegrationError(
      "DRIVE_METADATA_WRITE_FAILED",
      "The file was uploaded but its metadata could not be stored; the upload was rolled back.",
      500,
      error instanceof Error ? error.message : undefined
    )
  }

  await audit({
    actor,
    action: "upload",
    outcome: "success",
    record,
    detail: `${validation.mimeType} · ${validation.size} bytes`,
  })
  return record
}

async function verifyManagedFile(record: DriveFileRecord): Promise<void> {
  let metadata
  try {
    metadata = await getDriveFileMetadata(record.driveFileId)
  } catch (error) {
    if (
      error instanceof DriveIntegrationError &&
      (error.status === 404 || error.code === "DRIVE_PERMISSION_DENIED")
    ) {
      throw new DriveIntegrationError(
        "DRIVE_FILE_MISSING",
        "This file no longer exists in Google Drive, or access was removed.",
        404
      )
    }
    throw error
  }
  if (metadata.trashed) {
    throw new DriveIntegrationError(
      "DRIVE_FILE_TRASHED",
      "This file is in the Google Drive trash.",
      410
    )
  }
  if (!metadata.parents?.includes(record.folderId)) {
    throw new DriveIntegrationError(
      "DRIVE_FILE_OUTSIDE_FOLDER",
      "This file is no longer inside its managed Madrasa folder. Refusing the operation.",
      403
    )
  }
}

export async function replaceFile(
  actor: DriveActor,
  recordId: string,
  input: { fileName: string; declaredMime: string; bytes: Uint8Array }
): Promise<DriveFileRecord> {
  requireDriveConfig()
  const record = await findDriveFileRecord(recordId)
  if (!record) throw new DriveIntegrationError("NOT_FOUND", "File not found.", 404)
  assertCategoryAllowed(actor, record.category)
  assertCanManageRecord(actor, record)

  const config = getDriveConfig()
  const validation = validateDriveFile({
    fileName: input.fileName,
    declaredMime: input.declaredMime,
    size: input.bytes.length,
    bytes: input.bytes,
    category: record.category,
    maxBytes: config.maxUploadBytes,
  })
  if (!validation.ok) {
    throw new DriveIntegrationError("INVALID_FILE", validation.message, 400)
  }

  try {
    await verifyManagedFile(record)
    const metadata = await replaceDriveFileContent({
      fileId: record.driveFileId,
      name: validation.safeName,
      mimeType: validation.mimeType,
      bytes: input.bytes,
    })
    if (record.category === "downloads") {
      await removeAnyoneReaderPermissions(record.driveFileId, record.publicPermissionId)
    }
    const isDownload = record.category === "downloads"
    const isPublishedPublicFile =
      !isDownload && record.visibility === "public" && record.publicationStatus === "published"
    const publicPermissionId =
      isPublishedPublicFile
        ? await ensureAnyoneReaderPermission(record.driveFileId)
        : record.publicPermissionId
    const sharingUrl = isDownload
      ? null
      : isPublishedPublicFile
        ? drivePublicFileUrl(record.driveFileId, metadata.mimeType || validation.mimeType)
        : (metadata.webViewLink ?? record.sharingUrl)
    const updated = await updateDriveFile(record.id, {
      name: metadata.name || validation.safeName,
      originalName: record.originalName,
      storedName: metadata.name || validation.safeName,
      mimeType: metadata.mimeType || validation.mimeType,
      size: metadata.size ? Number(metadata.size) : validation.size,
      sharingUrl,
      webContentLink: metadata.webContentLink ?? null,
      thumbnailLink: metadata.thumbnailLink ?? null,
      publicPermissionId: isDownload ? null : publicPermissionId,
      ...(isDownload && record.visibility === "public"
        ? { visibility: "institutional" as const }
        : {}),
      ...(isDownload ? { publicationStatus: "draft" as const } : {}),
      updatedAt: new Date().toISOString(),
    })
    if (!updated) throw new Error("Record disappeared during replace")
    await audit({ actor, action: "replace", outcome: "success", record: updated })
    return updated
  } catch (error) {
    await audit({
      actor,
      action: "replace",
      outcome: "failure",
      record,
      detail: userMessageOf(error),
    })
    throw error
  }
}

async function markDriveFileDeletedIfUnused(recordId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "DriveFile"
      WHERE "id" = ${recordId}
        AND "deletedAt" IS NULL
      FOR UPDATE
    `
    if (rows.length === 0) {
      throw new DriveIntegrationError("NOT_FOUND", "File not found.", 404)
    }

    const [noticeReferences, downloadReferences] = await Promise.all([
      tx.notice.count({ where: { attachmentFileId: recordId } }),
      tx.downloadDocument.count({ where: { driveFileId: recordId } }),
    ])
    if (noticeReferences || downloadReferences) {
      throw new DriveIntegrationError(
        "FILE_IN_USE",
        "This file is still referenced by content. Remove or replace those references before deleting the media file.",
        409
      )
    }

    await tx.driveFile.update({
      where: { id: recordId },
      data: {
        visibility: "private",
        publicationStatus: "draft",
        sharingUrl: null,
        publicPermissionId: null,
        deletedAt: new Date(),
      },
    })
  })
}

export async function deleteFile(actor: DriveActor, recordId: string): Promise<void> {
  requireDriveConfig()
  const record = await findDriveFileRecord(recordId)
  if (!record) throw new DriveIntegrationError("NOT_FOUND", "File not found.", 404)
  assertCategoryAllowed(actor, record.category)
  assertCanManageRecord(actor, record)

  let markedDeleted = false
  try {
    await verifyManagedFile(record)
    const metadata = await getDriveFileMetadata(record.driveFileId)
    if (metadata.capabilities?.canDelete === false || metadata.ownedByMe === false) {
      throw new DriveIntegrationError(
        "DRIVE_DELETE_FORBIDDEN",
        "Google Drive reports that this installation cannot delete the file. It was left untouched.",
        403
      )
    }
    await markDriveFileDeletedIfUnused(record.id)
    markedDeleted = true
    await deleteDriveFile(record.driveFileId)
  } catch (error) {
    let failure = error
    if (markedDeleted) {
      try {
        await updateDriveFile(record.id, {
          visibility: record.visibility,
          publicationStatus: record.publicationStatus,
          sharingUrl: record.sharingUrl,
          publicPermissionId: record.publicPermissionId,
          deletedAt: null,
        })
      } catch (restoreError) {
        failure = new Error(
          `Google Drive deletion failed (${userMessageOf(error)}), and the media metadata could not be restored (${userMessageOf(restoreError)}).`
        )
      }
    }
    await audit({
      actor,
      action: "delete",
      outcome: "failure",
      record,
      detail: userMessageOf(failure),
    })
    throw failure
  }

  const deleted = await softDeleteDriveFile(record.id)
  await audit({ actor, action: "delete", outcome: "success", record: deleted ?? record })
}

export async function setPublication(
  actor: DriveActor,
  recordId: string,
  publish: boolean
): Promise<DriveFileRecord> {
  requireDriveConfig()
  const record = await findDriveFileRecord(recordId)
  if (!record) throw new DriveIntegrationError("NOT_FOUND", "File not found.", 404)
  assertCanPublish(actor, record)
  if (record.category === "downloads" && publish) {
    throw new DriveIntegrationError(
      "DOWNLOAD_PUBLICATION_MANAGED",
      "Publish download files from Download Management, not the Media Library.",
      400
    )
  }

  try {
    await verifyManagedFile(record)

    if (publish) {
      const publicPermissionId = await ensureAnyoneReaderPermission(record.driveFileId)
      const updated = await updateDriveFile(record.id, {
        visibility: "public",
        publicationStatus: "published",
        publicPermissionId,
        sharingUrl: drivePublicFileUrl(record.driveFileId, record.mimeType),
        updatedAt: new Date().toISOString(),
      })
      if (!updated) {
        throw new Error("Record disappeared during publish")
      }
      await audit({ actor, action: "publish", outcome: "success", record: updated })
      return updated
    }

    // Privacy first: remove public access BEFORE marking the record private.
    // If Google refuses, the record stays published so the UI never claims a
    // file is private while it is still publicly readable.
    if (record.category === "notices") {
      const activeNotice = await prisma.notice.findFirst({
        where: {
          attachmentFileId: record.id,
          status: { in: ["published", "scheduled"] },
        },
        select: { id: true },
      })
      if (activeNotice) {
        throw new DriveIntegrationError(
          "NOTICE_ATTACHMENT_IN_USE",
          "Unpublish or edit the notice before unpublishing its attachment.",
          409
        )
      }
    }
    await removeAnyoneReaderPermissions(record.driveFileId, record.publicPermissionId)

    const updated = await updateDriveFile(record.id, {
      visibility: "institutional",
      publicationStatus: "draft",
      publicPermissionId: null,
      sharingUrl: null,
      updatedAt: new Date().toISOString(),
    })
    if (!updated) throw new Error("Record disappeared during unpublish")
    await audit({ actor, action: "unpublish", outcome: "success", record: updated })
    return updated
  } catch (error) {
    await audit({
      actor,
      action: publish ? "publish" : "unpublish",
      outcome: "failure",
      record,
      detail: userMessageOf(error),
    })
    throw error
  }
}

export async function setNoticeAttachmentPublic(
  actor: DriveActor,
  recordId: string,
  publish: boolean
): Promise<DriveFileRecord> {
  requireDriveConfig()
  const record = await findDriveFileRecord(recordId)
  if (!record) throw new DriveIntegrationError("NOT_FOUND", "File not found.", 404)
  if (record.category !== "notices") {
    throw new DriveIntegrationError(
      "INVALID_NOTICE_ATTACHMENT",
      "Only notice files can be published with a notice.",
      400
    )
  }
  assertCanPublish(actor, record)

  if (publish) {
    if (record.visibility === "private") {
      throw new DriveIntegrationError(
        "PRIVATE_FILE_CANNOT_BE_PUBLISHED",
        "Private files cannot be attached to a public notice. Upload or select an institutional file instead.",
        403
      )
    }
    await verifyManagedFile(record)
    const publicPermissionId = await ensureAnyoneReaderPermission(record.driveFileId)
    const updated = await updateDriveFile(record.id, {
      publicPermissionId,
      sharingUrl: drivePublicFileUrl(record.driveFileId, record.mimeType),
      updatedAt: new Date().toISOString(),
    })
    if (!updated) throw new DriveIntegrationError("NOT_FOUND", "File not found.", 404)
    return updated
  }

  if (record.visibility === "public" && record.publicationStatus === "published") {
    return record
  }
  if (record.publicPermissionId) {
    await deletePermission(record.driveFileId, record.publicPermissionId)
  }
  const updated = await updateDriveFile(record.id, {
    publicPermissionId: null,
    sharingUrl: null,
    updatedAt: new Date().toISOString(),
  })
  if (!updated) throw new DriveIntegrationError("NOT_FOUND", "File not found.", 404)
  return updated
}

export async function updateFileMetadata(
  actor: DriveActor,
  recordId: string,
  input: { title?: string }
): Promise<DriveFileRecord> {
  requireDriveConfig()
  const record = await findDriveFileRecord(recordId)
  if (!record) throw new DriveIntegrationError("NOT_FOUND", "File not found.", 404)
  assertCanManageRecord(actor, record)

  const title = input.title?.trim()
  if (title !== undefined && (!title || title.length > 200)) {
    throw new DriveIntegrationError(
      "INVALID_TITLE",
      "Title must contain between 1 and 200 characters.",
      400
    )
  }
  const updated = await updateDriveFile(record.id, {
    ...(title !== undefined ? { title } : {}),
    updatedAt: new Date().toISOString(),
  })
  if (!updated) throw new DriveIntegrationError("NOT_FOUND", "File not found.", 404)
  await audit({ actor, action: "metadata-refresh", outcome: "success", record: updated })
  return updated
}

async function hasPublishedDownload(recordId: string): Promise<boolean> {
  const now = new Date()
  const record = await prisma.downloadDocument.findFirst({
    where: {
      driveFileId: recordId,
      status: "PUBLISHED",
      publishedAt: { lte: now },
      category: { is: { isActive: true } },
      OR: [
        { classId: null },
        { schoolClass: { is: { isActive: true } } },
      ],
      driveFile: {
        is: { deletedAt: null, visibility: { not: "private" } },
      },
    },
    select: { id: true },
  })
  return Boolean(record)
}

export async function getFileContentResponse(
  actor: DriveActor | null,
  recordId: string,
  options: { download: boolean; range: string | null }
): Promise<{ record: DriveFileRecord; response: Response }> {
  requireDriveConfig()
  const record = await findDriveFileRecord(recordId)
  if (!record) throw new DriveIntegrationError("NOT_FOUND", "File not found.", 404)

  const isPublishedDownload =
    record.category !== "downloads" || await hasPublishedDownload(record.id)
  const isPublic =
    isPublishedDownload &&
    record.visibility === "public" &&
    record.publicationStatus === "published" &&
    Boolean(record.sharingUrl)
  const now = new Date()
  const isPublishedNoticeAttachment =
    record.category === "notices" &&
    record.visibility !== "private" &&
    Boolean(
      await prisma.notice.findFirst({
        where: {
          attachmentFileId: record.id,
          OR: [
            {
              status: "published",
              OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
            },
            { status: "scheduled", publishedAt: { lte: now } },
          ],
        },
        select: { id: true },
      })
    )

  if (!isPublic && !isPublishedNoticeAttachment) {
    if (!actor) {
      throw new DriveIntegrationError("AUTH_REQUIRED", "Please sign in to view this file.", 401)
    }
    if (!canAccessRecord(actor, record)) {
      throw new DriveIntegrationError("FORBIDDEN", "You cannot access this file.", 403)
    }
  }

  const response = await downloadDriveFile(record.driveFileId, options.range)
  if (!response.ok) {
    const message =
      response.status === 404
        ? "This file no longer exists in Google Drive."
        : "Google Drive could not provide the file."
    throw new DriveIntegrationError(
      "DRIVE_DOWNLOAD_FAILED",
      message,
      response.status === 404 ? 404 : 502
    )
  }
  return { record, response }
}

export async function getPublicDriveFileUrl(
  recordId: string,
  download: boolean
): Promise<string | null> {
  const record = await findDriveFileRecord(recordId)
  if (!record) return null
  if (record.category === "downloads") return null

  if (record.visibility === "public" && record.publicationStatus === "published") {
    return drivePublicFileUrl(record.driveFileId, record.mimeType, download)
  }

  if (record.category === "notices") {
    if (record.visibility === "private") return null
    const now = new Date()
    const publishedNotice = await prisma.notice.findFirst({
      where: {
        attachmentFileId: record.id,
        OR: [
          {
            status: "published",
            OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
          },
          { status: "scheduled", publishedAt: { lte: now } },
        ],
      },
      select: { id: true },
    })
    if (!publishedNotice) return null
  } else if (record.visibility !== "public" || record.publicationStatus !== "published") {
    return null
  }

  return drivePublicFileUrl(record.driveFileId, record.mimeType, download)
}

export async function getPublicDocuments(): Promise<
  Array<{
    id: string
    title: string
    name: string
    category: DriveCategoryId
    categoryLabel: string
    mimeType: string
    size: number | null
    uploadedAt: string
    contentUrl: string
    downloadUrl: string
    sharingUrl: string | null
  }>
> {
  const records = (await listPublicDriveFileRecords()).filter(
    (record) => record.category !== "downloads"
  )
  return records.map((record) => ({
    id: record.id,
    title: record.title,
    name: record.name,
    category: record.category,
    categoryLabel: DRIVE_CATEGORIES[record.category].label.bn,
    mimeType: record.mimeType,
    size: record.size,
    uploadedAt: record.uploadedAt,
    contentUrl: drivePublicFileUrl(record.driveFileId, record.mimeType),
    downloadUrl: drivePublicFileUrl(record.driveFileId, record.mimeType, true),
    sharingUrl: drivePublicFileUrl(record.driveFileId, record.mimeType),
  }))
}

async function reconcilePublishedFilePermissions(): Promise<void> {
  const records = await listDriveFileRecords()
  const publishedNoticeFileIds = new Set<string>()
  if (process.env.DATABASE_URL?.trim()) {
    const notices = await prisma.notice.findMany({
      where: {
        attachmentFileId: { not: null },
        status: { in: ["published", "scheduled"] },
      },
      select: { attachmentFileId: true },
    })
    for (const notice of notices) {
      if (notice.attachmentFileId) publishedNoticeFileIds.add(notice.attachmentFileId)
    }
  }

  for (const record of records) {
    if (record.category === "downloads") {
      await removeAnyoneReaderPermissions(record.driveFileId, record.publicPermissionId)
      const needsUpdate =
        record.visibility === "public" ||
        record.publicationStatus === "published" ||
        record.publicPermissionId !== null ||
        record.sharingUrl !== null
      if (needsUpdate) {
        await updateDriveFile(record.id, {
          visibility: record.visibility === "private" ? "private" : "institutional",
          publicationStatus: "draft",
          publicPermissionId: null,
          sharingUrl: null,
          updatedAt: new Date().toISOString(),
        })
      }
      continue
    }

    const isPublicFile =
      record.visibility === "public" && record.publicationStatus === "published"
    const isPublishedNoticeAttachment =
      record.category === "notices" &&
      record.visibility !== "private" && publishedNoticeFileIds.has(record.id)
    if (!isPublicFile && !isPublishedNoticeAttachment) continue

    const permissionId = await ensureAnyoneReaderPermission(record.driveFileId)
    const patch: Partial<DriveFileRecord> = {
      publicPermissionId: permissionId,
    }
    patch.sharingUrl = drivePublicFileUrl(record.driveFileId, record.mimeType)
    if (
      permissionId !== record.publicPermissionId ||
      (patch.sharingUrl !== undefined && patch.sharingUrl !== record.sharingUrl)
    ) {
      await updateDriveFile(record.id, { ...patch, updatedAt: new Date().toISOString() })
    }
  }
}

export async function retryConnection(): Promise<void> {
  // Refresh proactively so the status card gets an accurate answer.
  const connection = await getStoredConnection()
  if (!connection) throw new DriveNotConnectedError()
  if (connection.status !== "connected") {
    throw new DriveIntegrationError(
      "DRIVE_RECONNECT_REQUIRED",
      "Reconnect Google Drive to continue.",
      401
    )
  }
  const config = requireDriveConfig()
  const tokens = await refreshAccessToken({
    refreshToken: decryptSecret(connection.encryptedRefreshToken, config.encryptionKey),
    clientId: config.clientId,
    clientSecret: config.clientSecret,
  })
  await updateStoredConnection({
    encryptedAccessToken: encryptSecret(tokens.access_token, config.encryptionKey),
    accessTokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
    lastCheckedAt: new Date().toISOString(),
    lastError: null,
  })
}
