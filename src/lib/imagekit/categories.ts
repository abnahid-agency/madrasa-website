import type { DriveCategoryId } from "@/lib/drive/categories"

const MB = 1024 * 1024

export const IMAGEKIT_IMAGE_CATEGORIES = [
  "teachers.profiles",
  "administration.profiles",
  "events.posters",
  "gallery",
] as const satisfies readonly DriveCategoryId[]

export type ImageKitImageCategory = (typeof IMAGEKIT_IMAGE_CATEGORIES)[number]

export const IMAGEKIT_CATEGORY_CONFIG: Record<
  ImageKitImageCategory,
  {
    folder: string
    maxBytes: number
    mimeTypes: readonly string[]
  }
> = {
  "teachers.profiles": {
    folder: "madrasa/teachers/profiles",
    maxBytes: 8 * MB,
    mimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  "administration.profiles": {
    folder: "madrasa/administration/profiles",
    maxBytes: 8 * MB,
    mimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  "events.posters": {
    folder: "madrasa/events/posters",
    maxBytes: 10 * MB,
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  },
  gallery: {
    folder: "madrasa/gallery",
    maxBytes: 10 * MB,
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  },
}

export function isImageKitImageCategory(value: string): value is ImageKitImageCategory {
  return (IMAGEKIT_IMAGE_CATEGORIES as readonly string[]).includes(value)
}

export type ImageKitAsset = {
  id: string
  imageKitFileId: string
  name: string
  filePath: string
  url: string
  mimeType: string
  size: number
  category: ImageKitImageCategory
  ownerId: string
  ownerName: string
  uploadedAt: string
  updatedAt: string
}

export type ImageKitUploadAuthorization = {
  token: string
  expire: number
  signature: string
  publicKey: string
  uploadId: string
  fileName: string
  folder: string
  maxFileSizeBytes: number
  allowedMimeTypes: readonly string[]
}
