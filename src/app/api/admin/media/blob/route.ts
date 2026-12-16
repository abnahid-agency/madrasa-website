import { getAdminSession } from "@/lib/admin-auth"
import { roleHasPermission } from "@/lib/admin-roles"
import { prisma } from "@/lib/prisma"
import { BlobMediaError, isPublicMediaCategory, uploadPublicBlobAsset } from "@/lib/blob/service"

function response(error: unknown) {
  if (error instanceof BlobMediaError) return Response.json({ ok: false, error: error.message, code: error.code }, { status: error.status })
  console.error("[blob-media] unexpected server error")
  return Response.json({ ok: false, error: "The image could not be uploaded." }, { status: 500 })
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession()
    if (!session || (!session.isOwner && !roleHasPermission(session.role, "content") && !roleHasPermission(session.role, "technical"))) {
      return Response.json({ ok: false, error: "You do not have permission to upload public media." }, { status: 403 })
    }
    const form = await request.formData()
    const file = form.get("file")
    const category = String(form.get("category") ?? "")
    if (!(file instanceof File) || !isPublicMediaCategory(category)) {
      return Response.json({ ok: false, error: "Choose a valid image and media category." }, { status: 400 })
    }
    const asset = await uploadPublicBlobAsset({ file, originalName: file.name, category, uploadedById: session.userId, altText: String(form.get("altText") ?? "") })
    return Response.json({ ok: true, asset }, { status: 201 })
  } catch (error) {
    return response(error)
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getAdminSession()
    if (!session || (!session.isOwner && !roleHasPermission(session.role, "content") && !roleHasPermission(session.role, "technical"))) {
      return Response.json({ ok: false, error: "You do not have permission to delete public media." }, { status: 403 })
    }
    const { id } = await request.json() as { id?: string }
    if (!id) return Response.json({ ok: false, error: "Media asset is required." }, { status: 400 })
    const asset = await prisma.mediaAsset.findUnique({ where: { id } })
    if (!asset || asset.provider !== "vercel-blob") return Response.json({ ok: false, error: "Media asset not found." }, { status: 404 })
    const references = await prisma.homepageSlider.count({ where: { mediaAssetId: id } })
    if (references > 0) return Response.json({ ok: false, error: "Remove this image from homepage content before deleting it." }, { status: 409 })
    const { deletePublicBlobAsset } = await import("@/lib/blob/service")
    await deletePublicBlobAsset(asset)
    await prisma.mediaAsset.delete({ where: { id } })
    return Response.json({ ok: true })
  } catch (error) {
    return response(error)
  }
}
