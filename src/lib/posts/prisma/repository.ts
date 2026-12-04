import "server-only"

import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import type { PostRepository } from "../repository"
import { contentCompetitionsSchema } from "../schema"
import type { ContentPost, PostImage, PostInput, PostListFilters, PostListResult } from "../types"

const postInclude = {
  featuredAsset: true,
  images: {
    include: { asset: true },
    orderBy: { sortOrder: "asc" as const },
  },
} satisfies Prisma.PostInclude

type PostRecord = Prisma.PostGetPayload<{ include: typeof postInclude }>

function mapPost(record: PostRecord): ContentPost {
  const competitions = record.competitions === null
    ? []
    : contentCompetitionsSchema.parse(record.competitions)
  return {
    id: record.id,
    slug: record.slug,
    type: record.type,
    titleBn: record.titleBn,
    titleEn: record.titleEn ?? "",
    shortDescBn: record.shortDescBn ?? "",
    shortDescEn: record.shortDescEn ?? "",
    bodyBn: record.bodyBn ?? "",
    bodyEn: record.bodyEn ?? "",
    eventDate: record.eventDate?.toISOString() ?? null,
    eventDateLabelBn: record.eventDateLabelBn ?? "",
    eventDateLabelEn: record.eventDateLabelEn ?? "",
    eventTime: record.eventTime ?? "",
    locationBn: record.locationBn ?? "",
    locationEn: record.locationEn ?? "",
    status: record.status,
    publishedAt: record.publishedAt?.toISOString() ?? null,
    featuredImageUrl: record.featuredAsset?.url ?? record.featuredImageUrl,
    featuredImageAltBn: record.featuredImageAltBn,
    featuredImageAltEn: record.featuredImageAltEn || "",
    featuredAssetId: record.featuredAssetId,
    seoTitleBn: record.seoTitleBn ?? "",
    seoTitleEn: record.seoTitleEn ?? "",
    seoDescriptionBn: record.seoDescriptionBn ?? "",
    seoDescriptionEn: record.seoDescriptionEn ?? "",
    competitions,
    images: record.images.map((image): PostImage => ({
      id: image.id,
      assetId: image.assetId,
      url: image.asset?.url ?? image.url,
      sortOrder: image.sortOrder,
      altBn: image.altBn,
      altEn: image.altEn || "",
      captionBn: image.captionBn ?? "",
      captionEn: image.captionEn ?? "",
    })),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  }
}

function postFields(input: PostInput): Prisma.PostCreateInput {
  const {
    featuredAssetId,
    images,
    eventDate,
    publishedAt,
    ...fields
  } = input
  return {
    ...fields,
    eventDate: eventDate ? new Date(eventDate) : null,
    publishedAt: publishedAt ? new Date(publishedAt) : null,
    featuredAsset: featuredAssetId ? { connect: { id: featuredAssetId } } : undefined,
    images: {
      create: images.map((image) => ({
        url: image.url,
        sortOrder: image.sortOrder,
        altBn: image.altBn,
        altEn: image.altEn,
        captionBn: image.captionBn || null,
        captionEn: image.captionEn || null,
        ...(image.assetId ? { asset: { connect: { id: image.assetId } } } : {}),
      })),
    },
  }
}

function postUpdateFields(input: PostInput): Prisma.PostUpdateInput {
  const {
    featuredAssetId,
    images,
    eventDate,
    publishedAt,
    ...fields
  } = input
  return {
    ...fields,
    eventDate: eventDate ? new Date(eventDate) : null,
    publishedAt: publishedAt ? new Date(publishedAt) : null,
    featuredAsset: featuredAssetId ? { connect: { id: featuredAssetId } } : { disconnect: true },
    images: {
      deleteMany: {},
      create: images.map((image) => ({
        url: image.url,
        sortOrder: image.sortOrder,
        altBn: image.altBn,
        altEn: image.altEn,
        captionBn: image.captionBn || null,
        captionEn: image.captionEn || null,
        ...(image.assetId ? { asset: { connect: { id: image.assetId } } } : {}),
      })),
    },
  }
}

