import "server-only"

import { del, put } from "@vercel/blob"
import sharp, { type Metadata } from "sharp"
import { randomUUID } from "node:crypto"
import { prisma } from "@/lib/prisma"

export const PUBLIC_MEDIA_CATEGORIES = [
  "homepage.slider",
  "homepage.banner",
  "teachers.profiles",
  "gallery",
  "events.posters",
  "institution.logo",
] as const

export type PublicMediaCategory = (typeof PUBLIC_MEDIA_CATEGORIES)[number]

const MAX_BYTES = 10 * 1024 * 1024
const PUBLIC_BLOB_ORIGIN = "https://1sikufl2xa7fp7bw.public.blob.vercel-storage.com"

export class BlobMediaError extends Error {
  constructor(readonly code: string, message: string, readonly status = 400) {
    super(message)
    this.name = "BlobMediaError"
  }
}

function assertConfigured() {
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    throw new BlobMediaError("BLOB_NOT_CONFIGURED", "Vercel Blob is not configured.", 503)
  }
}

function safeName(name: string) {
  const leaf = name.split(/[\\/]/).pop()?.trim() ?? "image"
  const cleaned = leaf.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_").replace(/^[._-]+/, "").slice(0, 80)
  return cleaned || "image"
}

function categoryPath(category: PublicMediaCategory) {
  return category.split(".").join("/")
}

export function isPublicMediaCategory(value: string): value is PublicMediaCategory {
  return (PUBLIC_MEDIA_CATEGORIES as readonly string[]).includes(value)
}

export async function uploadPublicBlobAsset(input: {
  file: File | Buffer
  originalName: string
  category: PublicMediaCategory
  uploadedById: string
  altText?: string
}) {
  assertConfigured()
  const original = input.file instanceof Buffer ? input.file : Buffer.from(await (input.file as File).arrayBuffer())
  if (original.length === 0 || original.length > MAX_BYTES) {
    throw new BlobMediaError("BLOB_FILE_SIZE_INVALID", "The image must be between 1 byte and 10 MB.", 413)
  }

  let metadata: Metadata
  try {
    metadata = await sharp(original, { failOn: "error", limitInputPixels: 40_000_000 }).metadata()
  } catch {
    throw new BlobMediaError("BLOB_IMAGE_INVALID", "Choose a valid image file.")
  }
  if (!metadata.format || !["jpeg", "png", "webp", "gif", "avif"].includes(metadata.format)) {
    throw new BlobMediaError("BLOB_IMAGE_FORMAT_INVALID", "Only JPEG, PNG, WebP, GIF, and AVIF images are supported.")
  }

  const output = await sharp(original, { failOn: "error", limitInputPixels: 40_000_000 })
    .rotate()
    .resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer({ resolveWithObject: true })
  const pathname = `madrasa/${categoryPath(input.category)}/${randomUUID()}-${safeName(input.originalName).replace(/\.[^.]+$/, "")}.webp`

  let blob: Awaited<ReturnType<typeof put>> | null = null
  try {
    blob = await put(pathname, output.data, {
      access: "public",
      addRandomSuffix: false,
      contentType: "image/webp",
      cacheControlMaxAge: 31536000,
    })
    const url = new URL(blob.url)
    if (url.origin !== PUBLIC_BLOB_ORIGIN) throw new BlobMediaError("BLOB_URL_INVALID", "Blob returned an unexpected public URL.", 502)
    return await prisma.mediaAsset.create({
      data: {
        storageKey: pathname,
        provider: "vercel-blob",
        storagePath: pathname,
        url: blob.url,
        mimeType: "image/webp",
        sizeBytes: output.info.size,
        originalName: input.originalName.slice(0, 200),
        category: input.category,
        width: output.info.width,
        height: output.info.height,
        altText: input.altText?.trim() || null,
        uploadedById: input.uploadedById,
      },
    })
  } catch (error) {
    if (blob) await del(blob.url).catch(() => undefined)
    if (error instanceof BlobMediaError) throw error
    throw new BlobMediaError("BLOB_METADATA_WRITE_FAILED", "The image uploaded but its metadata could not be saved.", 500)
  }
}

export async function deletePublicBlobAsset(asset: { provider: string; url: string }) {
  if (asset.provider !== "vercel-blob") return
  const url = new URL(asset.url)
  if (url.origin !== PUBLIC_BLOB_ORIGIN) throw new BlobMediaError("BLOB_URL_INVALID", "The stored Blob URL is invalid.", 400)
  await del(asset.url)
}
