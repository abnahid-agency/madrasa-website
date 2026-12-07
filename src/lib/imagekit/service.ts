import "server-only"

import { randomUUID } from "node:crypto"
import { getUploadAuthParams } from "@imagekit/next/server"
import { prisma } from "@/lib/prisma"
import type { DriveCategoryId } from "@/lib/drive/categories"
import type { DriveActor } from "@/lib/drive/auth"
import {
  IMAGEKIT_CATEGORY_CONFIG,
  isImageKitImageCategory,
  type ImageKitAsset,
  type ImageKitImageCategory,
  type ImageKitUploadAuthorization,
} from "./categories"
import { getImageKitConfig, getImageKitConfigurationSummary } from "./config"

type UploadRequest = {
  category: string
  fileName: string
  mimeType: string
  size: number
}

type ImageKitFileDetails = {
  fileId: string
  name: string
  filePath: string
  fileType: string
  size: number
  url: string
}

type ImageKitAssetRow = {
  id: string
  imageKitFileId: string
  name: string
  filePath: string
  url: string
  mimeType: string
  size: number
  category: string
  ownerId: string
  ownerName: string
  uploadedAt: Date
  updatedAt: Date
  deletedAt: Date | null
}

export class ImageKitServiceError extends Error {
  constructor(
    readonly code: string,
    readonly userMessage: string,
    readonly status = 400
  ) {
    super(userMessage)
    this.name = "ImageKitServiceError"
  }
}

function requireImageKitConfig() {
  const config = getImageKitConfig()
  if (!config.configured) {
    throw new ImageKitServiceError(
      "IMAGEKIT_NOT_CONFIGURED",
      `ImageKit is not configured. Missing: ${config.missing.join(", ")}.`,
      503
    )
  }
  return config
}

function assertCanManagePublicImages(actor: DriveActor, category: ImageKitImageCategory) {
  if (!actor.allowedCategories.includes(category as DriveCategoryId)) {
    throw new ImageKitServiceError("IMAGEKIT_CATEGORY_FORBIDDEN", "Your role cannot use this image category.", 403)
  }
  if (actor.kind !== "admin" || !actor.canPublish) {
    throw new ImageKitServiceError("IMAGEKIT_PUBLISH_FORBIDDEN", "Only authorized administrators can upload public images.", 403)
  }
}

function extensionMime(fileName: string): string | null {
  const extension = fileName.split(".").pop()?.toLowerCase()
  switch (extension) {
    case "jpg":
    case "jpeg":
      return "image/jpeg"
    case "png":
      return "image/png"
    case "webp":
      return "image/webp"
    case "gif":
      return "image/gif"
    default:
      return null
  }
}

function safeFileName(fileName: string): string {
  const leaf = fileName.split(/[\\/]/).pop()?.trim() ?? ""
  const cleaned = leaf
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[._-]+/, "")
    .slice(0, 120)
  if (!cleaned || !extensionMime(cleaned)) {
    throw new ImageKitServiceError("IMAGEKIT_INVALID_FILE", "Choose a JPG, PNG, WebP or GIF image.", 400)
  }
  return cleaned
}

function validateUploadRequest(input: UploadRequest): {
  category: ImageKitImageCategory
  fileName: string
  mimeType: string
  size: number
} {
  if (!isImageKitImageCategory(input.category)) {
    throw new ImageKitServiceError("IMAGEKIT_CATEGORY_INVALID", "Choose a supported public image category.", 400)
  }
  const categoryConfig = IMAGEKIT_CATEGORY_CONFIG[input.category]
  const fileName = safeFileName(input.fileName)
  const inferredMime = extensionMime(fileName)
  const mimeType = input.mimeType.trim().toLowerCase()
  if (!inferredMime || inferredMime !== mimeType || !categoryConfig.mimeTypes.includes(mimeType)) {
    throw new ImageKitServiceError("IMAGEKIT_INVALID_FILE", "The image type does not match its file extension or category.", 400)
  }
  if (!Number.isSafeInteger(input.size) || input.size <= 0) {
    throw new ImageKitServiceError("IMAGEKIT_INVALID_FILE", "The image is empty or has an invalid size.", 400)
  }
  if (input.size > categoryConfig.maxBytes) {
    throw new ImageKitServiceError(
      "IMAGEKIT_FILE_TOO_LARGE",
      `The image is larger than the ${Math.round(categoryConfig.maxBytes / (1024 * 1024))} MB limit.`,
      413
    )
  }
  return { category: input.category, fileName, mimeType, size: input.size }
}

