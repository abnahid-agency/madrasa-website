import "server-only"

import { randomUUID } from "node:crypto"
import { connection } from "next/server"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import {
  drivePublicFileUrl,
  formatFileSize,
  NOTICE_ATTACHMENT_MIME_TYPES,
} from "@/lib/drive/categories"
import { getDriveActor } from "@/lib/drive/auth"
import { setNoticeAttachmentPublic } from "@/lib/drive/service"
import { sanitizeNoticeBody } from "@/lib/notice-content"
import type { Notice, NoticeInput, NoticeLanguage, NoticeStatus } from "./mock-data/types"

const categories = new Set(["academic", "hifz", "admin", "exam", "parents", "sports"])
const statuses = new Set<NoticeStatus>(["draft", "scheduled", "published", "archived"])
const languages = new Set<NoticeLanguage>(["bn", "en", "both"])
export const NOTICE_PAGE_SIZE = 10

function toNotice(record: {
  id: string
  memoNo: string
  title: string
  titleEn: string | null
  language: string
  summary: string | null
  category: string
  status: string
  pinned: boolean
  publishedAt: Date | null
  createdAt: Date
  updatedAt: Date
  body: string
  attachmentName: string | null
  attachmentSize: string | null
  attachmentFileId: string | null
  attachmentFile: {
    id: string
    driveFileId: string
    name: string
    mimeType: string
    size: number | null
    visibility: string
    deletedAt: Date | null
  } | null
  views: number
  author: string
}, publicAttachmentUrl = false): Notice {
  if (
    !categories.has(record.category) ||
    !statuses.has(record.status as NoticeStatus) ||
    !languages.has(record.language as NoticeLanguage)
  ) {
    throw new Error(`Invalid notice data in database: ${record.id}`)
  }

  const attachment = record.attachmentFileId
    ? {
        fileId: record.attachmentFileId,
        name: record.attachmentFile?.name ?? record.attachmentName ?? "সংযুক্ত ফাইল",
        sizeLabel: record.attachmentFile
          ? formatFileSize(record.attachmentFile.size)
          : record.attachmentSize ?? "—",
        mimeType: record.attachmentFile?.mimeType,
        contentUrl:
          publicAttachmentUrl
            ? record.attachmentFile && record.attachmentFile.visibility !== "private"
              ? drivePublicFileUrl(record.attachmentFile.driveFileId, record.attachmentFile.mimeType)
              : undefined
            : `/api/drive/files/${encodeURIComponent(record.attachmentFileId)}/content`,
        available: Boolean(
          record.attachmentFile &&
            !record.attachmentFile.deletedAt &&
            (!publicAttachmentUrl || record.attachmentFile.visibility !== "private")
        ),
      }
    : record.attachmentName
      ? {
          name: record.attachmentName,
          sizeLabel: record.attachmentSize ?? "—",
          available: false,
        }
      : undefined

  return {
    id: record.id,
    memoNo: record.memoNo,
    title: record.title,
    titleEn: record.titleEn ?? undefined,
    language: record.language as NoticeLanguage,
    summary: record.summary ?? undefined,
    category: record.category as Notice["category"],
    status: record.status as NoticeStatus,
    pinned: record.pinned,
    publishedAt: record.publishedAt?.toISOString(),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    body: sanitizeNoticeBody(record.body),
    attachment,
    views: record.views,
    author: record.author,
  }
}

function parseInput(input: NoticeInput) {
  if (!input || typeof input !== "object") throw new Error("নোটিশের তথ্য দিতে হবে।")
  if (
    typeof input.title !== "string" ||
    typeof input.memoNo !== "string" ||
    typeof input.body !== "string" ||
    typeof input.pinned !== "boolean" ||
    (input.titleEn !== undefined && typeof input.titleEn !== "string") ||
    (input.summary !== undefined && typeof input.summary !== "string") ||
    (input.attachmentFileId !== undefined &&
      input.attachmentFileId !== null &&
      typeof input.attachmentFileId !== "string") ||
    (input.attachmentName !== undefined && typeof input.attachmentName !== "string") ||
    (input.attachmentSize !== undefined && typeof input.attachmentSize !== "string")
  ) {
    throw new Error("নোটিশের তথ্য সঠিক নয়।")
  }

  const title = input.title.trim()
  const memoNo = input.memoNo.trim()
  if (!title || !memoNo) throw new Error("শিরোনাম ও মেমো নম্বর অবশ্যই দিতে হবে।")
  if (!categories.has(input.category)) throw new Error("নোটিশের বিভাগ সঠিক নয়।")
  if (!statuses.has(input.status)) throw new Error("নোটিশের স্ট্যাটাস সঠিক নয়।")
  if (!languages.has(input.language)) throw new Error("নোটিশের ভাষা সঠিক নয়।")

  let publishedAt: Date | null = null
  if (input.publishedAt) {
    publishedAt = new Date(input.publishedAt)
    if (Number.isNaN(publishedAt.getTime())) throw new Error("প্রকাশের তারিখ সঠিক নয়।")
  }
  if (input.status === "scheduled" && !publishedAt) {
    throw new Error("নির্ধারিত নোটিশের প্রকাশের তারিখ ও সময় দিতে হবে।")
  }

  return {
    memoNo,
    title,
    titleEn: input.titleEn?.trim() || null,
    language: input.language,
    summary: input.summary?.trim() || null,
    category: input.category,
    status: input.status,
    pinned: input.pinned,
    publishedAt,
    body: sanitizeNoticeBody(input.body),
    attachmentFileId: input.attachmentFileId?.trim() || null,
    attachmentName: input.attachmentName?.trim() || null,
    attachmentSize: input.attachmentSize?.trim() || null,
  }
}

