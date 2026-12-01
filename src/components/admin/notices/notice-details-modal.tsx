"use client"

import { X } from "lucide-react"
import { CategoryChip } from "@/components/admin/category-chip"
import { StatusPill } from "@/components/admin/status-pill"
import { AttachmentChip } from "@/components/admin/attachment-chip"
import { NoticeAttachmentDisplay } from "@/components/notices/notice-attachment"
import { formatBnDate, formatBnNumber, toBnDigits } from "@/lib/bn-format"
import type { Notice } from "@/lib/mock-data/types"

/**
 * Read-only notice preview (details view), opened from the table's eye action.
 */
export function NoticeDetailsModal({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="নোটিশের বিস্তারিত"
    >
      <button type="button" aria-label="বন্ধ করুন" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-admin-surface-container-lowest shadow-xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-admin-outline-variant/60 px-5 py-3.5">
          <div className="min-w-0">
            <p className="text-label-md text-admin-outline">{notice.memoNo}</p>
            <h2 className="mt-0.5 font-display text-headline-sm text-admin-primary">{notice.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="shrink-0 rounded-lg p-1.5 text-admin-outline transition-colors hover:bg-admin-surface-container-low hover:text-admin-on-surface"
          >
            <X className="h-4.5 w-4.5" aria-hidden />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-5 pt-3.5">
          <CategoryChip category={notice.category} />
          <StatusPill status={notice.status} />
          {notice.attachment ? <AttachmentChip attachment={notice.attachment} /> : null}
        </div>

        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 px-5 py-3.5 text-xs sm:grid-cols-2">
          <div className="flex justify-between gap-3 sm:block">
            <dt className="text-admin-outline">প্রকাশের তারিখ</dt>
            <dd className="font-medium text-admin-on-surface">
              {notice.publishedAt ? formatBnDate(notice.publishedAt) : "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-3 sm:block">
            <dt className="text-admin-outline">সর্বশেষ হালনিগাদ</dt>
            <dd className="font-medium text-admin-on-surface">{formatBnDate(notice.updatedAt)}</dd>
          </div>
          <div className="flex justify-between gap-3 sm:block">
            <dt className="text-admin-outline">প্রণেতা</dt>
            <dd className="font-medium text-admin-on-surface">{notice.author}</dd>
          </div>
          <div className="flex justify-between gap-3 sm:block">
            <dt className="text-admin-outline">ভিউ</dt>
            <dd className="font-medium text-admin-on-surface tabular-nums">
              {formatBnNumber(notice.views)} বার
            </dd>
          </div>
        </dl>

        <div className="border-t border-admin-outline-variant/60 px-5 py-4">
          {notice.body ? (
            <div
              className="notice-content text-body-sm leading-7 text-admin-on-surface [&_blockquote]:border-l-2 [&_blockquote]:border-admin-outline-variant [&_blockquote]:pl-3 [&_h1]:my-3 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:my-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:my-2 [&_h3]:font-semibold [&_li]:ml-5 [&_ol]:my-2 [&_ol]:list-decimal [&_p+p]:mt-2 [&_ul]:my-2 [&_ul]:list-disc"
              dangerouslySetInnerHTML={{ __html: notice.body }}
            />
          ) : (
            <p className="text-body-sm text-admin-outline">কোনো বিবরণ যোগ করা হয়নি।</p>
          )}
          <NoticeAttachmentDisplay attachment={notice.attachment} />
          {notice.titleEn ? (
            <p className="mt-3 border-t border-admin-outline-variant/40 pt-3 text-label-md text-admin-outline">
              {notice.titleEn}
            </p>
          ) : null}
          <p className="mt-4 text-label-sm text-admin-outline">
            মেমো আইডি: {toBnDigits(notice.id.includes("notice-") ? notice.id.replace("notice-", "") : notice.id)}
          </p>
        </div>
      </div>
    </div>
  )
}