export function createImageKitUploadAuthorization(
  actor: DriveActor,
  input: UploadRequest
): ImageKitUploadAuthorization {
  const validated = validateUploadRequest(input)
  assertCanManagePublicImages(actor, validated.category)
  const config = requireImageKitConfig()
  const uploadId = randomUUID()
  const expire = Math.floor(Date.now() / 1000) + 5 * 60
  const auth = getUploadAuthParams({
    privateKey: config.privateKey,
    publicKey: config.publicKey,
    token: uploadId,
    expire,
  })

  return {
    ...auth,
    publicKey: config.publicKey,
    uploadId,
    fileName: `${uploadId}-${validated.fileName}`,
    folder: IMAGEKIT_CATEGORY_CONFIG[validated.category].folder,
    maxFileSizeBytes: IMAGEKIT_CATEGORY_CONFIG[validated.category].maxBytes,
    allowedMimeTypes: IMAGEKIT_CATEGORY_CONFIG[validated.category].mimeTypes,
  }
}

function imageKitApiHeaders() {
  const { privateKey } = requireImageKitConfig()
  return {
    Authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}`,
    Accept: "application/json",
  }
}

async function getRemoteFileDetails(fileId: string): Promise<ImageKitFileDetails> {
  const response = await fetch(
    `https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}/details`,
    { headers: imageKitApiHeaders(), cache: "no-store" }
  )
  if (!response.ok) {
    throw new ImageKitServiceError(
      "IMAGEKIT_FILE_VERIFY_FAILED",
      "ImageKit could not verify the uploaded image.",
      response.status === 404 ? 404 : 502
    )
  }
  const details = (await response.json()) as Partial<ImageKitFileDetails>
  if (
    typeof details.fileId !== "string" ||
    typeof details.name !== "string" ||
    typeof details.filePath !== "string" ||
    typeof details.fileType !== "string" ||
    typeof details.size !== "number" ||
    typeof details.url !== "string"
  ) {
    throw new ImageKitServiceError("IMAGEKIT_FILE_VERIFY_FAILED", "ImageKit returned incomplete image metadata.", 502)
  }
  return details as ImageKitFileDetails
}

async function deleteRemoteFile(fileId: string): Promise<void> {
  const response = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
    headers: imageKitApiHeaders(),
    cache: "no-store",
  })
  if (!response.ok && response.status !== 404) {
    throw new ImageKitServiceError("IMAGEKIT_DELETE_FAILED", "ImageKit could not delete this image.", 502)
  }
}

function recordFromRow(row: ImageKitAssetRow): ImageKitAsset {
  return {
    id: row.id,
    imageKitFileId: row.imageKitFileId,
    name: row.name,
    filePath: row.filePath,
    url: row.url,
    mimeType: row.mimeType,
    size: row.size,
    category: row.category as ImageKitImageCategory,
    ownerId: row.ownerId,
    ownerName: row.ownerName,
    uploadedAt: row.uploadedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function listImageKitAssets(actor: DriveActor): Promise<ImageKitAsset[]> {
  const categories = actor.allowedCategories.filter(isImageKitImageCategory)
  if (categories.length === 0) return []
  const rows = await prisma.imageKitAsset.findMany({
    where: {
      category: { in: categories },
      deletedAt: null,
      ...(actor.kind === "teacher" ? { ownerId: actor.id } : {}),
    },
    orderBy: { uploadedAt: "desc" },
  })
  return rows.map(recordFromRow)
}

export async function getImageKitLibraryData(actor: DriveActor) {
  const [status, files] = await Promise.all([
    Promise.resolve(getImageKitConfigurationSummary()),
    listImageKitAssets(actor),
  ])
  return { ...status, files }
}

export async function createImageKitAsset(
  actor: DriveActor,
  input: { category: string; uploadId: string; fileId: string }
): Promise<ImageKitAsset> {
  if (!isImageKitImageCategory(input.category)) {
    throw new ImageKitServiceError("IMAGEKIT_CATEGORY_INVALID", "Choose a supported public image category.", 400)
  }
  const category = input.category
  assertCanManagePublicImages(actor, category)
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.uploadId)) {
    throw new ImageKitServiceError("IMAGEKIT_UPLOAD_INVALID", "The upload authorization is invalid or expired.", 400)
  }
  if (!input.fileId || input.fileId.length > 200) {
    throw new ImageKitServiceError("IMAGEKIT_UPLOAD_INVALID", "ImageKit did not return a valid file ID.", 400)
  }

  const details = await getRemoteFileDetails(input.fileId)
  const categoryConfig = IMAGEKIT_CATEGORY_CONFIG[category]
  const hasExpectedName = details.name.startsWith(`${input.uploadId}-`)
  const hasExpectedFolder = details.filePath.startsWith(`/${categoryConfig.folder}/`)
  if (!hasExpectedName || !hasExpectedFolder || details.fileType !== "image") {
    throw new ImageKitServiceError("IMAGEKIT_UPLOAD_INVALID", "The uploaded file does not match its authorization.", 400)
  }

  const mimeType = extensionMime(details.name.slice(input.uploadId.length + 1))
  if (!mimeType || !categoryConfig.mimeTypes.includes(mimeType) || details.size <= 0) {
    await deleteRemoteFile(input.fileId)
    throw new ImageKitServiceError("IMAGEKIT_INVALID_FILE", "Only supported image files can be stored in this category.", 400)
  }
  if (details.size > categoryConfig.maxBytes) {
    await deleteRemoteFile(input.fileId)
    throw new ImageKitServiceError(
      "IMAGEKIT_FILE_TOO_LARGE",
      `The image is larger than the ${Math.round(categoryConfig.maxBytes / (1024 * 1024))} MB limit.`,
      413
    )
  }

  const config = requireImageKitConfig()
  const url = new URL(details.url)
  const endpoint = new URL(config.urlEndpoint)
  if (url.origin !== endpoint.origin || !url.pathname.endsWith(details.filePath)) {
    await deleteRemoteFile(input.fileId)
    throw new ImageKitServiceError("IMAGEKIT_URL_INVALID", "ImageKit returned an unexpected public URL.", 502)
  }

  const id = randomUUID()
  const now = new Date()
  try {
    const row = await prisma.imageKitAsset.create({
      data: {
        id,
        imageKitFileId: details.fileId,
        name: details.name.slice(input.uploadId.length + 1),
        filePath: details.filePath,
        url: details.url,
        mimeType,
        size: details.size,
        category,
        ownerId: actor.id,
        ownerName: actor.name,
        uploadedAt: now,
        updatedAt: now,
      },
    })
    return recordFromRow(row)
  } catch {
    try {
      await deleteRemoteFile(details.fileId)
    } catch {
      console.error("[imagekit] metadata write failed and remote cleanup failed")
    }
    throw new ImageKitServiceError(
      "IMAGEKIT_METADATA_WRITE_FAILED",
      "ImageKit uploaded the image, but its metadata could not be saved. The upload was rolled back.",
      500
    )
  }
}

export async function deleteImageKitAsset(actor: DriveActor, id: string): Promise<void> {
  const row = await prisma.imageKitAsset.findUnique({ where: { id } })
  if (!row || row.deletedAt) {
    throw new ImageKitServiceError("IMAGEKIT_FILE_NOT_FOUND", "Image not found.", 404)
  }
  if (!isImageKitImageCategory(row.category) || !actor.allowedCategories.includes(row.category as DriveCategoryId)) {
    throw new ImageKitServiceError("IMAGEKIT_CATEGORY_FORBIDDEN", "Your role cannot manage this image.", 403)
  }
  if (actor.kind !== "admin" || (!actor.isSuperAdmin && row.ownerId !== actor.id)) {
    throw new ImageKitServiceError("IMAGEKIT_FORBIDDEN", "Only the uploader or a super admin can delete this image.", 403)
  }
  const [teacherReferences, administrativeProfileReferences, boardMemberReferences, postFeaturedReferences, postGalleryReferences] = await Promise.all([
    prisma.teacher.count({
      where: { photoKey: row.id, photoProvider: "imagekit" },
    }),
    prisma.administrativeProfile.count({ where: { photoAssetId: row.id } }),
    prisma.governingBoardMember.count({ where: { photoAssetId: row.id } }),
    prisma.post.count({
      where: { OR: [{ featuredAssetId: row.id }, { featuredImageUrl: row.url }] },
    }),
    prisma.postImage.count({
      where: { OR: [{ assetId: row.id }, { url: row.url }] },
    }),
  ])
  if (
    teacherReferences > 0 ||
    administrativeProfileReferences > 0 ||
    boardMemberReferences > 0 ||
    postFeaturedReferences > 0 ||
    postGalleryReferences > 0
  ) {
    throw new ImageKitServiceError("IMAGEKIT_FILE_IN_USE", "Remove this image from all published content before deleting it.", 409)
  }

  await deleteRemoteFile(row.imageKitFileId)
  await prisma.imageKitAsset.update({
    where: { id },
    data: { deletedAt: new Date(), updatedAt: new Date(), contentHash: null },
  })
}

export async function findImageKitAsset(id: string): Promise<ImageKitAsset | null> {
  const row = await prisma.imageKitAsset.findFirst({ where: { id, deletedAt: null } })
  return row ? recordFromRow(row) : null
}

export async function assertImageKitMutationRequest(request: Request, limit = 20): Promise<void> {
  const origin = request.headers.get("origin")
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  if (!origin || !host) {
    throw new ImageKitServiceError("CSRF_ORIGIN_INVALID", "The request origin could not be verified.", 403)
  }
  try {
    if (new URL(origin).host !== host) {
      throw new ImageKitServiceError("CSRF_ORIGIN_MISMATCH", "The request origin does not match this site.", 403)
    }
  } catch (error) {
    if (error instanceof ImageKitServiceError) throw error
    throw new ImageKitServiceError("CSRF_ORIGIN_INVALID", "Invalid request origin.", 403)
  }

  const now = Date.now()
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
  const state = uploadWindows.get(ip)
  if (!state || state.resetAt <= now) {
    uploadWindows.set(ip, { count: 1, resetAt: now + 60_000 })
    return
  }
  if (state.count >= limit) {
    throw new ImageKitServiceError("IMAGEKIT_RATE_LIMITED", "Too many image requests. Wait a moment and try again.", 429)
  }
  state.count += 1
}

type UploadWindow = { count: number; resetAt: number }
const uploadWindows = new Map<string, UploadWindow>()

export function imageKitErrorResponse(error: unknown): Response {
  if (error instanceof ImageKitServiceError) {
    return Response.json(
      { ok: false, code: error.code, error: error.userMessage },
      { status: error.status }
    )
  }
  console.error("[imagekit] unexpected server error")
  return Response.json(
    { ok: false, code: "IMAGEKIT_UNEXPECTED", error: "An unexpected server error occurred." },
    { status: 500 }
  )
}
