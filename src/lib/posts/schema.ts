import { z } from "zod"

const imageUrlSchema = z.string().trim().min(1).max(2048).refine((value) => {
  if (value.startsWith("/images/") || value.startsWith("/uploads/events/")) return true
  try {
    return new URL(value).protocol === "https:"
  } catch {
    return false
  }
}, "ছবির URL সঠিক নয়।")

export const postTypeSchema = z.enum([
  "GENERAL",
  "EVENT",
  "NEWS",
  "ANNOUNCEMENT",
  "CAMPUS_ACTIVITY",
  "EDUCATIONAL_PROGRAM",
  "COMPETITION",
  "GALLERY",
])
export const postStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"])
const localizedTextSchema = z.object({ bn: z.string(), en: z.string() })
export const contentCompetitionsSchema = z.array(z.object({
  id: z.string().min(1),
  name: localizedTextSchema,
  results: z.array(z.object({
    position: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    studentName: localizedTextSchema,
    className: localizedTextSchema.optional(),
    award: localizedTextSchema.optional(),
  })),
}))

export const postInputSchema = z.object({
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  type: postTypeSchema,
  titleBn: z.string().trim().min(1).max(200),
  titleEn: z.string().trim().max(200),
  shortDescBn: z.string().trim().max(1000),
  shortDescEn: z.string().trim().max(1000),
  bodyBn: z.string().max(40000),
  bodyEn: z.string().max(40000),
  eventDate: z.string().nullable(),
  eventDateLabelBn: z.string().trim().max(100),
  eventDateLabelEn: z.string().trim().max(100),
  eventTime: z.string().trim().max(100),
  locationBn: z.string().trim().max(200),
  locationEn: z.string().trim().max(200),
  status: postStatusSchema,
  publishedAt: z.string().datetime({ offset: true }).nullable(),
  featuredImageUrl: imageUrlSchema.nullable(),
  featuredImageAltBn: z.string().trim().max(300),
  featuredImageAltEn: z.string().trim().max(300),
  featuredAssetId: z.string().nullable(),
  seoTitleBn: z.string().trim().max(200),
  seoTitleEn: z.string().trim().max(200),
  seoDescriptionBn: z.string().trim().max(500),
  seoDescriptionEn: z.string().trim().max(500),
  competitions: contentCompetitionsSchema.max(100),
  images: z.array(z.object({
    id: z.string().min(1).max(100),
    assetId: z.string().nullable(),
    url: imageUrlSchema,
    sortOrder: z.number().int().nonnegative(),
    altBn: z.string().trim().max(300),
    altEn: z.string().trim().max(300),
    captionBn: z.string().trim().max(500),
    captionEn: z.string().trim().max(500),
  })).max(50),
})

export const postListFiltersSchema = z.object({
  query: z.string().trim().max(200).optional(),
  type: z.union([postTypeSchema, z.literal("ALL")]).optional(),
  status: z.union([postStatusSchema, z.literal("ALL")]).optional(),
  page: z.number().int().positive().optional(),
  pageSize: z.number().int().min(1).max(100).optional(),
  publishedOnly: z.boolean().optional(),
})
