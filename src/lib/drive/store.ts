import "server-only"

import { randomUUID } from "node:crypto"
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises"
import path from "node:path"
import { PrismaClient } from "@prisma/client"
import type {
  DriveAuditEntry,
  DriveCategoryId,
  DriveFileRecord,
  DrivePublicationStatus,
  DriveVisibility,
} from "./categories"

export type StoredConnection = {
  status: "connected" | "reauthorization_required" | "revoked"
  encryptedRefreshToken: string
  encryptedAccessToken: string | null
  accessTokenExpiresAt: string | null
  scopes: string[]
  accountEmail: string | null
  accountName: string | null
  connectedAt: string
  lastCheckedAt: string | null
  lastError: string | null
  rootFolderId?: string | null
}

type FolderRegistry = {
  rootId: string | null
  byCategory: Partial<Record<DriveCategoryId, string>>
  byPath: Record<string, string>
}

export type DriveStoreState = {
  version: 1
  connection: StoredConnection | null
  folders: FolderRegistry
  files: DriveFileRecord[]
  audit: DriveAuditEntry[]
}

const STORE_PATH = path.join(process.cwd(), ".data", "drive-store.json")
const MAX_AUDIT_ENTRIES = 500
const postgresEnabled = Boolean(process.env.DATABASE_URL?.trim())

const globalForPrisma = globalThis as typeof globalThis & { ghdmPrisma?: PrismaClient }
const prisma =
  postgresEnabled
    ? (globalForPrisma.ghdmPrisma ?? new PrismaClient())
    : null
if (prisma) globalForPrisma.ghdmPrisma = prisma

function emptyState(): DriveStoreState {
  return {
    version: 1,
    connection: null,
    folders: { rootId: null, byCategory: {}, byPath: {} },
    files: [],
    audit: [],
  }
}

