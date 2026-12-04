"use server"

import { Prisma } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { requirePermission } from "@/lib/admin-auth"
import { getEventRepository } from "@/lib/events"
import { eventInputSchema } from "@/lib/events/schema"
import type { Event, EventInput } from "@/lib/events/types"
import type { EventRepository } from "@/lib/events/repository"

export type EventActionState = {
  error: string | null
  fieldErrors: Record<string, string[]>
}

function readEventInput(formData: FormData, previousPublishedAt: string | null): unknown {
  const dateValue = String(formData.get("eventDate") ?? "")
  const eventDate = new Date(dateValue)
  const status = formData.get("published") === "on" ? "PUBLISHED" : "DRAFT"
  const galleryValue = String(formData.get("gallery") ?? "[]")
  let gallery: unknown = []
  try {
    gallery = JSON.parse(galleryValue)
  } catch {
    gallery = null
  }

  return {
    slug: String(formData.get("slug") ?? "").trim(),
    titleBn: String(formData.get("titleBn") ?? ""),
    titleEn: String(formData.get("titleEn") ?? ""),
    shortDescBn: String(formData.get("shortDescBn") ?? ""),
    shortDescEn: String(formData.get("shortDescEn") ?? ""),
    bodyBn: String(formData.get("bodyBn") ?? ""),
    bodyEn: String(formData.get("bodyEn") ?? ""),
    eventDate: Number.isNaN(eventDate.getTime()) ? dateValue : eventDate.toISOString(),
    locationBn: String(formData.get("locationBn") ?? ""),
    locationEn: String(formData.get("locationEn") ?? ""),
    status,
    publishedAt: status === "PUBLISHED" ? previousPublishedAt ?? new Date().toISOString() : null,
    coverImageId: String(formData.get("coverImageId") ?? "").trim() || null,
    coverImageUrl: String(formData.get("coverImageUrl") ?? "").trim() || null,
    coverImageThumbnailUrl: String(formData.get("coverImageThumbnailUrl") ?? "").trim() || null,
    coverImageAltBn: String(formData.get("coverImageAltBn") ?? ""),
    coverImageAltEn: String(formData.get("coverImageAltEn") ?? ""),
    gallery,
  } satisfies Record<string, unknown>
}

async function validateAndSave(formData: FormData, id?: string): Promise<EventActionState> {
  await requirePermission("content")
  let repository: EventRepository
  let existing: Event | null
  try {
    repository = getEventRepository()
    existing = id ? await repository.getById(id) : null
  } catch (error) {
    console.error("Could not load event data for saving.", error)
    return { error: "ইভেন্টের তথ্য লোড করা যায়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।", fieldErrors: {} }
  }
  if (id && !existing) return { error: "ইভেন্টটি পাওয়া যায়নি।", fieldErrors: {} }

  const parsed = eventInputSchema.safeParse(readEventInput(formData, existing?.publishedAt ?? null))
  if (!parsed.success) {
    return {
      error: "ফর্মের তথ্যগুলো যাচাই করে আবার চেষ্টা করুন।",
      fieldErrors: parsed.error.flatten().fieldErrors,
    }
  }
  const conflict = async (): Promise<EventActionState> => {
    let suffix = 2
    const slugBase = parsed.data.slug.slice(0, 77).replace(/-+$/g, "")
    let suggestion = `${slugBase}-2`
    while (await repository.slugExists(suggestion, id)) {
      suffix += 1
      const ending = `-${suffix}`
      suggestion = `${slugBase.slice(0, 80 - ending.length).replace(/-+$/g, "")}${ending}`
    }
    return {
      error: `এই স্লাগটি ব্যবহৃত হয়েছে। প্রস্তাবিত স্লাগ: ${suggestion}`,
      fieldErrors: { slug: [`এই স্লাগটি ব্যবহৃত হয়েছে। ${suggestion} ব্যবহার করে চেষ্টা করুন।`] },
    }
  }
  try {
    if (await repository.slugExists(parsed.data.slug, id)) {
      return conflict()
    }
  } catch (error) {
    console.error("Could not check event slug uniqueness.", error)
    return { error: "স্লাগ যাচাই করা যায়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।", fieldErrors: {} }
  }

  const input: EventInput = parsed.data
  try {
    if (id) {
      const updated = await repository.update(id, input)
      if (!updated) return { error: "ইভেন্টটি আর পাওয়া যাচ্ছে না।", fieldErrors: {} }
    } else {
      await repository.create(input)
    }
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002" &&
      String(error.meta?.target ?? "").toLowerCase().includes("slug")
    ) {
      return conflict()
    }
    console.error("Event save failed.", error)
    return { error: "ইভেন্ট সংরক্ষণ করা যায়নি। সার্ভার সংযোগ যাচাই করে আবার চেষ্টা করুন।", fieldErrors: {} }
  }

  revalidatePath("/admin/events")
  revalidatePath("/")
  revalidatePath("/posts")
  revalidatePath(`/posts/${parsed.data.slug}`)
  revalidatePath("/events")
  revalidatePath(`/events/${parsed.data.slug}`)
  if (existing && existing.slug !== parsed.data.slug) {
    revalidatePath(`/posts/${existing.slug}`)
    revalidatePath(`/events/${existing.slug}`)
  }
  return { error: null, fieldErrors: {} }
}

export async function createEventAction(
  _previousState: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const result = await validateAndSave(formData)
  if (!result.error) redirect("/admin/events?saved=1")
  return result
}

export async function updateEventAction(
  id: string,
  _previousState: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const result = await validateAndSave(formData, id)
  if (!result.error) redirect("/admin/events?saved=1")
  return result
}

export async function deleteEventAction(
  id: string,
  _previousState: { error: string | null },
  _formData: FormData
): Promise<{ error: string | null }> {
  void _previousState
  void _formData
  await requirePermission("content")
  try {
    const repository = getEventRepository()
    const event = await repository.getById(id)
    if (!event) return { error: "ইভেন্টটি পাওয়া যায়নি।" }
    const deleted = await repository.delete(id)
    if (!deleted) return { error: "ইভেন্টটি আর পাওয়া যাচ্ছে না।" }
    revalidatePath("/admin/events")
    revalidatePath("/")
    revalidatePath("/posts")
    revalidatePath(`/posts/${event.slug}`)
    revalidatePath("/events")
    revalidatePath(`/events/${event.slug}`)
    return { error: null }
  } catch (error) {
    console.error("Event deletion failed.", error)
    return { error: "ইভেন্ট মুছে ফেলা যায়নি। আবার চেষ্টা করুন।" }
  }
}
