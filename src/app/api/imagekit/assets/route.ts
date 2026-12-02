import { getDriveActor } from "@/lib/drive/auth"
import {
  assertImageKitMutationRequest,
  createImageKitAsset,
  imageKitErrorResponse,
} from "@/lib/imagekit/service"

export async function POST(request: Request) {
  try {
    await assertImageKitMutationRequest(request)
    const actor = await getDriveActor()
    if (!actor) {
      return Response.json(
        { ok: false, code: "AUTH_REQUIRED", error: "Please sign in to save image metadata." },
        { status: 401 }
      )
    }
    const body = (await request.json().catch(() => null)) as
      | { category?: unknown; uploadId?: unknown; fileId?: unknown }
      | null
    if (
      typeof body?.category !== "string" ||
      typeof body.uploadId !== "string" ||
      typeof body.fileId !== "string"
    ) {
      return Response.json(
        { ok: false, code: "IMAGEKIT_INVALID_REQUEST", error: "Image metadata is invalid." },
        { status: 400 }
      )
    }
    const asset = await createImageKitAsset(actor, {
      category: body.category,
      uploadId: body.uploadId,
      fileId: body.fileId,
    })
    return Response.json({ ok: true, asset }, { status: 201, headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    return imageKitErrorResponse(error)
  }
}