async function loadFile(): Promise<DriveStoreState> {
  try {
    const text = await readFile(STORE_PATH, "utf8")
    const raw = JSON.parse(text) as Partial<DriveStoreState>
    return {
      version: 1,
      connection: raw.connection ?? null,
      folders: {
        rootId: raw.folders?.rootId ?? null,
        byCategory: raw.folders?.byCategory ?? {},
        byPath: raw.folders?.byPath ?? {},
      },
      files: Array.isArray(raw.files)
        ? raw.files.map((file) => ({
            ...file,
            originalName: file.originalName ?? file.name ?? null,
            storedName: file.storedName ?? file.name ?? null,
          })) as DriveFileRecord[]
        : [],
      audit: Array.isArray(raw.audit) ? raw.audit : [],
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyState()
    throw new Error("The Drive metadata store could not be read.")
  }
}

async function persistFile(state: DriveStoreState): Promise<void> {
  await mkdir(path.dirname(STORE_PATH), { recursive: true })
  const temp = `${STORE_PATH}.${randomUUID()}.tmp`
  await writeFile(temp, JSON.stringify(state, null, 2), "utf8")
  try {
    await rename(temp, STORE_PATH)
  } catch {
    await unlink(STORE_PATH).catch(() => undefined)
    await rename(temp, STORE_PATH)
  }
}

let mutationQueue: Promise<unknown> = Promise.resolve()

export function mutateDriveStore<T>(
  mutator: (state: DriveStoreState) => T | Promise<T>
): Promise<T> {
  if (prisma) {
    const run = mutationQueue.then(async () => mutator(await readDriveStore()))
    mutationQueue = run.catch(() => undefined)
    return run
  }
  const run = mutationQueue.then(async () => {
    const state = await loadFile()
    const result = await mutator(state)
    state.audit = state.audit.slice(-MAX_AUDIT_ENTRIES)
    await persistFile(state)
    return result
  })
  mutationQueue = run.catch(() => undefined)
  return run
}

function connectionFromDb(row: {
  status: string
  encryptedRefreshToken: string
  encryptedAccessToken: string | null
  accessTokenExpiresAt: Date | null
  scopes: unknown
  accountEmail: string | null
  accountName: string | null
  connectedAt: Date
  lastCheckedAt: Date | null
  lastError: string | null
  rootFolderId: string | null
}): StoredConnection {
  return {
    status:
      row.status === "connected"
        ? "connected"
        : row.status === "revoked"
          ? "reauthorization_required"
          : "reauthorization_required",
    encryptedRefreshToken: row.encryptedRefreshToken,
    encryptedAccessToken: row.encryptedAccessToken,
    accessTokenExpiresAt: row.accessTokenExpiresAt?.toISOString() ?? null,
    scopes: Array.isArray(row.scopes) ? (row.scopes as string[]) : [],
    accountEmail: row.accountEmail,
    accountName: row.accountName,
    connectedAt: row.connectedAt.toISOString(),
    lastCheckedAt: row.lastCheckedAt?.toISOString() ?? null,
    lastError: row.lastError,
    rootFolderId: row.rootFolderId,
  }
}

type DriveFileDbRow = {
  id: string
  driveFileId: string
  name: string
  originalName: string | null
  storedName: string | null
  title: string
  mimeType: string
  size: number | null
  category: string
  folderId: string
  ownerId: string
  ownerName: string
  ownerKind: string
  visibility: string
  publicationStatus: string
  sharingUrl: string | null
  webContentLink: string | null
  thumbnailLink: string | null
  publicPermissionId: string | null
  uploadedAt: Date
  updatedAt: Date
  deletedAt: Date | null
}

function fileFromDb(row: DriveFileDbRow): DriveFileRecord {
  return {
    id: row.id,
    driveFileId: row.driveFileId,
    name: row.name,
    originalName: row.originalName ?? null,
    storedName: row.storedName ?? null,
    title: row.title,
    mimeType: row.mimeType,
    size: row.size,
    category: row.category as DriveCategoryId,
    folderId: row.folderId,
    ownerId: row.ownerId,
    ownerName: row.ownerName,
    ownerKind: row.ownerKind as "admin" | "teacher",
    visibility: row.visibility as DriveVisibility,
    publicationStatus: row.publicationStatus as DrivePublicationStatus,
    sharingUrl: row.sharingUrl,
    webContentLink: row.webContentLink,
    thumbnailLink: row.thumbnailLink,
    publicPermissionId: row.publicPermissionId,
    uploadedAt: row.uploadedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt?.toISOString() ?? null,
  }
}

export async function readDriveStore(): Promise<DriveStoreState> {
  await mutationQueue.catch(() => undefined)
  if (!prisma) return loadFile()

  const [connectionRow, folderRows, fileRows, auditRows] = await Promise.all([
    prisma.driveConnection.findUnique({ where: { id: "institutional" } }),
    prisma.driveFolder.findMany(),
    prisma.driveFile.findMany({ where: { deletedAt: null }, orderBy: { uploadedAt: "desc" } }),
    prisma.driveAudit.findMany({ orderBy: { at: "desc" }, take: MAX_AUDIT_ENTRIES }),
  ])
  const folders: FolderRegistry = { rootId: null, byCategory: {}, byPath: {} }
  for (const row of folderRows) {
    if (row.key === "__root__") folders.rootId = row.folderId
    else if (row.category) folders.byCategory[row.category as DriveCategoryId] = row.folderId
    else folders.byPath[row.key] = row.folderId
  }
  return {
    version: 1,
    connection: connectionRow ? connectionFromDb(connectionRow) : null,
    folders,
    files: fileRows.map(fileFromDb),
    audit: auditRows.map((row) => ({
      id: row.id,
      action: row.action as DriveAuditEntry["action"],
      actorId: row.actorId,
      actorName: row.actorName,
      actorKind: row.actorKind as DriveAuditEntry["actorKind"],
      driveFileId: row.driveFileId ?? undefined,
      recordId: row.recordId ?? undefined,
      fileName: row.fileName ?? undefined,
      outcome: row.outcome as "success" | "failure",
      detail: row.detail ?? undefined,
      at: row.at.toISOString(),
    })),
  }
}

export async function getStoredConnection(): Promise<StoredConnection | null> {
  return (await readDriveStore()).connection
}

export async function setStoredConnection(connection: StoredConnection | null): Promise<void> {
  if (!prisma) {
    await mutateDriveStore((state) => { state.connection = connection })
    return
  }
  if (!connection) {
    await prisma.driveConnection.deleteMany({ where: { id: "institutional" } })
    return
  }
  await prisma.driveConnection.upsert({
    where: { id: "institutional" },
    create: {
      id: "institutional",
      status: connection.status,
      encryptedRefreshToken: connection.encryptedRefreshToken,
      encryptedAccessToken: connection.encryptedAccessToken,
      accessTokenExpiresAt: connection.accessTokenExpiresAt ? new Date(connection.accessTokenExpiresAt) : null,
      scopes: connection.scopes,
      accountEmail: connection.accountEmail,
      accountName: connection.accountName,
      connectedAt: new Date(connection.connectedAt),
      lastCheckedAt: connection.lastCheckedAt ? new Date(connection.lastCheckedAt) : null,
      lastError: connection.lastError,
      rootFolderId: connection.rootFolderId ?? null,
    },
    update: {
      status: connection.status,
      encryptedRefreshToken: connection.encryptedRefreshToken,
      encryptedAccessToken: connection.encryptedAccessToken,
      accessTokenExpiresAt: connection.accessTokenExpiresAt ? new Date(connection.accessTokenExpiresAt) : null,
      scopes: connection.scopes,
      accountEmail: connection.accountEmail,
      accountName: connection.accountName,
      connectedAt: new Date(connection.connectedAt),
      lastCheckedAt: connection.lastCheckedAt ? new Date(connection.lastCheckedAt) : null,
      lastError: connection.lastError,
      rootFolderId: connection.rootFolderId ?? null,
    },
  })
}

export async function updateStoredConnection(patch: Partial<StoredConnection>): Promise<void> {
  const current = await getStoredConnection()
  if (current) await setStoredConnection({ ...current, ...patch })
}

async function saveFolder(key: string, folderId: string, category?: string): Promise<void> {
  if (!prisma) {
    await mutateDriveStore((state) => {
      if (key === "__root__") state.folders.rootId = folderId
      else if (category) state.folders.byCategory[category as DriveCategoryId] = folderId
      else state.folders.byPath[key] = folderId
    })
    return
  }
  await prisma.driveFolder.upsert({
    where: { key },
    create: { key, category: category ?? null, folderId },
    update: { category: category ?? null, folderId },
  })
}

export async function saveFolderId(category: DriveCategoryId, pathKey: string, folderId: string): Promise<void> {
  await saveFolder(pathKey, folderId)
  await saveFolder(`category:${category}`, folderId, category)
}

export async function savePathFolder(pathKey: string, folderId: string): Promise<void> {
  await saveFolder(pathKey || "__root__", folderId)
}

export async function saveRootFolderId(folderId: string): Promise<void> {
  await saveFolder("__root__", folderId)
  await updateStoredConnection({ rootFolderId: folderId })
}

export async function getFolderRegistry(): Promise<FolderRegistry> {
  return (await readDriveStore()).folders
}

export async function insertDriveFile(record: DriveFileRecord): Promise<void> {
  if (!prisma) {
    await mutateDriveStore((state) => { state.files.unshift(record) })
    return
  }
  await prisma.driveFile.create({
    data: {
      id: record.id,
      driveFileId: record.driveFileId,
      name: record.name,
      originalName: record.originalName,
      storedName: record.storedName,
      title: record.title,
      mimeType: record.mimeType,
      size: record.size,
      category: record.category,
      folderId: record.folderId,
      ownerId: record.ownerId,
      ownerName: record.ownerName,
      ownerKind: record.ownerKind,
      visibility: record.visibility,
      publicationStatus: record.publicationStatus,
      sharingUrl: record.sharingUrl,
      webContentLink: record.webContentLink,
      thumbnailLink: record.thumbnailLink,
      publicPermissionId: record.publicPermissionId,
      uploadedAt: new Date(record.uploadedAt),
      updatedAt: new Date(record.updatedAt),
      deletedAt: record.deletedAt ? new Date(record.deletedAt) : null,
    },
  })
}

export async function updateDriveFile(id: string, patch: Partial<DriveFileRecord>): Promise<DriveFileRecord | null> {
  if (!prisma) {
    return mutateDriveStore((state) => {
      const index = state.files.findIndex((file) => file.id === id)
      if (index < 0) return null
      const next = { ...state.files[index], ...patch, id }
      state.files[index] = next
      return next
    })
  }
  const current = await prisma.driveFile.findUnique({ where: { id } })
  if (!current) return null
  const row = await prisma.driveFile.update({
    where: { id },
    data: {
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.originalName !== undefined ? { originalName: patch.originalName } : {}),
      ...(patch.storedName !== undefined ? { storedName: patch.storedName } : {}),
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.mimeType !== undefined ? { mimeType: patch.mimeType } : {}),
      ...(patch.size !== undefined ? { size: patch.size } : {}),
      ...(patch.visibility !== undefined ? { visibility: patch.visibility } : {}),
      ...(patch.publicationStatus !== undefined ? { publicationStatus: patch.publicationStatus } : {}),
      ...(patch.sharingUrl !== undefined ? { sharingUrl: patch.sharingUrl } : {}),
      ...(patch.webContentLink !== undefined ? { webContentLink: patch.webContentLink } : {}),
      ...(patch.thumbnailLink !== undefined ? { thumbnailLink: patch.thumbnailLink } : {}),
      ...(patch.publicPermissionId !== undefined ? { publicPermissionId: patch.publicPermissionId } : {}),
      ...(patch.deletedAt !== undefined ? { deletedAt: patch.deletedAt ? new Date(patch.deletedAt) : null } : {}),
      updatedAt: patch.updatedAt ? new Date(patch.updatedAt) : new Date(),
    },
  })
  return fileFromDb(row)
}

