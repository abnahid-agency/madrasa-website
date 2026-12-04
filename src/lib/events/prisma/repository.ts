import "server-only"

import { EventStatus as PrismaEventStatus, Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import type { EventRepository } from "../repository"
import type { Event, EventInput, EventListFilters, EventListResult } from "../types"

const eventInclude = {
  coverImage: true,
  galleryAlbum: {
    include: {
      images: {
        include: { mediaAsset: true },
        orderBy: { sortOrder: "asc" as const },
      },
    },
  },
} satisfies Prisma.EventInclude

type EventRecord = Prisma.EventGetPayload<{ include: typeof eventInclude }>

function mapEvent(record: EventRecord): Event {
  return {
    id: record.id,
    slug: record.slug,
    titleBn: record.titleBn,
    titleEn: record.titleEn ?? "",
    shortDescBn: record.shortDescBn ?? "",
    shortDescEn: record.shortDescEn ?? "",
    bodyBn: record.bodyBn ?? "",
    bodyEn: record.bodyEn ?? "",
    eventDate: record.eventDate.toISOString(),
    locationBn: record.locationBn ?? "",
    locationEn: record.locationEn ?? "",
    status: record.status,
    publishedAt: record.publishedAt?.toISOString() ?? null,
    coverImageId: record.coverImageId,
    coverImageUrl: record.coverImage?.url ?? null,
    coverImageThumbnailUrl: record.coverImage?.thumbnailUrl ?? null,
    coverImageAltBn: record.coverImageAltBn || record.coverImage?.altText || "",
    coverImageAltEn: record.coverImageAltEn || record.coverImage?.altTextEn || "",
    gallery: record.galleryAlbum?.images.map((image) => ({
      id: image.id,
      mediaAssetId: image.mediaAssetId,
      url: image.mediaAsset.url,
      thumbnailUrl: image.mediaAsset.thumbnailUrl,
      altBn: image.altBn ?? image.mediaAsset.altText ?? "",
      altEn: image.altEn ?? image.mediaAsset.altText ?? "",
      captionBn: image.captionBn ?? "",
      captionEn: image.captionEn ?? "",
      sortOrder: image.sortOrder,
    })) ?? [],
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  }
}

function galleryCreate(input: EventInput) {
  return input.gallery.map((image, index) => {
    if (!image.mediaAssetId) {
      throw new Error("ইভেন্ট গ্যালারির প্রতিটি ছবির একটি মিডিয়া অ্যাসেট আইডি থাকতে হবে।")
    }
    return {
      mediaAsset: { connect: { id: image.mediaAssetId } },
      sortOrder: image.sortOrder ?? index,
      captionBn: image.captionBn || null,
      captionEn: image.captionEn || null,
      altBn: image.altBn || null,
      altEn: image.altEn || null,
    }
  })
}

function eventFields(input: EventInput) {
  return {
    slug: input.slug,
    titleBn: input.titleBn,
    titleEn: input.titleEn || null,
    shortDescBn: input.shortDescBn || null,
    shortDescEn: input.shortDescEn || null,
    bodyBn: input.bodyBn || null,
    bodyEn: input.bodyEn || null,
    eventDate: new Date(input.eventDate),
    locationBn: input.locationBn || null,
    locationEn: input.locationEn || null,
    status: input.status,
    publishedAt: input.publishedAt ? new Date(input.publishedAt) : null,
    coverImageAltBn: input.coverImageAltBn,
    coverImageAltEn: input.coverImageAltEn,
  }
}

function eventData(input: EventInput): Prisma.EventCreateInput {
  return {
    ...eventFields(input),
    ...(input.coverImageId ? { coverImage: { connect: { id: input.coverImageId } } } : {}),
    ...(input.gallery.length ? {
      galleryAlbum: {
        create: {
          titleBn: input.titleBn,
          titleEn: input.titleEn || null,
          descriptionBn: input.shortDescBn || null,
          status: input.status,
          images: { create: galleryCreate(input) },
        },
      },
    } : {}),
  }
}

function eventUpdateData(input: EventInput): Prisma.EventUpdateInput {
  return {
    ...eventFields(input),
    coverImage: input.coverImageId
      ? { connect: { id: input.coverImageId } }
      : { disconnect: true },
  }
}

export class PrismaEventRepository implements EventRepository {
  async list(filters: EventListFilters = {}): Promise<EventListResult> {
    const page = Math.max(1, filters.page ?? 1)
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 10))
    const query = filters.query?.trim()
    const status = filters.publishedOnly
      ? PrismaEventStatus.PUBLISHED
      : filters.status && filters.status !== "ALL"
        ? filters.status
        : undefined
    const where: Prisma.EventWhereInput = {
      ...(status ? { status } : {}),
      ...(query ? {
        OR: [
          { titleBn: { contains: query, mode: "insensitive" } },
          { titleEn: { contains: query, mode: "insensitive" } },
          { slug: { contains: query, mode: "insensitive" } },
        ],
      } : {}),
    }
    const [records, total] = await prisma.$transaction([
      prisma.event.findMany({
        where,
        include: eventInclude,
        orderBy: { eventDate: filters.sort === "asc" ? "asc" : "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.event.count({ where }),
    ])
    return { items: records.map(mapEvent), total, page, pageSize }
  }

  async getById(id: string): Promise<Event | null> {
    const record = await prisma.event.findUnique({ where: { id }, include: eventInclude })
    return record ? mapEvent(record) : null
  }

  async getBySlug(slug: string): Promise<Event | null> {
    const record = await prisma.event.findUnique({ where: { slug }, include: eventInclude })
    return record ? mapEvent(record) : null
  }

  async create(input: EventInput): Promise<Event> {
    const record = await prisma.event.create({ data: eventData(input), include: eventInclude })
    return mapEvent(record)
  }

  async update(id: string, input: EventInput): Promise<Event | null> {
    const existing = await prisma.event.findUnique({ where: { id }, select: { id: true, galleryAlbum: { select: { id: true } } } })
    if (!existing) return null
    const gallery = galleryCreate(input)
    const galleryData = input.gallery.length
      ? {
          upsert: {
            create: {
              titleBn: input.titleBn,
              titleEn: input.titleEn || null,
              descriptionBn: input.shortDescBn || null,
              status: input.status,
              images: { create: gallery },
            },
            update: {
              titleBn: input.titleBn,
              titleEn: input.titleEn || null,
              descriptionBn: input.shortDescBn || null,
              status: input.status,
              images: { deleteMany: {}, create: gallery },
            },
          },
        }
      : existing.galleryAlbum
        ? { delete: true }
        : undefined
    const record = await prisma.event.update({
      where: { id },
      data: { ...eventUpdateData(input), ...(galleryData ? { galleryAlbum: galleryData } : {}) },
      include: eventInclude,
    })
    return mapEvent(record)
  }

  async delete(id: string): Promise<boolean> {
    const result = await prisma.event.deleteMany({ where: { id } })
    return result.count > 0
  }

  async slugExists(slug: string, excludeId?: string): Promise<boolean> {
    const match = await prisma.event.findFirst({
      where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    })
    return Boolean(match)
  }
}
