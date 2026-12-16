"use server"

import { Prisma } from "@prisma/client"
import type { PostStatus } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { requirePermission } from "@/lib/admin-auth"
import { sanitizeNoticeBody } from "@/lib/notice-content"
import { prisma } from "@/lib/prisma"
import { transliterateBnToEn } from "@/lib/teacher-utils"
import { getPostRepository } from "@/lib/posts"
import { postInputSchema } from "@/lib/posts/schema"
import type { ContentPost, PostInput } from "@/lib/posts/types"

export type PostActionState = {
  error: string | null
  fieldErrors: Record<string, string[]>
}

const emptyState: PostActionState = { error: null, fieldErrors: {} }

function readInput(formData: FormData, current?: ContentPost): unknown {
  const text = (name: string) => String(formData.get(name) ?? "").trim()
  const status = text("status") as PostStatus
  const submittedDate = text("publishedAt")
  const parsedSubmittedDate = submittedDate ? new Date(submittedDate) : null
  let publishedAt: string | null = null
  if (status === "PUBLISHED") {
    publishedAt = parsedSubmittedDate
      ? Number.isNaN(parsedSubmittedDate.getTime())
        ? submittedDate
        : parsedSubmittedDate.toISOString()
      : current?.publishedAt ?? new Date().toISOString()
  }

  const eventDateValue = text("eventDate")
  const parsedEventDate = eventDateValue ? new Date(`${eventDateValue}T00:00:00.000Z`) : null
  const eventDate = parsedEventDate
    ? Number.isNaN(parsedEventDate.getTime())
      ? eventDateValue
      : parsedEventDate.toISOString()
    : null
  let images: unknown = []
  try {
    images = JSON.parse(String(formData.get("images") ?? "[]"))
  } catch {
    images = null
  }

  return {
    slug:
      text("slug") ||
      text("titleEn")
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/[\s-]+/g, "-") ||
      transliterateBnToEn(text("titleBn")).toLowerCase().replace(/[^a-z0-9-]/g, ""),
    type: text("type"),
    titleBn: text("titleBn"),
    titleEn: text("titleEn"),
    shortDescBn: text("shortDescBn"),
    shortDescEn: text("shortDescEn"),
    bodyBn: sanitizeNoticeBody(String(formData.get("bodyBn") ?? "")),
    bodyEn: sanitizeNoticeBody(String(formData.get("bodyEn") ?? "")),
    eventDate,
    eventDateLabelBn: text("eventDateLabelBn"),
    eventDateLabelEn: text("eventDateLabelEn"),
    eventTime: text("eventTime"),
    locationBn: text("locationBn"),
    locationEn: text("locationEn"),
    status,
    publishedAt,
    featuredImageUrl: text("featuredImageUrl") || null,
    featuredImageAltBn: text("featuredImageAltBn"),
    featuredImageAltEn: text("featuredImageAltEn"),
    featuredAssetId: text("featuredAssetId") || null,
    seoTitleBn: text("seoTitleBn"),
    seoTitleEn: text("seoTitleEn"),
    seoDescriptionBn: text("seoDescriptionBn"),
    seoDescriptionEn: text("seoDescriptionEn"),
    competitions: current?.competitions ?? [],
    images,
  }
}

