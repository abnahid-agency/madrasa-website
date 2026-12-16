import { NextResponse } from "next/server"
import { assertCategoryAllowed, canAccessRecord, requireDriveActor } from "@/lib/drive/auth"
import {
  DRIVE_ALLOWED_MIME,
  DRIVE_CATEGORIES,
  isDriveCategoryId,
  NOTICE_ATTACHMENT_MIME_TYPES,
  toPublicDriveFile,
  type DriveCategoryId,
  type PublicDriveFile,
  type DriveVisibility,
} from "@/lib/drive/categories"
import { getDriveConfig } from "@/lib/drive/config"
import {
  assertSameOrigin,
  assertUploadRateLimit,
  assertUploadSize,
  errorResponse,
} from "@/lib/drive/http"
import { DriveIntegrationError } from "@/lib/drive/client"
import { getDriveConnectionStatus, uploadFile } from "@/lib/drive/service"
import { listDriveFileRecords } from "@/lib/drive/store"

/** List selectable Drive files for an authorized category editor. */
export async function GET(request: Request) {
  try {
    const actor = await requireDriveActor()
    const requestedCategory = new URL(request.url).searchParams.get("category") ?? "notices"
    if (!isDriveCategoryId(requestedCategory)) {
      throw new DriveIntegrationError("CATEGORY_REQUIRED", "Choose a valid file category.", 400)
    }
    const category: DriveCategoryId = requestedCategory
    assertCategoryAllowed(actor, category)
    const allowedMimeTypes =
      category === "notices"
        ? NOTICE_ATTACHMENT_MIME_TYPES
        : DRIVE_ALLOWED_MIME[DRIVE_CATEGORIES[category].kind]

    const files: PublicDriveFile[] = (await listDriveFileRecords())
      .filter(
        (record) =>
          canAccessRecord(actor, record) &&
          record.category === category &&
          allowedMimeTypes.includes(record.mimeType)
      )
      .map(toPublicDriveFile)

    const connection = await getDriveConnectionStatus()
    return NextResponse.json({ ok: true, files, maxUploadMb: connection.maxUploadMb })
  } catch (error) {
    return errorResponse(error)
  }
}

/**
 * Upload one file to the category folder in Google Drive.
 * Auth, category permission, MIME/extension/magic-byte validation and size
 * limits are all enforced here on the server.
 */
export async function POST(request: Request) {
  try {
    const actor = await requireDriveActor()
    assertSameOrigin(request)
    await assertUploadRateLimit(request)

    const config = getDriveConfig()
    assertUploadSize(request, config.maxUploadBytes)

    const form = await request.formData()
    const file = form.get("file")
    if (!(file instanceof File)) {
      throw new DriveIntegrationError("FILE_REQUIRED", "Choose a file to upload.", 400)
    }
    const categoryValue = String(form.get("category") ?? "")
    if (!isDriveCategoryId(categoryValue)) {
      throw new DriveIntegrationError("CATEGORY_REQUIRED", "Choose a valid file category.", 400)
    }
    const category: DriveCategoryId = categoryValue
    const visibilityValue = String(form.get("visibility") ?? "institutional")
    if (!["public", "private", "institutional"].includes(visibilityValue)) {
      throw new DriveIntegrationError("INVALID_VISIBILITY", "Choose a valid file visibility.", 400)
    }
    if (visibilityValue === "public" && !actor.canPublish) {
      throw new DriveIntegrationError(
        "PUBLISH_FORBIDDEN",
        "Only authorized administrators can publish documents publicly.",
        403
      )
    }
    const visibility = visibilityValue as DriveVisibility
    const title = String(form.get("title") ?? "").trim()

    const bytes = new Uint8Array(await file.arrayBuffer())
    const record = await uploadFile(actor, {
      category,
      title: title || undefined,
      visibility,
      fileName: file.name,
      declaredMime: file.type,
      bytes,
    })

    return NextResponse.json({ ok: true, file: toPublicDriveFile(record) }, { status: 201 })
  } catch (error) {
    return errorResponse(error)
  }
}
