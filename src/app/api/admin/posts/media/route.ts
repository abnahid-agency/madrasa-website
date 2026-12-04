import { createHash, randomUUID } from "node:crypto"
import sharp from "sharp"
import type { Metadata, OutputInfo } from "sharp"
import { Prisma } from "@prisma/client"
import { getAdminSession } from "@/lib/admin-auth"
import { roleHasPermission } from "@/lib/admin-roles"
import { prisma } from "@/lib/prisma"
import { getImageKitConfig } from "@/lib/imagekit/config"
import {
  assertImageKitMutationRequest,
  ImageKitServiceError,
  imageKitErrorResponse,
} from "@/lib/imagekit/service"

const MAX_FILE_BYTES = 10 * 1024 * 1024
const MIME_FORMATS: Record<string, readonly string[]> = {
  "image/jpeg": ["jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/avif": ["heif", "avif"],
}

type ImageKitUploadResult = {
  fileId: string
  name: string
  filePath: string
  url: string
  fileType: string
  size: number
}

function assertCanManagePosts(
  session: Awaited<ReturnType<typeof getAdminSession>>
): asserts session is NonNullable<Awaited<ReturnType<typeof getAdminSession>>> {
  if (!session || !(session.role === "owner" || roleHasPermission(session.role, "content"))) {
    throw new ImageKitServiceError("FORBIDDEN", "এই কাজের অনুমতি নেই।", 403)
  }
}

function imageKitHeaders(privateKey: string): HeadersInit {
  return {
    Authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}`,
  }
}

async function uploadToImageKit(
  privateKey: string,
  folder: string,
  fileName: string,
  image: Buffer
): Promise<ImageKitUploadResult> {
  const form = new FormData()
  const imageBytes = new Uint8Array(image.byteLength)
  imageBytes.set(image)
  form.set("file", new Blob([imageBytes.buffer], { type: "image/webp" }), fileName)
  form.set("fileName", fileName)
  form.set("folder", folder)
  form.set("useUniqueFileName", "false")
  form.set("overwriteFile", "false")
  form.set("tags", "ghdm,posts")

  const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
    method: "POST",
    headers: imageKitHeaders(privateKey),
    body: form,
    cache: "no-store",
  })
  if (!response.ok) {
    console.error("ImageKit post image upload failed.", { status: response.status })
    throw new ImageKitServiceError("IMAGEKIT_UPLOAD_FAILED", "ছবি ImageKit-এ আপলোড করা যায়নি।", 502)
  }
  const result = (await response.json()) as Partial<ImageKitUploadResult>
  if (
    typeof result.fileId !== "string" ||
    typeof result.name !== "string" ||
    typeof result.filePath !== "string" ||
    typeof result.url !== "string" ||
    result.fileType !== "image" ||
    typeof result.size !== "number"
  ) {
    throw new ImageKitServiceError("IMAGEKIT_UPLOAD_INVALID", "ImageKit-এর ছবির তথ্য যাচাই করা যায়নি।", 502)
  }
  return result as ImageKitUploadResult
}

async function deleteFromImageKit(privateKey: string, fileId: string) {
  const response = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
    headers: imageKitHeaders(privateKey),
    cache: "no-store",
  })
  if (!response.ok && response.status !== 404) {
    throw new Error(`ImageKit cleanup failed (HTTP ${response.status}).`)
  }
}

export async function POST(request: Request) {
  let uploadedFileId: string | null = null
  let privateKey = ""
  let digest: string | null = null
  try {
    await assertImageKitMutationRequest(request)
    const session = await getAdminSession()
    assertCanManagePosts(session)

    const formData = await request.formData()
    const file = formData.get("file")
    if (!(file instanceof File)) {
      throw new ImageKitServiceError("IMAGE_INVALID", "একটি ছবি নির্বাচন করুন।", 400)
    }
    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      throw new ImageKitServiceError("IMAGE_SIZE_INVALID", "ছবির আকার ১০ MB-এর মধ্যে হতে হবে।", 413)
    }
    const formats = MIME_FORMATS[file.type]
    if (!formats) {
      throw new ImageKitServiceError("IMAGE_FORMAT_INVALID", "JPEG, PNG, WebP অথবা AVIF ছবি নির্বাচন করুন।", 400)
    }

    const original = Buffer.from(await file.arrayBuffer())
    let metadata: Metadata
    try {
      metadata = await sharp(original, { failOn: "error", limitInputPixels: 40_000_000 }).metadata()
    } catch {
      throw new ImageKitServiceError("IMAGE_INVALID", "ছবিটি পড়া যায়নি। বৈধ ছবি নির্বাচন করুন।", 400)
    }
    if (!metadata.format || !formats.includes(metadata.format)) {
      throw new ImageKitServiceError("IMAGE_FORMAT_MISMATCH", "ছবির ফাইলের ধরন ও বিষয়বস্তু মিলছে না।", 400)
    }

    let output: { data: Buffer; info: OutputInfo }
    try {
      output = await sharp(original, { failOn: "error", limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true })
    } catch {
      throw new ImageKitServiceError("IMAGE_PROCESSING_FAILED", "ছবিটি WebP-তে রূপান্তর করা যায়নি।", 400)
    }

    digest = createHash("sha256").update(output.data).digest("hex")
    const existing = await prisma.imageKitAsset.findFirst({
      where: { contentHash: digest, deletedAt: null },
    })
    if (existing) {
      return Response.json({
        asset: {
          id: existing.id,
          url: existing.url,
          name: existing.name,
          width: existing.width,
          height: existing.height,
        },
        deduplicated: true,
      })
    }

    const config = getImageKitConfig()
    if (!config.configured) {
      throw new ImageKitServiceError(
        "IMAGEKIT_NOT_CONFIGURED",
        `ImageKit সেটআপ সম্পূর্ণ নয়: ${config.missing.join(", ")}।`,
        503
      )
    }
    privateKey = config.privateKey
    const name = `${digest}.webp`
    const remote = await uploadToImageKit(privateKey, "/madrasa/posts", name, output.data)
    uploadedFileId = remote.fileId
    const returnedUrl = new URL(remote.url)
    const endpoint = new URL(config.urlEndpoint)
    if (
      returnedUrl.origin !== endpoint.origin ||
      remote.fileType !== "image" ||
      !remote.name.endsWith(".webp") ||
      !returnedUrl.pathname.endsWith(remote.filePath) ||
      remote.size <= 0
    ) {
      throw new ImageKitServiceError("IMAGEKIT_URL_INVALID", "ImageKit ছবির তথ্য সঠিক নয়।", 502)
    }

    const assetId = randomUUID()
    const now = new Date()
    const asset = await prisma.imageKitAsset.create({
      data: {
        id: assetId,
        imageKitFileId: remote.fileId,
        name: remote.name,
        filePath: remote.filePath,
        url: remote.url,
        mimeType: "image/webp",
        size: remote.size,
        category: "gallery",
        contentHash: digest,
        width: output.info.width,
        height: output.info.height,
        originalMimeType: file.type,
        originalSize: file.size,
        ownerId: session!.userId,
        ownerName: session!.name,
        uploadedAt: now,
        updatedAt: now,
      },
    })
    uploadedFileId = null
    return Response.json({
      asset: {
        id: asset.id,
        url: asset.url,
        name: asset.name,
        width: asset.width,
        height: asset.height,
      },
      deduplicated: false,
    }, { status: 201 })
  } catch (error) {
    if (
      uploadedFileId &&
      digest &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      try {
        await deleteFromImageKit(privateKey, uploadedFileId)
        uploadedFileId = null
      } catch (cleanupError) {
        console.error("Duplicate post image cleanup failed.", cleanupError)
        uploadedFileId = null
      }
      const existing = await prisma.imageKitAsset.findFirst({ where: { contentHash: digest, deletedAt: null } })
      if (existing) {
        return Response.json({
          asset: { id: existing.id, url: existing.url, name: existing.name },
          deduplicated: true,
        })
      }
    }
    if (uploadedFileId) {
      try {
        await deleteFromImageKit(privateKey, uploadedFileId)
      } catch (cleanupError) {
        console.error("Failed to remove an orphaned ImageKit post image.", cleanupError)
      }
    }
    return imageKitErrorResponse(error)
  }
}
