import type { NoticeCategoryId, NoticeStatus } from "./types"

/**
 * Presentation metadata for notice categories and statuses.
 * Shared by the dashboard cards and the notice management table so both
 * pages render identical chips/pills from one source of truth.
 */

export type CategoryMeta = {
  id: NoticeCategoryId
  label: string
  /** Chip background/text classes. */
  chip: string
  /** Dot color class rendered inside the chip. */
  dot: string
}

export const NOTICE_CATEGORIES: CategoryMeta[] = [
  {
    id: "academic",
    label: "একাডেমিক / দাখিল",
    chip: "bg-admin-secondary-container text-admin-on-secondary-container",
    dot: "bg-admin-secondary",
  },
  {
    id: "hifz",
    label: "হিফজ বিভাগ",
    chip: "bg-admin-secondary-container text-admin-on-secondary-container",
    dot: "bg-admin-secondary",
  },
  {
    id: "admin",
    label: "প্রশাসনিক",
    chip: "bg-slate-100 text-slate-700",
    dot: "bg-slate-500",
  },
  {
    id: "exam",
    label: "পরীক্ষা ও ফি",
    chip: "bg-admin-tertiary-fixed text-admin-on-tertiary-fixed-variant",
    dot: "bg-admin-tertiary-container",
  },
  {
    id: "parents",
    label: "অভিভাবক ও পরামর্শ",
    chip: "bg-blue-50 text-blue-700",
    dot: "bg-blue-600",
  },
  {
    id: "sports",
    label: "সহ-শিক্ষা ও ক্রীড়া",
    chip: "bg-amber-50 text-amber-800",
    dot: "bg-amber-600",
  },
]

export function categoryMeta(id: NoticeCategoryId): CategoryMeta {
  return NOTICE_CATEGORIES.find((category) => category.id === id) ?? NOTICE_CATEGORIES[0]
}

export type StatusMeta = {
  label: string
  /** Pill classes (border included). */
  pill: string
  dot: string
}

export const NOTICE_STATUS_META: Record<NoticeStatus, StatusMeta> = {
  published: {
    label: "প্রকাশিত",
    pill: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    dot: "bg-emerald-600",
  },
  draft: {
    label: "খসড়া",
    pill: "bg-amber-50 text-amber-700 border border-amber-200",
    dot: "bg-amber-600",
  },
  scheduled: {
    label: "নির্ধারিত",
    pill: "bg-blue-50 text-blue-700 border border-blue-200",
    dot: "bg-blue-600",
  },
  archived: {
    label: "আর্কাইভ",
    pill: "bg-slate-100 text-slate-600 border border-slate-200",
    dot: "bg-slate-500",
  },
}
