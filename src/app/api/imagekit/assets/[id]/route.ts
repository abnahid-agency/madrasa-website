import { getDriveActor } from "@/lib/drive/auth"
import {
  assertImageKitMutationRequest,
  deleteImageKitAsset,
  imageKitErrorResponse,
} from "@/lib/imagekit/service"

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await assertImageKitMutationRequest(request)
    const actor = await getDriveActor()
    if (!actor) {
      return Response.json(
        { ok: false, code: "AUTH_REQUIRED", error: "Please sign in to delete images." },
        { status: 401 }
      )
    }
    const { id } = await params
    await deleteImageKitAsset(actor, id)
    return Response.json({ ok: true })
  } catch (error) {
    return imageKitErrorResponse(error)
  }
}
