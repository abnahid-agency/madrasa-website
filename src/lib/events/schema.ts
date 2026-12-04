import { z } from "zod"

const eventImageUrlSchema = z.string().refine(
  (value) =>
    /^\/uploads\/events\/[a-f0-9]{64}(?:-thumb)?\.webp$/.test(value) ||
    /^https:\/\//.test(value),
  "সঠিক ছবি URL দিন।"
)

export const eventStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"])

export const eventInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "স্লাগ আবশ্যক।")
    .max(80, "স্লাগ সর্বোচ্চ ৮০ অক্ষরের হতে পারে।")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "স্লাগে শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন ব্যবহার করুন।"),
  titleBn: z.string().trim().min(1, "বাংলা শিরোনাম আবশ্যক।").max(200, "শিরোনাম সর্বোচ্চ ২০০ অক্ষরের হতে পারে।"),
  titleEn: z.string().trim().max(200, "শিরোনাম সর্বোচ্চ ২০০ অক্ষরের হতে পারে."),
  shortDescBn: z.string().trim().max(1000, "সংক্ষিপ্ত বিবরণ সর্বোচ্চ ১০০০ অক্ষরের হতে পারে।"),
  shortDescEn: z.string().trim().max(1000, "Short description must be 1000 characters or fewer."),
  bodyBn: z.string().trim().max(20000, "বিবরণ সর্বোচ্চ ২০০০০ অক্ষরের হতে পারে।"),
  bodyEn: z.string().trim().max(20000, "Description must be 20000 characters or fewer."),
  eventDate: z.string().datetime({ offset: true, message: "সঠিক তারিখ ও সময় দিন।" }),
  locationBn: z.string().trim().max(200, "স্থান সর্বোচ্চ ২০০ অক্ষরের হতে পারে।"),
  locationEn: z.string().trim().max(200, "Location must be 200 characters or fewer."),
  status: eventStatusSchema,
  publishedAt: z.string().datetime({ offset: true }).nullable(),
  coverImageId: z.string().nullable().optional(),
  coverImageUrl: eventImageUrlSchema.nullable(),
  coverImageThumbnailUrl: eventImageUrlSchema.nullable().optional(),
  coverImageAltBn: z.string().trim().max(300),
  coverImageAltEn: z.string().trim().max(300),
  gallery: z.array(z.object({
    id: z.string().min(1),
    mediaAssetId: z.string().optional(),
    url: eventImageUrlSchema,
    thumbnailUrl: eventImageUrlSchema.nullable().optional(),
    altBn: z.string().trim().max(300),
    altEn: z.string().trim().max(300),
    captionBn: z.string().trim().max(500),
    captionEn: z.string().trim().max(500),
    sortOrder: z.number().int().nonnegative(),
  })).max(50),
})

export const eventListFiltersSchema = z.object({
  query: z.string().trim().max(200).optional(),
  status: z.union([eventStatusSchema, z.literal("ALL")]).optional(),
  sort: z.enum(["asc", "desc"]).optional(),
  page: z.number().int().positive().optional(),
  pageSize: z.number().int().min(1).max(100).optional(),
  publishedOnly: z.boolean().optional(),
})