async function prepareInput(input: NoticeInput) {
  const data = parseInput(input)
  if (!data.attachmentFileId) return data

  const file = await prisma.driveFile.findFirst({
    where: {
      id: data.attachmentFileId,
      category: "notices",
      deletedAt: null,
      mimeType: { in: [...NOTICE_ATTACHMENT_MIME_TYPES] },
    },
    select: { name: true, size: true, visibility: true },
  })
  if (!file) throw new Error("নির্বাচিত ফাইলটি নোটিশ মিডিয়া লাইব্রেরিতে পাওয়া যায়নি।")
  if (
    file.visibility === "private" &&
    statusHasPublicAttachment(data.status)
  ) {
    throw new Error("Private files cannot be attached to a public notice.")
  }

  return {
    ...data,
    attachmentName: file.name,
    attachmentSize: formatFileSize(file.size),
  }
}

function statusHasPublicAttachment(status: NoticeStatus): boolean {
  return status === "published" || status === "scheduled"
}

async function syncNoticeAttachmentPermissions(
  fileIds: Array<string | null | undefined>,
  publish: boolean
): Promise<void> {
  const ids = [...new Set(fileIds.filter((id): id is string => Boolean(id)))]
  if (!ids.length) return
  const actor = await getDriveActor()
  if (!actor) throw new Error("Please sign in to manage notice attachments.")
  for (const id of ids) await setNoticeAttachmentPublic(actor, id, publish)
}

async function removeUnusedNoticeAttachmentPermissions(
  fileIds: Array<string | null | undefined>,
  excludingNoticeIds: string[] = []
): Promise<string[]> {
  const ids = [...new Set(fileIds.filter((id): id is string => Boolean(id)))]
  if (!ids.length) return []
  const remaining = await prisma.notice.findMany({
    where: {
      attachmentFileId: { in: ids },
      status: { in: ["published", "scheduled"] },
      ...(excludingNoticeIds.length ? { id: { notIn: excludingNoticeIds } } : {}),
    },
    select: { attachmentFileId: true },
  })
  const stillPublished = new Set(
    remaining.flatMap((notice) => (notice.attachmentFileId ? [notice.attachmentFileId] : []))
  )
  const candidates = ids.filter((id) => !stillPublished.has(id))
  const files = await prisma.driveFile.findMany({
    where: { id: { in: candidates } },
    select: {
      id: true,
      publicPermissionId: true,
      visibility: true,
      publicationStatus: true,
    },
  })
  const revokeIds = files
    .filter(
      (file) =>
        Boolean(file.publicPermissionId) &&
        !(file.visibility === "public" && file.publicationStatus === "published")
    )
    .map((file) => file.id)
  await syncNoticeAttachmentPermissions(revokeIds, false)
  return revokeIds
}

async function restoreNoticeAttachmentPermissions(fileIds: string[]): Promise<void> {
  await syncNoticeAttachmentPermissions(fileIds, true)
}

async function publishNoticeAttachmentsIfNeeded(
  status: NoticeStatus,
  fileIds: Array<string | null | undefined>
): Promise<void> {
  if (statusHasPublicAttachment(status)) {
    await syncNoticeAttachmentPermissions(fileIds, true)
  }
}

const noticeInclude = { attachmentFile: true } satisfies Prisma.NoticeInclude

function publishedNoticeWhere(now: Date) {
  return {
    OR: [
      {
        status: "published",
        OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
      },
      { status: "scheduled", publishedAt: { lte: now } },
    ],
  }
}

const publishedNoticeOrder: Prisma.NoticeOrderByWithRelationInput[] = [
  { pinned: "desc" },
  { publishedAt: { sort: "desc", nulls: "last" } },
  { createdAt: "desc" },
  { id: "desc" },
]

export async function listPublishedNotices(limit?: number): Promise<Notice[]> {
  await connection()
  const now = new Date()
  const records = await prisma.notice.findMany({
    where: publishedNoticeWhere(now),
    orderBy: publishedNoticeOrder,
    include: noticeInclude,
    ...(limit === undefined ? {} : { take: limit }),
  })
  return records.map((record) => toNotice(record, true))
}

