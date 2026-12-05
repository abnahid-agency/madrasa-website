import "server-only"

import { randomUUID } from "node:crypto"
import { connection } from "next/server"
import { Prisma, type DownloadStatus as PrismaDownloadStatus } from "@prisma/client"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { downloadDriveFile, DriveIntegrationError } from "@/lib/drive/client"
import type {
  DownloadAdminData,
  DownloadCategoryData,
  DownloadCategoryInput,
  DownloadClassData,
  DownloadClassInput,
  DownloadDocumentData,
  DownloadDocumentInput,
  PublicDownloadData,
} from "./types"

const documentInclude = {
  category: true,
  schoolClass: true,
  driveFile: {
    select: {
      id: true,
      name: true,
      title: true,
      mimeType: true,
      size: true,
      visibility: true,
    },
  },
} satisfies Prisma.DownloadDocumentInclude

const optionalText = (max: number) =>
  z.string().trim().max(max).transform((value) => value || null)

const documentSchema = z.object({
  titleBn: z.string().trim().min(1, "বাংলা শিরোনাম লিখুন।").max(240),
  titleEn: optionalText(240),
  descriptionBn: optionalText(10000),
  descriptionEn: optionalText(10000),
  categoryId: z.string().trim().min(1, "ক্যাটাগরি নির্বাচন করুন।"),
  classId: z.string().trim(),
  mediaFileId: z.string().trim().min(1, "মিডিয়া লাইব্রেরি থেকে ফাইল নির্বাচন করুন।"),
  publishedAt: z.string().trim().regex(/^$|^\d{4}-\d{2}-\d{2}$/, "প্রকাশের তারিখ সঠিক নয়।"),
  status: z.enum(["DRAFT", "PUBLISHED"]),
  isFeatured: z.boolean(),
  displayOrder: z.number().int().min(0).max(100000),
})

const categorySchema = z.object({
  nameBn: z.string().trim().min(1, "বাংলা নাম লিখুন।").max(120),
  nameEn: optionalText(120),
  descriptionBn: optionalText(2000),
  descriptionEn: optionalText(2000),
  displayOrder: z.number().int().min(0).max(100000),
  isActive: z.boolean(),
})

const classSchema = z.object({
  nameBn: z.string().trim().min(1, "বাংলা নাম লিখুন।").max(120),
  nameEn: optionalText(120),
  displayOrder: z.number().int().min(0).max(100000),
  isActive: z.boolean(),
})

type ParsedDocumentInput = z.infer<typeof documentSchema>
type ParsedCategoryInput = z.infer<typeof categorySchema>
type ParsedClassInput = z.infer<typeof classSchema>

function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "দেওয়া তথ্য সঠিক নয়।")
  }
  return parsed.data
}

function parseDate(value: string): Date | null {
  if (!value) return null
  const date = new Date(`${value}T00:00:00.000Z`)
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("প্রকাশের তারিখ সঠিক নয়।")
  }
  return date
}

function slugPart(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
}

function generatedSlug(kind: string, label: string, id: string): string {
  return `${slugPart(label) || kind}-${id.replace(/-/g, "").slice(0, 12)}`
}

function toCategoryData(record: {
  id: string
  slug: string
  nameBn: string
  nameEn: string | null
  descriptionBn: string | null
  descriptionEn: string | null
  displayOrder: number
  isActive: boolean
}): DownloadCategoryData {
  return {
    id: record.id,
    slug: record.slug,
    nameBn: record.nameBn,
    nameEn: record.nameEn,
    descriptionBn: record.descriptionBn,
    descriptionEn: record.descriptionEn,
    displayOrder: record.displayOrder,
    isActive: record.isActive,
  }
}

function toClassData(record: {
  id: string
  slug: string
  nameBn: string
  nameEn: string | null
  displayOrder: number
  isActive: boolean
}): DownloadClassData {
  return {
    id: record.id,
    slug: record.slug,
    nameBn: record.nameBn,
    nameEn: record.nameEn,
    displayOrder: record.displayOrder,
    isActive: record.isActive,
  }
}

function toAdminDocumentData(
  record: Prisma.DownloadDocumentGetPayload<{ include: typeof documentInclude }>
): DownloadDocumentData {
  return {
    id: record.id,
    slug: record.slug,
    titleBn: record.titleBn,
    titleEn: record.titleEn,
    descriptionBn: record.descriptionBn,
    descriptionEn: record.descriptionEn,
    status: record.status,
    publishedAt: record.publishedAt?.toISOString() ?? null,
    isFeatured: record.isFeatured,
    displayOrder: record.displayOrder,
    categoryId: record.categoryId,
    classId: record.classId,
    mediaFileId: record.driveFileId,
    category: toCategoryData(record.category),
    schoolClass: record.schoolClass ? toClassData(record.schoolClass) : null,
    file: {
      id: record.driveFile.id,
      name: record.driveFile.name,
      title: record.driveFile.title,
      mimeType: record.driveFile.mimeType,
      size: record.driveFile.size,
      visibility: record.driveFile.visibility,
    },
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  }
}

