export type EventStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED"

export type Event = {
  id: string
  slug: string
  titleBn: string
  titleEn: string
  shortDescBn: string
  shortDescEn: string
  bodyBn: string
  bodyEn: string
  eventDate: string
  locationBn: string
  locationEn: string
  status: EventStatus
  publishedAt: string | null
  coverImageId?: string | null
  coverImageUrl: string | null
  coverImageThumbnailUrl?: string | null
  coverImageAltBn: string
  coverImageAltEn: string
  gallery: EventGalleryImage[]
  createdAt: string
  updatedAt: string
}

export type EventGalleryImage = {
  id: string
  mediaAssetId?: string
  url: string
  thumbnailUrl?: string | null
  altBn: string
  altEn: string
  captionBn: string
  captionEn: string
  sortOrder: number
}

export type EventInput = Omit<Event, "id" | "createdAt" | "updatedAt">

export type EventListFilters = {
  query?: string
  status?: EventStatus | "ALL"
  sort?: "asc" | "desc"
  page?: number
  pageSize?: number
  publishedOnly?: boolean
}

export type EventListResult = {
  items: Event[]
  total: number
  page: number
  pageSize: number
}