function publishedWhere(now: Date): Prisma.PostWhereInput {
  return {
    status: "PUBLISHED",
    OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
  }
}

export class PrismaPostRepository implements PostRepository {
  async list(filters: PostListFilters = {}): Promise<PostListResult> {
    const page = Math.max(1, filters.page ?? 1)
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 12))
    const query = filters.query?.trim()
    const where: Prisma.PostWhereInput = {
      ...(filters.publishedOnly
        ? publishedWhere(new Date())
        : filters.status && filters.status !== "ALL"
          ? { status: filters.status }
          : {}),
      ...(filters.type && filters.type !== "ALL" ? { type: filters.type } : {}),
      ...(query
        ? {
            OR: [
              { titleBn: { contains: query, mode: "insensitive" } },
              { titleEn: { contains: query, mode: "insensitive" } },
              { slug: { contains: query, mode: "insensitive" } },
            ],
          }
        : {}),
    }
    const [records, total] = await prisma.$transaction([
      prisma.post.findMany({
        where,
        include: postInclude,
        orderBy: [{ publishedAt: { sort: "desc", nulls: "last" } }, { updatedAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.post.count({ where }),
    ])
    return { items: records.map(mapPost), total, page, pageSize }
  }

  async getById(id: string): Promise<ContentPost | null> {
    const record = await prisma.post.findUnique({ where: { id }, include: postInclude })
    return record ? mapPost(record) : null
  }

  async getBySlug(slug: string, onlyPublished = false): Promise<ContentPost | null> {
    const record = await prisma.post.findFirst({
      where: { slug, ...(onlyPublished ? publishedWhere(new Date()) : {}) },
      include: postInclude,
    })
    return record ? mapPost(record) : null
  }

  async getSlugRedirect(slug: string): Promise<string | null> {
    const record = await prisma.postSlugRedirect.findUnique({
      where: { fromSlug: slug },
      select: { toSlug: true },
    })
    return record?.toSlug ?? null
  }

  async stats() {
    const now = new Date()
    const [total, published, drafts, events] = await Promise.all([
      prisma.post.count(),
      prisma.post.count({ where: publishedWhere(now) }),
      prisma.post.count({ where: { status: "DRAFT" } }),
      prisma.post.count({ where: { type: "EVENT" } }),
    ])
    return { total, published, drafts, events }
  }

  async create(input: PostInput): Promise<ContentPost> {
    const record = await prisma.post.create({ data: postFields(input), include: postInclude })
    return mapPost(record)
  }

  async update(id: string, input: PostInput): Promise<ContentPost | null> {
    try {
      const record = await prisma.$transaction(async (transaction) => {
        const existing = await transaction.post.findUnique({
          where: { id },
          select: { slug: true },
        })
        if (!existing) return null
        const updated = await transaction.post.update({
          where: { id },
          data: postUpdateFields(input),
          include: postInclude,
        })
        if (existing.slug !== input.slug) {
          await transaction.postSlugRedirect.updateMany({
            where: { toSlug: existing.slug },
            data: { toSlug: input.slug },
          })
          await transaction.postSlugRedirect.deleteMany({ where: { fromSlug: input.slug } })
          await transaction.postSlugRedirect.upsert({
            where: { fromSlug: existing.slug },
            create: { fromSlug: existing.slug, toSlug: input.slug },
            update: { toSlug: input.slug },
          })
        }
        return updated
      })
      if (!record) return null
      return mapPost(record)
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return null
      throw error
    }
  }

  async delete(id: string): Promise<boolean> {
    const result = await prisma.post.deleteMany({ where: { id } })
    return result.count > 0
  }

  async slugExists(slug: string, excludeId?: string): Promise<boolean> {
    const record = await prisma.post.findFirst({
      where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    })
    return Boolean(record)
  }
}
