"use server"

import { revalidatePath } from "next/cache"
import { requirePermission } from "@/lib/admin-auth"
import { noticeService } from "@/lib/notices"
import type { NoticeInput, NoticeStatus } from "@/lib/mock-data/types"

function revalidateNotices() {
  revalidatePath("/")
  revalidatePath("/notices")
  revalidatePath("/admin")
  revalidatePath("/admin/notices")
}

function validateIds(ids: string[]) {
  if (!Array.isArray(ids) || ids.length === 0 || ids.some((id) => typeof id !== "string" || !id.trim())) {
    throw new Error("কমপক্ষে একটি বৈধ নোটিশ নির্বাচন করুন।")
  }
  return [...new Set(ids)]
}

export async function createNoticeAction(input: NoticeInput) {
  const session = await requirePermission("content")
  const notice = await noticeService.create(input, session.name)
  revalidateNotices()
  return notice
}

export async function updateNoticeAction(id: string, input: NoticeInput) {
  await requirePermission("content")
  if (typeof id !== "string" || !id.trim()) throw new Error("নোটিশ আইডি প্রয়োজন।")
  const notice = await noticeService.update(id, input)
  if (!notice) throw new Error("নোটিশটি পাওয়া যায়নি।")
  revalidateNotices()
  return notice
}

export async function removeNoticesAction(ids: string[]) {
  await requirePermission("content")
  await noticeService.remove(validateIds(ids))
  revalidateNotices()
}

export async function setNoticesStatusAction(ids: string[], status: NoticeStatus) {
  await requirePermission("content")
  await noticeService.setStatus(validateIds(ids), status)
  revalidateNotices()
}

export async function setNoticesPinnedAction(ids: string[], pinned: boolean) {
  await requirePermission("content")
  if (typeof pinned !== "boolean") throw new Error("পিনের অবস্থা সঠিক নয়।")
  await noticeService.setPinned(validateIds(ids), pinned)
  revalidateNotices()
}