function toPublicDocumentData(
  record: Prisma.DownloadDocumentGetPayload<{ include: typeof documentInclude }>
): PublicDownloadData {
  if (!record.publishedAt) {
    throw new Error(`Published download ${record.id} is missing its publication date.`)
  }
  return {
    id: record.id,
    slug: record.slug,
    titleBn: record.titleBn,
    titleEn: record.titleEn,
    descriptionBn: record.descriptionBn,
    descriptionEn: record.descriptionEn,
    publishedAt: record.publishedAt.toISOString(),
    isFeatured: record.isFeatured,
    displayOrder: record.displayOrder,
    category: {
      slug: record.category.slug,
      nameBn: record.category.nameBn,
      nameEn: record.category.nameEn,
    },
    schoolClass: record.schoolClass
      ? {
          slug: record.schoolClass.slug,
          nameBn: record.schoolClass.nameBn,
          nameEn: record.schoolClass.nameEn,
        }
      : null,
    file: {
      name: record.driveFile.name,
      mimeType: record.driveFile.mimeType,
      size: record.driveFile.size,
    },
  }
}

function parseDocumentDate(input: ParsedDocumentInput, existingDate?: Date | null): Date | null {
  const date = parseDate(input.publishedAt)
  if (input.status === "PUBLISHED") return date ?? existingDate ?? new Date()
  return date
}

async function validateDocumentReferences(
  tx: Prisma.TransactionClient,
  input: ParsedDocumentInput,
  existing?: { categoryId: string; classId: string | null }
) {
  const category = await tx.downloadCategory.findUnique({ where: { id: input.categoryId } })
  if (!category || (!category.isActive && existing?.categoryId !== category.id)) {
    throw new Error("সক্রিয় ডাউনলোড ক্যাটাগরি নির্বাচন করুন।")
  }

  const classId = input.classId || null
  if (classId) {
    const schoolClass = await tx.schoolClass.findUnique({ where: { id: classId } })
    if (!schoolClass || (!schoolClass.isActive && existing?.classId !== schoolClass.id)) {
      throw new Error("সক্রিয় ক্লাস নির্বাচন করুন।")
    }
  }

  const [file] = await tx.$queryRaw<
    Array<{ id: string; category: string; deletedAt: Date | null; visibility: string }>
  >`
    SELECT "id", "category", "deletedAt", "visibility"
    FROM "DriveFile"
    WHERE "id" = ${input.mediaFileId}
    FOR UPDATE
  `
  if (!file || file.deletedAt || file.category !== "downloads") {
    throw new Error("নির্বাচিত ফাইলটি ডাউনলোড মিডিয়া লাইব্রেরিতে পাওয়া যায়নি।")
  }
  if (input.status === "PUBLISHED" && file.visibility === "private") {
    throw new Error("প্রাইভেট ফাইল প্রকাশ করা যাবে না। মিডিয়া লাইব্রেরিতে ফাইলের অনুমতি পরিবর্তন করুন।")
  }

  return { classId, file }
}

function publishedDocumentWhere(now: Date) {
  return {
    status: "PUBLISHED" as const,
    publishedAt: { lte: now },
    category: { is: { isActive: true } },
    OR: [
      { classId: null },
      { schoolClass: { is: { isActive: true } } },
    ],
    driveFile: {
      is: {
        deletedAt: null,
        visibility: { not: "private" },
      },
    },
  }
}

export async function getDownloadAdminData(): Promise<DownloadAdminData> {
  const [categories, classes, documents] = await Promise.all([
    prisma.downloadCategory.findMany({
      orderBy: [{ displayOrder: "asc" }, { nameBn: "asc" }],
    }),
    prisma.schoolClass.findMany({
      orderBy: [{ displayOrder: "asc" }, { nameBn: "asc" }],
    }),
    prisma.downloadDocument.findMany({
      include: documentInclude,
      orderBy: [{ isFeatured: "desc" }, { displayOrder: "asc" }, { updatedAt: "desc" }],
    }),
  ])
  return {
    categories: categories.map(toCategoryData),
    classes: classes.map(toClassData),
    documents: documents.map(toAdminDocumentData),
  }
}

