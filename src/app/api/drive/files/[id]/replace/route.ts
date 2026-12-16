import { NextResponse } from "next/server"
import { requireDriveActor } from "@/lib/drive/auth"
import { toPublicDriveFile } from "@/lib/drive/categories"
import { getDriveConfig } from "@/lib/drive/config"
import { DriveIntegrationError } from "@/lib/drive/client"
import {
  assertSameOrigin,
  assertUploadRateLimit,
  assertUploadSize,
  errorResponse,
} from "@/lib/drive/http"
import { replaceFile } from "@/lib/drive/service"

/** Replace the bytes of an existing file while keeping its Drive id/link. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireDriveActor()
    assertSameOrigin(request)
    await assertUploadRateLimit(request)
    const { id } = await params

    const config = getDriveConfig()
    assertUploadSize(request, config.maxUploadBytes)

    const form = await request.formData()
    const file = form.get("file")
    if (!(file instanceof File)) {
      throw new DriveIntegrationError("FILE_REQUIRED", "Choose a replacement file.", 400)
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    const record = await replaceFile(actor, id, {
      fileName: file.name,
      declaredMime: file.type,
      bytes,
    })
    return NextResponse.json({ ok: true, file: toPublicDriveFile(record) })
  } catch (error) {
    return errorResponse(error)
  }
}
