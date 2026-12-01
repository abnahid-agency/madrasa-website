import { NextResponse } from "next/server"
import { requireDriveActor } from "@/lib/drive/auth"
import { toPublicDriveFile } from "@/lib/drive/categories"
import { DriveIntegrationError } from "@/lib/drive/client"
import { assertSameOrigin, errorResponse } from "@/lib/drive/http"
import { deleteFile, setPublication, updateFileMetadata } from "@/lib/drive/service"

/** Publish/unpublish or delete one managed file. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireDriveActor()
    assertSameOrigin(request)
    const { id } = await params
    const body = (await request.json().catch(() => null)) as
      | { publish?: unknown; publicationStatus?: unknown; title?: unknown }
      | null
    const hasPublish = typeof body?.publish === "boolean"
    const hasStatus =
      body?.publicationStatus === "published" || body?.publicationStatus === "draft"
    const hasTitle = typeof body?.title === "string"
    if (!hasPublish && !hasStatus && !hasTitle) {
      throw new DriveIntegrationError("INVALID_REQUEST", "Specify a title or publication status.", 400)
    }
    if (hasTitle) {
      const record = await updateFileMetadata(actor, id, { title: body.title as string })
      return NextResponse.json({ ok: true, file: toPublicDriveFile(record) })
    }
    const publish =
      body?.publish === true || body?.publicationStatus === "published"
    const record = await setPublication(actor, id, publish)
    return NextResponse.json({ ok: true, file: toPublicDriveFile(record) })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireDriveActor()
    assertSameOrigin(request)
    const { id } = await params
    await deleteFile(actor, id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return errorResponse(error)
  }
}