export async function getPublicDownloads(): Promise<{
  categories: DownloadCategoryData[]
  classes: DownloadClassData[]
  documents: PublicDownloadData[]
}> {
  await connection()
  const now = new Date()
  const [categories, classes, documents] = await Promise.all([
    prisma.downloadCategory.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { nameBn: "asc" }],
    }),
    prisma.schoolClass.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { nameBn: "asc" }],
    }),
    prisma.downloadDocument.findMany({
      where: publishedDocumentWhere(now),
      include: documentInclude,
      orderBy: [
        { isFeatured: "desc" },
        { displayOrder: "asc" },
        { publishedAt: "desc" },
      ],
    }),
  ])
  return {
    categories: categories.map(toCategoryData),
    classes: classes.map(toClassData),
    documents: documents.map(toPublicDocumentData),
  }
}

export async function createDownloadDocument(input: DownloadDocumentInput): Promise<void> {
  const parsed = parseInput(documentSchema, input)
  const id = randomUUID()
  const publishedAt = parseDocumentDate(parsed)
  await prisma.$transaction(async (tx) => {
    const { classId } = await validateDocumentReferences(tx, parsed)
    await tx.downloadDocument.create({
      data: {
        id,
        slug: generatedSlug("download", parsed.titleEn || parsed.titleBn, id),
        titleBn: parsed.titleBn,
        titleEn: parsed.titleEn,
        descriptionBn: parsed.descriptionBn,
        descriptionEn: parsed.descriptionEn,
        categoryId: parsed.categoryId,
        classId,
        driveFileId: parsed.mediaFileId,
        publishedAt,
        status: parsed.status as PrismaDownloadStatus,
        isFeatured: parsed.isFeatured,
        displayOrder: parsed.displayOrder,
      },
    })
  })
}

export async function updateDownloadDocument(
  id: string,
  input: DownloadDocumentInput
): Promise<void> {
  if (!id.trim()) throw new Error("ডাউনলোড নথির আইডি প্রয়োজন।")
  const parsed = parseInput(documentSchema, input)
  await prisma.$transaction(async (tx) => {
    const current = await tx.downloadDocument.findUnique({
      where: { id },
      select: { categoryId: true, classId: true, publishedAt: true },
    })
    if (!current) throw new Error("ডাউনলোড নথিটি পাওয়া যায়নি।")
    const { classId } = await validateDocumentReferences(tx, parsed, current)
    await tx.downloadDocument.update({
      where: { id },
      data: {
        titleBn: parsed.titleBn,
        titleEn: parsed.titleEn,
        descriptionBn: parsed.descriptionBn,
        descriptionEn: parsed.descriptionEn,
        categoryId: parsed.categoryId,
        classId,
        driveFileId: parsed.mediaFileId,
        publishedAt: parseDocumentDate(parsed, current.publishedAt),
        status: parsed.status as PrismaDownloadStatus,
        isFeatured: parsed.isFeatured,
        displayOrder: parsed.displayOrder,
      },
    })
  })
}

export async function setDownloadDocumentStatus(
  id: string,
  status: "DRAFT" | "PUBLISHED"
): Promise<void> {
  if (!id.trim()) throw new Error("ডাউনলোড নথির আইডি প্রয়োজন।")
  if (status !== "DRAFT" && status !== "PUBLISHED") {
    throw new Error("প্রকাশনার অবস্থা সঠিক নয়।")
  }
  const record = await prisma.downloadDocument.findUnique({
    where: { id },
    include: { category: true, schoolClass: true, driveFile: true },
  })
  if (!record) throw new Error("ডাউনলোড নথিটি পাওয়া যায়নি।")
  if (status === "PUBLISHED") {
    if (!record.category.isActive || (record.schoolClass && !record.schoolClass.isActive)) {
      throw new Error("প্রকাশের আগে ক্যাটাগরি ও ক্লাস সক্রিয় করুন।")
    }
    if (record.driveFile.deletedAt || record.driveFile.visibility === "private") {
      throw new Error("নির্বাচিত মিডিয়া ফাইলটি প্রকাশের জন্য উপলভ্য নয়।")
    }
  }
  await prisma.downloadDocument.update({
    where: { id },
    data: {
      status,
      ...(status === "PUBLISHED" && !record.publishedAt
        ? { publishedAt: new Date() }
        : {}),
    },
  })
}

export async function deleteDownloadDocument(id: string): Promise<void> {
  if (!id.trim()) throw new Error("ডাউনলোড নথির আইডি প্রয়োজন।")
  const record = await prisma.downloadDocument.findUnique({ where: { id }, select: { id: true } })
  if (!record) throw new Error("ডাউনলোড নথিটি পাওয়া যায়নি।")
  await prisma.downloadDocument.delete({ where: { id } })
}

