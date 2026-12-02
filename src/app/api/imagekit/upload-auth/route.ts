import { getDriveActor } from "@/lib/drive/auth"
import {
  assertImageKitMutationRequest,
  createImageKitUploadAuthorization,
  imageKitErrorResponse,
} from "@/lib/imagekit/service"

export async function POST(request: Request) {
  try {
    await assertImageKitMutationRequest(request)
    const actor = await getDriveActor()
    if (!actor) {
      return Response.json(
        { ok: false, code: "AUTH_REQUIRED", error: "Please sign in to upload images." },
        { status: 401 }
      )
    }
    const body = (await request.json().catch(() => null)) as
      | { category?: unknown; fileName?: unknown; mimeType?: unknown; size?: unknown }
      | null
    if (
      typeof body?.category !== "string" ||
      typeof body.fileName !== "string" ||
      typeof body.mimeType !== "string" ||
      typeof body.size !== "number"
    ) {
      return Response.json(
        { ok: false, code: "IMAGEKIT_INVALID_REQUEST", error: "Image upload details are invalid." },
        { status: 400 }
      )
    }
    const authorization = createImageKitUploadAuthorization(actor, {
      category: body.category,
      fileName: body.fileName,
      mimeType: body.mimeType,
      size: body.size,
    })
    return Response.json({ ok: true, ...authorization }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    return imageKitErrorResponse(error)
  }
}
