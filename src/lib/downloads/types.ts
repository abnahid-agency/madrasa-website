export type DownloadStatus = "DRAFT" | "PUBLISHED"

export type DownloadCategoryData = {
  id: string
  slug: string
  nameBn: string
  nameEn: string | null
  descriptionBn: string | null
  descriptionEn: string | null
  displayOrder: number
  isActive: boolean
}

export type DownloadClassData = {
  id: string
  slug: string
  nameBn: string
  nameEn: string | null
  displayOrder: number
  isActive: boolean
}

export type DownloadFileOption = {
  id: string
  name: string
  title: string
  mimeType: string
  size: number | null
  visibility: string
}

export type DownloadDocumentData = {
  id: string
  slug: string
  titleBn: string
  titleEn: string | null
  descriptionBn: string | null
  descriptionEn: string | null
  status: DownloadStatus
  publishedAt: string | null
  isFeatured: boolean
  displayOrder: number
  categoryId: string
  classId: string | null
  mediaFileId: string
  category: DownloadCategoryData
  schoolClass: DownloadClassData | null
  file: DownloadFileOption
  createdAt: string
  updatedAt: string
}

export type PublicDownloadData = {
  id: string
  slug: string
  titleBn: string
  titleEn: string | null
  descriptionBn: string | null
  descriptionEn: string | null
  publishedAt: string
  isFeatured: boolean
  displayOrder: number
  category: Pick<DownloadCategoryData, "slug" | "nameBn" | "nameEn">
  schoolClass: Pick<DownloadClassData, "slug" | "nameBn" | "nameEn"> | null
  file: Pick<DownloadFileOption, "name" | "mimeType" | "size">
}

export type DownloadAdminData = {
  categories: DownloadCategoryData[]
  classes: DownloadClassData[]
  documents: DownloadDocumentData[]
}

export type DownloadDocumentInput = {
  titleBn: string
  titleEn: string
  descriptionBn: string
  descriptionEn: string
  categoryId: string
  classId: string
  mediaFileId: string
  publishedAt: string
  status: DownloadStatus
  isFeatured: boolean
  displayOrder: number
}

export type DownloadCategoryInput = {
  nameBn: string
  nameEn: string
  descriptionBn: string
  descriptionEn: string
  displayOrder: number
  isActive: boolean
}

export type DownloadClassInput = {
  nameBn: string
  nameEn: string
  displayOrder: number
  isActive: boolean
}