export async function saveDownloadCategory(
  input: DownloadCategoryInput,
  id?: string
): Promise<void> {
  const parsed = parseInput(categorySchema, input) as ParsedCategoryInput
  if (id) {
    const current = await prisma.downloadCategory.findUnique({ where: { id }, select: { id: true } })
    if (!current) throw new Error("ক্যাটাগরিটি পাওয়া যায়নি।")
    await prisma.downloadCategory.update({ where: { id }, data: parsed })
    return
  }
  const newId = randomUUID()
  await prisma.downloadCategory.create({
    data: {
      ...parsed,
      id: newId,
      slug: generatedSlug("category", parsed.nameEn || parsed.nameBn, newId),
    },
  })
}

export async function setDownloadCategoryActive(id: string, isActive: boolean): Promise<void> {
  if (!id.trim() || typeof isActive !== "boolean") throw new Error("ক্যাটাগরির তথ্য সঠিক নয়।")
  const category = await prisma.downloadCategory.findUnique({ where: { id }, select: { id: true } })
  if (!category) throw new Error("ক্যাটাগরিটি পাওয়া যায়নি।")
  await prisma.downloadCategory.update({ where: { id }, data: { isActive } })
}

export async function deleteDownloadCategory(id: string): Promise<void> {
  if (!id.trim()) throw new Error("ক্যাটাগরির আইডি প্রয়োজন।")
  const count = await prisma.downloadDocument.count({ where: { categoryId: id } })
  if (count) {
    throw new Error("এই ক্যাটাগরিতে নথি রয়েছে। আগে নথিগুলো অন্য ক্যাটাগরিতে সরান।")
  }
  const deleted = await prisma.downloadCategory.deleteMany({ where: { id } })
  if (deleted.count === 0) throw new Error("ক্যাটাগরিটি পাওয়া যায়নি।")
}

export async function saveDownloadClass(input: DownloadClassInput, id?: string): Promise<void> {
  const parsed = parseInput(classSchema, input) as ParsedClassInput
  if (id) {
    const current = await prisma.schoolClass.findUnique({ where: { id }, select: { id: true } })
    if (!current) throw new Error("ক্লাসটি পাওয়া যায়নি।")
    await prisma.schoolClass.update({ where: { id }, data: parsed })
    return
  }
  const newId = randomUUID()
  await prisma.schoolClass.create({
    data: {
      ...parsed,
      id: newId,
      slug: generatedSlug("class", parsed.nameEn || parsed.nameBn, newId),
    },
  })
}

export async function setDownloadClassActive(id: string, isActive: boolean): Promise<void> {
  if (!id.trim() || typeof isActive !== "boolean") throw new Error("ক্লাসের তথ্য সঠিক নয়।")
  const schoolClass = await prisma.schoolClass.findUnique({ where: { id }, select: { id: true } })
  if (!schoolClass) throw new Error("ক্লাসটি পাওয়া যায়নি।")
  await prisma.schoolClass.update({ where: { id }, data: { isActive } })
}

export async function deleteDownloadClass(id: string): Promise<void> {
  if (!id.trim()) throw new Error("ক্লাসের আইডি প্রয়োজন।")
  const count = await prisma.downloadDocument.count({ where: { classId: id } })
  if (count) throw new Error("এই ক্লাসে নথি সংযুক্ত আছে। আগে নথিগুলো অন্য ক্লাসে সরান।")
  const deleted = await prisma.schoolClass.deleteMany({ where: { id } })
  if (deleted.count === 0) throw new Error("ক্লাসটি পাওয়া যায়নি।")
}

export async function getPublishedDownloadContent(
  slug: string,
  range: string | null
): Promise<{
  fileName: string
  mimeType: string
  response: Response
}> {
  await connection()
  const record = await prisma.downloadDocument.findFirst({
    where: { slug, ...publishedDocumentWhere(new Date()) },
    select: {
      driveFile: { select: { driveFileId: true, name: true, mimeType: true } },
    },
  })
  if (!record) {
    throw new DriveIntegrationError("NOT_FOUND", "Published download not found.", 404)
  }
  const response = await downloadDriveFile(record.driveFile.driveFileId, range)
  if (!response.ok) {
    const status = response.status === 404 ? 404 : 502
    const message =
      response.status === 404
        ? "The selected file no longer exists in Google Drive."
        : "Google Drive could not provide the selected file."
    throw new DriveIntegrationError("DRIVE_DOWNLOAD_FAILED", message, status)
  }
  return {
    fileName: record.driveFile.name,
    mimeType: record.driveFile.mimeType || "application/octet-stream",
    response,
  }
}
