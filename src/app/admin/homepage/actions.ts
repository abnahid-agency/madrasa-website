"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { requirePermission } from "@/lib/admin-auth"
import { prisma } from "@/lib/prisma"
import { deletePublicBlobAsset, uploadPublicBlobAsset } from "@/lib/blob/service"

const text = (value: FormDataEntryValue | null, max: number) => String(value ?? "").trim().slice(0, max)
const position = z.enum(["center", "top", "left", "right"])

function safeUrl(value: string) {
  if (!value) return null
  if (value.startsWith("/")) return value
  try {
    const url = new URL(value)
    return url.protocol === "https:" ? url.toString() : null
  } catch { return null }
}

function refresh() {
  revalidatePath("/")
  revalidatePath("/admin/homepage")
}

export type HomepageSliderActionState = { error: string | null }

export async function saveHomepageSliderAction(
  _previousState: HomepageSliderActionState,
  formData: FormData,
): Promise<HomepageSliderActionState> {
  const session = await requirePermission("content")
  const id = text(formData.get("id"), 80) || null
  const titleBn = text(formData.get("titleBn"), 300)
  const titleEn = text(formData.get("titleEn"), 300)
  const descriptionBn = text(formData.get("descriptionBn"), 500)
  const descriptionEn = text(formData.get("descriptionEn"), 500)
  const imageUrl = safeUrl(text(formData.get("imageUrlAlternative"), 1000) || text(formData.get("imageUrl"), 1000))
  const ctaUrl = safeUrl(text(formData.get("ctaUrl"), 1000))
  const selectedPosition = position.safeParse(text(formData.get("position"), 20) || "center")
  const displayOrder = Number(text(formData.get("displayOrder"), 10))
  const file = formData.get("file")
  if (!titleBn || !titleEn || !selectedPosition.success || !Number.isSafeInteger(displayOrder) || displayOrder < 0) return { error: "Complete the required slider fields." }
  if (ctaUrl === null && text(formData.get("ctaUrl"), 1000)) return { error: "The CTA URL must be a local path or HTTPS URL." }

  const existing = id ? await prisma.homepageSlider.findUnique({ where: { id }, include: { mediaAsset: true } }) : null
  if (id && !existing) return { error: "Slider not found." }

  let image = imageUrl
  let mediaAssetId: string | undefined
  if (file instanceof File && file.size > 0) {
    const asset = await uploadPublicBlobAsset({ file, originalName: file.name, category: "homepage.slider", uploadedById: session.userId, altText: titleBn })
    image = asset.url
    mediaAssetId = asset.id
  }
  if (!image) return { error: "Add an image URL or choose an image file." }
  const data = { imageUrl: image, mediaAssetId, provider: mediaAssetId ? "vercel-blob" : existing?.provider ?? "legacy", titleBn, titleEn, descriptionBn, descriptionEn, position: selectedPosition.data, ctaLabelBn: text(formData.get("ctaLabelBn"), 100) || null, ctaLabelEn: text(formData.get("ctaLabelEn"), 100) || null, ctaUrl, displayOrder, isActive: formData.get("isActive") === "on" }
  try {
    if (existing) await prisma.homepageSlider.update({ where: { id: existing.id }, data })
    else await prisma.homepageSlider.create({ data: { ...data, id: undefined } })
    if (existing?.mediaAsset && mediaAssetId && existing.mediaAsset.id !== mediaAssetId && existing.mediaAsset.provider === "vercel-blob") {
      await deletePublicBlobAsset(existing.mediaAsset)
      await prisma.mediaAsset.delete({ where: { id: existing.mediaAsset.id } }).catch(() => undefined)
    }
  } catch (error) {
    if (mediaAssetId) {
      const asset = await prisma.mediaAsset.findUnique({ where: { id: mediaAssetId } })
      if (asset) { await deletePublicBlobAsset(asset).catch(() => undefined); await prisma.mediaAsset.delete({ where: { id: mediaAssetId } }).catch(() => undefined) }
    }
    return { error: error instanceof Error ? error.message : "Unable to save the slide." }
  }
  refresh()
  redirect(id ? "/admin/homepage?updated=1" : "/admin/homepage?created=1")
}

export async function toggleHomepageSliderAction(formData: FormData) {
  await requirePermission("content")
  const id = text(formData.get("id"), 80)
  const current = await prisma.homepageSlider.findUnique({ where: { id }, select: { isActive: true } })
  if (!current) throw new Error("Slider not found.")
  await prisma.homepageSlider.update({ where: { id }, data: { isActive: !current.isActive } })
  refresh()
}

export async function deleteHomepageSliderAction(formData: FormData) {
  await requirePermission("content")
  const id = text(formData.get("id"), 80)
  const current = await prisma.homepageSlider.findUnique({ where: { id }, include: { mediaAsset: true } })
  if (!current) throw new Error("Slider not found.")
  await prisma.homepageSlider.delete({ where: { id } })
  if (current.mediaAsset?.provider === "vercel-blob") {
    await deletePublicBlobAsset(current.mediaAsset).catch(() => undefined)
    await prisma.mediaAsset.delete({ where: { id: current.mediaAsset.id } }).catch(() => undefined)
  }
  refresh()
  redirect("/admin/homepage?deleted=1")
}
