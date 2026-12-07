"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/admin-auth"
import { findImageKitAsset } from "@/lib/imagekit/service"
import { GoogleTranslationError, translateBengaliToEnglish } from "@/lib/google-translate"

type ActionState = { error: string | null }

class AdministrativeValidationError extends Error {}

function value(formData: FormData, key: string, maximum: number): string {
  const result = String(formData.get(key) ?? "").trim()
  if (result.length > maximum) throw new AdministrativeValidationError(`${key} ঘরটি খুব বড়।`)
  return result
}

function displayOrder(formData: FormData): number {
  const raw = String(formData.get("displayOrder") ?? "0").trim()
  const result = Number(raw)
  if (!Number.isInteger(result) || result < 0 || result > 9999) {
    throw new AdministrativeValidationError("প্রদর্শনের ক্রম ০ থেকে ৯৯৯৯-এর মধ্যে দিন।")
  }
  return result
}

async function photoValues(
  formData: FormData,
  existing: { photoUrl: string | null; photoAssetId: string | null } | null
) {
  if (formData.get("removePhoto") === "true") return { photoUrl: null, photoAssetId: null }
  const photoAssetId = value(formData, "photoAssetId", 120)
  if (!photoAssetId) {
    return { photoUrl: existing?.photoUrl ?? null, photoAssetId: existing?.photoAssetId ?? null }
  }

  const asset = await findImageKitAsset(photoAssetId)
  if (!asset || asset.category !== "administration.profiles") {
    throw new AdministrativeValidationError("প্রশাসনিক প্রোফাইলের জন্য বৈধ ছবি নির্বাচন করুন।")
  }
  return { photoUrl: asset.url, photoAssetId: asset.id }
}

function reportValidationError(error: unknown): ActionState {
  if (error instanceof AdministrativeValidationError) return { error: error.message }
  if (error instanceof GoogleTranslationError) return { error: error.message }
  throw error
}

export async function saveAdministrativeProfileAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requirePermission("administration")

  try {
    const positionType = String(formData.get("positionType") ?? "")
    if (positionType !== "PRINCIPAL" && positionType !== "VICE_PRINCIPAL") {
      throw new AdministrativeValidationError("প্রশাসনিক পদটি সঠিক নয়।")
    }

    const nameBn = value(formData, "nameBn", 160)
    if (!nameBn) throw new AdministrativeValidationError("বাংলা নাম আবশ্যক।")
    const current = await prisma.administrativeProfile.findUnique({ where: { positionType } })
    const photo = await photoValues(formData, current)
    const designationBn = value(formData, "designationBn", 240)
    const designationEnInput = value(formData, "designationEn", 240)
    const messageBn = value(formData, "messageBn", 12000)
    const messageEnInput = value(formData, "messageEn", 12000)
    const data = {
      nameBn,
      nameEn: value(formData, "nameEn", 160),
      designationBn,
      designationEn: designationEnInput || (current?.designationEn
        ? ""
        : await translateBengaliToEnglish(designationBn)) || "",
      messageBn: messageBn || null,
      messageEn: messageEnInput || (current?.messageEn
        ? ""
        : await translateBengaliToEnglish(messageBn)) || null,
      signatureBn: value(formData, "signatureBn", 240) || null,
      signatureEn: value(formData, "signatureEn", 240) || null,
      isActive: formData.get("isActive") === "on",
      showOnHomepage: formData.get("showOnHomepage") === "on",
      displayOrder: displayOrder(formData),
      ...photo,
    }

    await prisma.administrativeProfile.upsert({
      where: { positionType },
      update: data,
      create: {
        id: `administrative-${positionType.toLowerCase().replace("_", "-")}`,
        positionType,
        ...data,
      },
    })
  } catch (error) {
    return reportValidationError(error)
  }

  revalidatePath("/")
  revalidatePath("/administration")
  redirect("/admin/administration?saved=1")
}

export async function saveGoverningBoardMemberAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requirePermission("administration")

  try {
    const id = value(formData, "id", 120)
    const existing = id ? await prisma.governingBoardMember.findUnique({ where: { id } }) : null
    if (id && !existing) throw new AdministrativeValidationError("কমিটির সদস্যটি পাওয়া যায়নি।")
    const nameBn = value(formData, "nameBn", 160)
    if (!nameBn) throw new AdministrativeValidationError("বাংলা নাম আবশ্যক।")
    const photo = await photoValues(formData, existing)
    const designationBn = value(formData, "designationBn", 240)
    const designationEnInput = value(formData, "designationEn", 240)
    const data = {
      nameBn,
      nameEn: value(formData, "nameEn", 160),
      designationBn,
      designationEn: designationEnInput || (existing?.designationEn
        ? ""
        : await translateBengaliToEnglish(designationBn)) || "",
      isActive: formData.get("isActive") === "on",
      showOnHomepage: formData.get("showOnHomepage") === "on",
      displayOrder: displayOrder(formData),
      ...photo,
    }

    if (existing) {
      await prisma.governingBoardMember.update({ where: { id }, data })
    } else {
      await prisma.governingBoardMember.create({ data })
    }
  } catch (error) {
    return reportValidationError(error)
  }

  revalidatePath("/")
  revalidatePath("/administration")
  redirect("/admin/administration?saved=1")
}

export async function deleteGoverningBoardMemberAction(id: string): Promise<void> {
  await requirePermission("administration")
  if (!id.trim()) throw new Error("কমিটির সদস্যের আইডি আবশ্যক।")
  await prisma.governingBoardMember.delete({ where: { id } })
  revalidatePath("/")
  revalidatePath("/administration")
  revalidatePath("/admin/administration")
}
