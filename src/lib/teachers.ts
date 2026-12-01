import "server-only"

import sharp from "sharp"
import { randomUUID } from "node:crypto"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { getDriveActor } from "@/lib/drive/auth"
import { deleteFile, uploadFile } from "@/lib/drive/service"
import { DEFAULT_AVATARS, defaultAvatar, transliterateBnToEn } from "@/lib/teacher-utils"

export { DEFAULT_AVATARS, defaultAvatar, transliterateBnToEn }

export class TeacherValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "TeacherValidationError"
  }
}

export type TeacherPublic = {
  id: string
  nameBn: string
  nameEn: string
  gender: string
  designation: string
  qualification: string | null
  photoUrl: string
  subjects: string[]
}

function clean(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : ""
}

export function parseTeacherForm(formData: FormData) {
  const gender = clean(formData.get("gender")).toLowerCase()
  const nameBn = clean(formData.get("nameBn"))
  const nameEn = clean(formData.get("nameEn"))
  const designation = clean(formData.get("designation"))
  const email = clean(formData.get("email")).toLowerCase()
  const phone = clean(formData.get("phone"))
  const password = clean(formData.get("password"))
  const displayOrder = Number.parseInt(clean(formData.get("displayOrder")) || "0", 10)
  if (!nameBn || !nameEn || !designation || !["male", "female"].includes(gender)) {
    throw new TeacherValidationError("নাম, লিঙ্গ ও পদবি সঠিকভাবে পূরণ করুন।")
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new TeacherValidationError("ইমেইল সঠিক নয়।")
  if (phone && !/^[0-9+\-\s()]{7,20}$/.test(phone)) throw new TeacherValidationError("ফোন নম্বর সঠিক নয়।")
  if (password && password.length < 12) throw new TeacherValidationError("পাসওয়ার্ড কমপক্ষে ১২ অক্ষরের হতে হবে।")
  return {
    type: clean(formData.get("type")) === "STAFF" ? "STAFF" : "TEACHER",
    gender,
    nameBn,
    nameEn,
    designation,
    qualification: clean(formData.get("qualification")) || null,
    biography: clean(formData.get("biography")) || null,
    email: email || null,
    phone: phone || null,
    displayOrder: Number.isFinite(displayOrder) ? displayOrder : 0,
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
    isPublished: formData.get("isPublished") === "on",
    subjectNames: formData
      .getAll("subjects")
      .flatMap((value) => (typeof value === "string" ? value.split(",") : []))
      .map((value) => value.trim())
      .filter(Boolean),
    password,
    file: formData.get("photo") instanceof File ? (formData.get("photo") as File) : null,
    useDefault: formData.get("photoType") !== "UPLOADED",
  }
}

export async function listTeachers(options?: {
  includeUnpublished?: boolean
  query?: string
  gender?: string
  designation?: string
  subject?: string
}) {
  const where = {
    ...(options?.includeUnpublished ? {} : { isActive: true, isPublished: true }),
    ...(options?.gender ? { gender: options.gender } : {}),
    ...(options?.designation ? { designation: options.designation } : {}),
    ...(options?.subject ? { subjects: { some: { subject: { nameBn: options.subject } } } } : {}),
    ...(options?.query
      ? {
          OR: [
            { nameBn: { contains: options.query, mode: "insensitive" as const } },
            { nameEn: { contains: options.query, mode: "insensitive" as const } },
            { designation: { contains: options.query, mode: "insensitive" as const } },
          ],
        }
      : {}),
  }
  return prisma.teacher.findMany({
    where,
    include: { subjects: { include: { subject: true } } },
    orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }],
  })
}

export function toPublicTeacher(teacher: Awaited<ReturnType<typeof listTeachers>>[number]): TeacherPublic {
  return {
    id: teacher.id,
    nameBn: teacher.nameBn,
    nameEn: teacher.nameEn,
    gender: teacher.gender,
    designation: teacher.designation,
    qualification: teacher.qualification,
    photoUrl: teacher.photoUrl || defaultAvatar(teacher.gender),
    subjects: teacher.subjects.map(({ subject }) => subject.nameBn),
  }
}

async function ensureSubjects(names: string[]) {
  return Promise.all(
    [...new Set(names)].map((nameBn) =>
      prisma.subject.upsert({
        where: { nameBn },
        update: {},
        create: { nameBn },
      })
    )
  )
}

