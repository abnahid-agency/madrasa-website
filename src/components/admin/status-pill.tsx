import { NOTICE_STATUS_META } from "@/lib/mock-data/notice-meta"
import type { NoticeStatus } from "@/lib/mock-data/types"

/**
 * Status pill for a notice (প্রকাশিত / খসড়া / নির্ধারিত / আর্কাইভ).
 * Presentation metadata comes from notice-meta.ts so the dashboard and the
 * notice table always render the same labels/colors.
 */
export function StatusPill({ status }: { status: NoticeStatus }) {
  const meta = NOTICE_STATUS_META[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-label-sm whitespace-nowrap ${meta.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden />
      {meta.label}
    </span>
  )
}