async function validateAndSave(
  formData: FormData,
  id?: string
): Promise<{ state: PostActionState; post?: ContentPost }> {
  await requirePermission("content")
  const repository = getPostRepository()
  let current: ContentPost | null = null
  if (id) {
    try {
      current = await repository.getById(id)
    } catch (error) {
      console.error("Could not load post for editing.", error)
      return { state: { error: "পোস্টটি লোড করা যায়নি। আবার চেষ্টা করুন।", fieldErrors: {} } }
    }
    if (!current) return { state: { error: "পোস্টটি পাওয়া যায়নি।", fieldErrors: {} } }
  }

  const parsed = postInputSchema.safeParse(readInput(formData, current ?? undefined))
  if (!parsed.success) {
    return {
      state: {
        error: "ফর্মের তথ্য যাচাই করে আবার চেষ্টা করুন।",
        fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
      },
    }
  }
  const input: PostInput = parsed.data

  if (input.status === "PUBLISHED" && input.publishedAt && new Date(input.publishedAt) > new Date()) {
    return {
      state: {
        error: "ভবিষ্যতের প্রকাশের সময় নির্ধারণ করা যায় না।",
        fieldErrors: { publishedAt: ["এখন পর্যন্ত বা অতীতের সময় নির্বাচন করুন।"] },
      },
    }
  }
  if (await repository.slugExists(input.slug, id)) {
    return {
      state: {
        error: "এই স্লাগটি আগে থেকেই ব্যবহৃত হয়েছে।",
        fieldErrors: { slug: ["অন্য একটি স্লাগ ব্যবহার করুন।"] },
      },
    }
  }

  const assetIds = [
    ...(input.featuredAssetId ? [input.featuredAssetId] : []),
    ...input.images.flatMap((image) => (image.assetId ? [image.assetId] : [])),
  ]
  if (assetIds.length) {
    try {
      const assets = await prisma.imageKitAsset.findMany({
        where: { id: { in: [...new Set(assetIds)] }, deletedAt: null },
        select: { id: true, url: true, mimeType: true, category: true },
      })
      const byId = new Map(assets.map((asset) => [asset.id, asset]))
      if (
        byId.size !== new Set(assetIds).size ||
        assets.some(
          (asset) =>
            !["gallery", "events.posters"].includes(asset.category) ||
            asset.mimeType !== "image/webp"
        )
      ) {
        return {
          state: {
            error: "ছবির রেফারেন্স যাচাই করা যায়নি। ছবি আবার আপলোড করুন।",
            fieldErrors: {},
          },
        }
      }
      if (input.featuredAssetId) {
        input.featuredImageUrl = byId.get(input.featuredAssetId)!.url
      }
      input.images = input.images.map((image) => ({
        ...image,
        url: image.assetId ? byId.get(image.assetId)!.url : image.url,
      }))
    } catch (error) {
      console.error("Could not verify post image assets.", error)
      return { state: { error: "ছবির তথ্য যাচাই করা যায়নি। আবার চেষ্টা করুন।", fieldErrors: {} } }
    }
  }

  try {
    const post = id
      ? await repository.update(id, input)
      : await repository.create(input)
    if (!post) return { state: { error: "পোস্টটি আর পাওয়া যাচ্ছে না।", fieldErrors: {} } }
    revalidatePath("/admin/posts")
    revalidatePath("/posts")
    revalidatePath(`/posts/${post.slug}`)
    revalidatePath("/")
    if (current && current.slug !== post.slug) revalidatePath(`/posts/${current.slug}`)
    return { state: emptyState, post }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return {
        state: { error: "এই স্লাগটি আগে থেকেই ব্যবহৃত হয়েছে।", fieldErrors: { slug: ["অন্য একটি স্লাগ ব্যবহার করুন।"] } },
      }
    }
    console.error("Post save failed.", error)
    return { state: { error: "পোস্ট সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।", fieldErrors: {} } }
  }
}

export async function createPostAction(
  _previousState: PostActionState,
  formData: FormData
): Promise<PostActionState> {
  const result = await validateAndSave(formData)
  if (result.post) redirect(`/admin/posts/${result.post.id}?saved=1`)
  return result.state
}

export async function updatePostAction(
  id: string,
  _previousState: PostActionState,
  formData: FormData
): Promise<PostActionState> {
  const result = await validateAndSave(formData, id)
  if (result.post) redirect(`/admin/posts/${result.post.id}?saved=1`)
  return result.state
}

export async function deletePostAction(id: string): Promise<void> {
  await requirePermission("content")
  try {
    const post = await getPostRepository().getById(id)
    if (!post) throw new Error("Post not found.")
    const deleted = await getPostRepository().delete(id)
    if (!deleted) throw new Error("Post deletion did not find a matching record.")
    revalidatePath("/admin/posts")
    revalidatePath("/posts")
    revalidatePath(`/posts/${post.slug}`)
    revalidatePath("/")
  } catch (error) {
    console.error("Post deletion failed.", error)
    throw new Error("পোস্ট মুছে ফেলা যায়নি। আবার চেষ্টা করুন।")
  }
  redirect("/admin/posts?deleted=1")
}