async function processPhoto(file: File): Promise<Uint8Array> {
  if (!file.type.startsWith("image/")) throw new Error("শুধু ছবি আপলোড করা যাবে।")
  if (file.size > 8 * 1024 * 1024) throw new Error("ছবির আকার ৮ MB-এর বেশি হতে পারবে না।")
  const input = new Uint8Array(await file.arrayBuffer())
  return sharp(input)
    .resize(512, 512, { fit: "cover", position: "centre" })
    .webp({ quality: 82 })
    .toBuffer()
    .then((buffer) => new Uint8Array(buffer))
}

async function uploadPhoto(file: File, actorId: string) {
  const actor = await getDriveActor()
  if (!actor || actor.kind !== "admin" || actor.id !== actorId) throw new Error("অনুমতি নেই।")
  const bytes = await processPhoto(file)
  const record = await uploadFile(actor, {
    category: "teachers.profiles",
    title: "Teacher profile",
    visibility: "public",
    fileName: `${randomUUID()}.webp`,
    declaredMime: "image/webp",
    bytes,
  })
  return { key: record.id, url: `/api/drive/files/${record.id}/content` }
}

export async function saveTeacher(
  input: ReturnType<typeof parseTeacherForm>,
  teacherId?: string,
  submissionId?: string
) {
  const recordId = teacherId ?? submissionId
  if (!recordId) throw new TeacherValidationError("ফর্মটি পুনরায় খুলে আবার চেষ্টা করুন।")

  const existing = await prisma.teacher.findUnique({ where: { id: recordId } })
  if (teacherId && !existing) throw new TeacherValidationError("শিক্ষক পাওয়া যায়নি।")
  if (input.email && input.password && !existing?.userId) {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    })
    if (user) {
      throw new TeacherValidationError("এই ইমেইলটি ইতিমধ্যে একটি অ্যাকাউন্টে ব্যবহৃত হয়েছে। অন্য ইমেইল দিন।")
    }
  }

  const subjects = await ensureSubjects(input.subjectNames)
  let uploaded: { key: string; url: string } | null = null
  if (input.file && !input.useDefault) uploaded = await uploadPhoto(input.file, `admin:${(await getDriveActor())?.adminRole ?? ""}`)

  const teacher = await prisma.teacher.upsert({
    where: { id: recordId },
    update: {
      type: input.type,
      gender: input.gender,
      nameBn: input.nameBn,
      nameEn: input.nameEn,
      designation: input.designation,
      qualification: input.qualification,
      biography: input.biography,
      email: input.email,
      phone: input.phone,
      displayOrder: input.displayOrder,
      isActive: input.isActive,
      isPublished: input.isPublished,
      ...(input.useDefault ? { photoUrl: null, photoKey: null, photoType: "DEFAULT_AVATAR" } : {}),
      ...(uploaded ? { photoUrl: uploaded.url, photoKey: uploaded.key, photoType: "UPLOADED" } : {}),
      subjects: { deleteMany: {}, create: subjects.map((subject) => ({ subjectId: subject.id })) },
    },
    create: {
      id: recordId,
      type: input.type,
      gender: input.gender,
      nameBn: input.nameBn,
      nameEn: input.nameEn,
      designation: input.designation,
      qualification: input.qualification,
      biography: input.biography,
      email: input.email,
      phone: input.phone,
      displayOrder: input.displayOrder,
      isActive: input.isActive,
      isPublished: input.isPublished,
      photoUrl: uploaded?.url ?? null,
      photoKey: uploaded?.key ?? null,
      photoType: uploaded ? "UPLOADED" : "DEFAULT_AVATAR",
      subjects: { create: subjects.map((subject) => ({ subjectId: subject.id })) },
    },
  })
  if (input.email && input.password && !existing?.userId) {
    const context = await auth.$context
    const user = await context.internalAdapter.createUser(
      { name: input.nameBn, email: input.email, role: "teacher" },
      { method: "admin" }
    )
    await context.internalAdapter.linkAccount({
      providerId: "credential",
      accountId: user.id,
      userId: user.id,
      password: await context.password.hash(input.password),
    })
    await prisma.teacher.update({ where: { id: teacher.id }, data: { userId: user.id } })
  }
  return teacher
}

export async function removeTeacherPhoto(id: string) {
  const teacher = await prisma.teacher.findUnique({ where: { id } })
  if (!teacher) throw new Error("শিক্ষক পাওয়া যায়নি।")
  const actor = await getDriveActor()
  if (teacher.photoKey && actor) await deleteFile(actor, teacher.photoKey)
  return prisma.teacher.update({
    where: { id },
    data: { photoUrl: null, photoKey: null, photoType: "DEFAULT_AVATAR" },
  })
}