export async function softDeleteDriveFile(id: string, patch: Partial<DriveFileRecord> = {}): Promise<DriveFileRecord | null> {
  const now = new Date().toISOString()
  return updateDriveFile(id, {
    ...patch,
    visibility: "private",
    publicationStatus: "draft",
    sharingUrl: null,
    publicPermissionId: null,
    deletedAt: now,
    updatedAt: now,
  })
}

export async function listDriveFileRecords(): Promise<DriveFileRecord[]> {
  return (await readDriveStore()).files
}

export async function findDriveFileRecord(id: string): Promise<DriveFileRecord | null> {
  return (await readDriveStore()).files.find((file) => file.id === id && !file.deletedAt) ?? null
}

export async function findDriveFileByDriveId(driveFileId: string): Promise<DriveFileRecord | null> {
  return (await readDriveStore()).files.find((file) => file.driveFileId === driveFileId && !file.deletedAt) ?? null
}

export async function listPublicDriveFileRecords(): Promise<DriveFileRecord[]> {
  return (await readDriveStore()).files
    .filter((file) => file.visibility === "public" && file.publicationStatus === "published" && Boolean(file.sharingUrl))
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
}

export async function getAuditEntries(limit = 12): Promise<DriveAuditEntry[]> {
  return (await readDriveStore()).audit.slice(0, limit)
}

export async function appendAuditEntry(entry: Omit<DriveAuditEntry, "id" | "at">): Promise<void> {
  if (!prisma) {
    await mutateDriveStore((state) => {
      state.audit.push({ ...entry, id: randomUUID(), at: new Date().toISOString() })
      state.audit = state.audit.slice(-MAX_AUDIT_ENTRIES)
    })
    return
  }
  await prisma.driveAudit.create({
    data: {
      id: randomUUID(),
      action: entry.action,
      actorId: entry.actorId,
      actorName: entry.actorName,
      actorKind: entry.actorKind,
      driveFileId: entry.driveFileId ?? null,
      recordId: entry.recordId ?? null,
      fileName: entry.fileName ?? null,
      outcome: entry.outcome,
      detail: entry.detail ?? null,
      at: new Date(),
    },
  })
}

export type { DrivePublicationStatus, DriveVisibility }
