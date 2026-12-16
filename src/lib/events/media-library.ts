import "server-only"

import { prisma } from "@/lib/prisma"
import type { EventMediaAsset } from "./media-types"

function mapAsset(asset: {
  id: string
  storageKey: string
  url: string
  thumbnailUrl: string | null
  mimeType: string
  sizeBytes: number
  width: number | null
  height: number | null
  altText: string | null
  altTextEn: string | null
  createdAt: Date
}): EventMediaAsset {
  return {
    id: asset.id,
    storageKey: asset.storageKey,
    url: asset.url,
    thumbnailUrl: asset.thumbnailUrl,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    width: asset.width,
    height: asset.height,
    altText: asset.altText ?? "",
    altTextEn: asset.altTextEn ?? "",
    createdAt: asset.createdAt.toISOString(),
  }
}

export async function findEventMediaByKey(storageKey: string): Promise<EventMediaAsset | null> {
  const asset = await prisma.mediaAsset.findUnique({ where: { storageKey } })
  return asset ? mapAsset(asset) : null
}

export async function listEventMedia(query = ""): Promise<EventMediaAsset[]> {
  const assets = await prisma.mediaAsset.findMany({
    where: query ? {
      OR: [
        { storageKey: { contains: query, mode: "insensitive" } },
        { altText: { contains: query, mode: "insensitive" } },
        { altTextEn: { contains: query, mode: "insensitive" } },
      ],
    } : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
  })
  return assets.map(mapAsset)
}

export async function createEventMediaAsset(
  input: Omit<EventMediaAsset, "id" | "createdAt">,
  uploadedById: string
): Promise<EventMediaAsset> {
  const asset = await prisma.mediaAsset.upsert({
    where: { storageKey: input.storageKey },
    create: { ...input, uploadedById },
    update: {},
  })
  return mapAsset(asset)
}
