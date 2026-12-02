"use server"

import { Prisma } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/admin-auth"
import {
  parseTeacherForm,
  removeTeacherPhoto,
  saveTeacher,
  TeacherValidationError,
  transliterateBnToEn,
} from "@/lib/teachers"

function isEmailUniqueConstraintError(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false
  }

  const target = error.meta?.target
  const fields = Array.isArray(target) ? target : [target]
  return fields.some(
    (field) => typeof field === "string" && field.toLowerCase().includes("email")
  )
}

export async function saveTeacherAction(
  _previousState: { error: string | null },
  formData: FormData
): Promise<{ error: string | null }> {
  await requirePermission("academic")

  const id = String(formData.get("id") || "").trim() || undefined
  const submissionId = String(formData.get("submissionId") || "").trim()

  try {
    if (!id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(submissionId)) {
      throw new TeacherValidationError("ফর্মটি পুনরায় খুলে আবার চেষ্টা করুন।")
    }
    await saveTeacher(parseTeacherForm(formData), id, id ? undefined : submissionId)
  } catch (error) {
    if (error instanceof TeacherValidationError) return { error: error.message }
    if (isEmailUniqueConstraintError(error)) {
      return { error: "এই ইমেইলটি ইতিমধ্যে একটি অ্যাকাউন্টে ব্যবহৃত হয়েছে। অন্য ইমেইল দিন।" }
    }
    throw error
  }

  revalidatePath("/admin/teachers")
  revalidatePath("/teachers")
  redirect("/admin/teachers?saved=1")
}

export async function deleteTeacherAction(formData: FormData) {
  await requirePermission("academic")
  const id = String(formData.get("id") || "").trim()
  if (!id) throw new Error("শিক্ষক আইডি প্রয়োজন।")
  const teacher = await prisma.teacher.findUnique({ where: { id } })
  if (!teacher) throw new Error("শিক্ষক পাওয়া যায়নি।")
  if (teacher.photoKey && teacher.photoProvider === "imagekit") {
    await removeTeacherPhoto(id)
  } else if (teacher.photoKey) {
    try {
      await removeTeacherPhoto(id)
    } catch {
      // The record is still deleted; a missing remote image must not block removal.
    }
  }
  await prisma.teacher.delete({ where: { id } })
  if (teacher.userId) await prisma.user.delete({ where: { id: teacher.userId } })
  revalidatePath("/admin/teachers")
  revalidatePath("/teachers")
  redirect("/admin/teachers?deleted=1")
}

export async function removeTeacherPhotoAction(formData: FormData) {
  await requirePermission("academic")
  const id = String(formData.get("id") || "").trim()
  if (!id) throw new Error("শিক্ষক আইডি প্রয়োজন।")
  await removeTeacherPhoto(id)
  revalidatePath("/admin/teachers")
  revalidatePath("/teachers")
  redirect(`/admin/teachers/${id}?saved=1`)
}

export async function generateEnglishNameAction(formData: FormData) {
  await requirePermission("academic")
  return transliterateBnToEn(String(formData.get("nameBn") || ""))
}
