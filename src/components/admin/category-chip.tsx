import { categoryMeta } from "@/lib/mock-data/notice-meta"
import type { NoticeCategoryId } from "@/lib/mock-data/types"

/**
 * Category chip for a notice (একাডেমিক / হিফজ / প্রশাসনিক ...).
 * Presentation metadata comes from notice-meta.ts — single source of truth.
 */
export function CategoryChip({ category }: { category: NoticeCategoryId }) {
  const meta = categoryMeta(category)
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-label-sm whitespace-nowrap ${meta.chip}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden />
      {meta.label}
    </span>
  )
}
