import type { PostStatus, PostType } from "@prisma/client"
import type { LocalizedText } from "@/lib/i18n"

export type ContentCompetition = {
  id: string
  name: LocalizedText
  results: Array<{
    position: 1 | 2 | 3
    studentName: LocalizedText
    className?: LocalizedText
    award?: LocalizedText
  }>
}

export type PostImage = {
  id: string
  assetId: string | null
  url: string
  sortOrder: number
  altBn: string
  altEn: string
  captionBn: string
  captionEn: string
}

export type ContentPost = {
  id: string
  slug: string
  type: PostType
  titleBn: string
  titleEn: string
  shortDescBn: string
  shortDescEn: string
  bodyBn: string
  bodyEn: string
  eventDate: string | null
  eventDateLabelBn: string
  eventDateLabelEn: string
  eventTime: string
  locationBn: string
  locationEn: string
  status: PostStatus
  publishedAt: string | null
  featuredImageUrl: string | null
  featuredImageAltBn: string
  featuredImageAltEn: string
  featuredAssetId: string | null
  seoTitleBn: string
  seoTitleEn: string
  seoDescriptionBn: string
  seoDescriptionEn: string
  competitions: ContentCompetition[]
  images: PostImage[]
  createdAt: string
  updatedAt: string
}

export type PostImageInput = Omit<PostImage, "id"> & { id?: string }
export type PostInput = Omit<ContentPost, "id" | "images" | "createdAt" | "updatedAt"> & {
  images: PostImageInput[]
}

export type PostListFilters = {
  query?: string
  type?: PostType | "ALL"
  status?: PostStatus | "ALL"
  page?: number
  pageSize?: number
  publishedOnly?: boolean
}

export type PostListResult = {
  items: ContentPost[]
  total: number
  page: number
  pageSize: number
}

export type PostDashboardStats = {
  total: number
  published: number
  drafts: number
  events: number
}