export async function listPublishedNoticesPage(
  requestedPage: number,
  pageSize = NOTICE_PAGE_SIZE
): Promise<{ notices: Notice[]; total: number; page: number; pageCount: number }> {
  if (!Number.isSafeInteger(requestedPage) || requestedPage < 1) {
    throw new RangeError("Page must be a positive safe integer.")
  }
  if (!Number.isSafeInteger(pageSize) || pageSize < 1) {
    throw new RangeError("Page size must be a positive safe integer.")
  }

  await connection()
  const where = publishedNoticeWhere(new Date())
  const total = await prisma.notice.count({ where })
  const pageCount = Math.ceil(total / pageSize)
  const page = Math.min(requestedPage, Math.max(pageCount, 1))
  const records = await prisma.notice.findMany({
    where,
    orderBy: publishedNoticeOrder,
    skip: (page - 1) * pageSize,
    take: pageSize,
    include: noticeInclude,
  })

  return {
    notices: records.map((record) => toNotice(record, true)),
    total,
    page,
    pageCount,
  }
}

export async function countDraftNotices(): Promise<number> {
  return prisma.notice.count({ where: { status: "draft" } })
}

export const noticeService = {
  async list(): Promise<Notice[]> {
    const records = await prisma.notice.findMany({
      orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
      include: noticeInclude,
    })
    return records.map((record) => toNotice(record))
  },

  async create(input: NoticeInput, author = "অফিস (প্রশাসন)"): Promise<Notice> {
    const data = await prepareInput(input)
    const shouldPublishAttachment =
      statusHasPublicAttachment(data.status) && Boolean(data.attachmentFileId)
    await publishNoticeAttachmentsIfNeeded(data.status, [data.attachmentFileId])
    try {
      const record = await prisma.notice.create({
        data: { id: randomUUID(), ...data, author },
        include: noticeInclude,
      })
      return toNotice(record)
    } catch (error) {
      if (shouldPublishAttachment) {
        await removeUnusedNoticeAttachmentPermissions([data.attachmentFileId])
      }
      throw error
    }
  },

  async update(id: string, input: NoticeInput): Promise<Notice | null> {
    const data = await prepareInput(input)
    const previous = await prisma.notice.findUnique({
      where: { id },
      select: { attachmentFileId: true },
    })
    if (!previous) return null
    const shouldPublishAttachment =
      statusHasPublicAttachment(data.status) && Boolean(data.attachmentFileId)
    await publishNoticeAttachmentsIfNeeded(data.status, [data.attachmentFileId])
    let revoked: string[] = []
    try {
      const oldAttachmentWillBeHidden =
        previous.attachmentFileId &&
        (previous.attachmentFileId !== data.attachmentFileId ||
          !statusHasPublicAttachment(data.status))
      if (oldAttachmentWillBeHidden) {
        revoked = await removeUnusedNoticeAttachmentPermissions(
          [previous.attachmentFileId],
          [id]
        )
      }
      const result = await prisma.notice.updateMany({ where: { id }, data })
      if (result.count === 0) throw new Error("Notice disappeared during update.")
      const record = await prisma.notice.findUniqueOrThrow({
        where: { id },
        include: noticeInclude,
      })
      return toNotice(record)
    } catch (error) {
      await restoreNoticeAttachmentPermissions(revoked)
      if (shouldPublishAttachment) {
        await removeUnusedNoticeAttachmentPermissions([data.attachmentFileId])
      }
      throw error
    }
  },

  async remove(ids: string[]): Promise<void> {
    const records = await prisma.notice.findMany({
      where: { id: { in: ids } },
      select: { attachmentFileId: true },
    })
    const revoked = await removeUnusedNoticeAttachmentPermissions(
      records.map((record) => record.attachmentFileId),
      ids
    )
    try {
      await prisma.notice.deleteMany({ where: { id: { in: ids } } })
    } catch (error) {
      await restoreNoticeAttachmentPermissions(revoked)
      throw error
    }
  },

  async setStatus(ids: string[], status: NoticeStatus): Promise<void> {
    if (!statuses.has(status)) throw new Error("নোটিশের স্ট্যাটাস সঠিক নয়।")
    const records = await prisma.notice.findMany({
      where: { id: { in: ids } },
      select: { attachmentFileId: true, status: true },
    })
    const fileIds = records.map((record) => record.attachmentFileId)
    const shouldPublish = statusHasPublicAttachment(status)
    await publishNoticeAttachmentsIfNeeded(status, fileIds)
    let revoked: string[] = []
    try {
      if (!shouldPublish) {
        revoked = await removeUnusedNoticeAttachmentPermissions(fileIds, ids)
      }
      await prisma.notice.updateMany({
        where: { id: { in: ids } },
        data: {
          status,
          ...(status === "published" ? { publishedAt: new Date() } : {}),
        },
      })
    } catch (error) {
      await restoreNoticeAttachmentPermissions(revoked)
      if (shouldPublish) await removeUnusedNoticeAttachmentPermissions(fileIds)
      throw error
    }
  },

  async setPinned(ids: string[], pinned: boolean): Promise<void> {
    await prisma.notice.updateMany({ where: { id: { in: ids } }, data: { pinned } })
  },
}

export type { Notice, NoticeInput, NoticeStatus }
