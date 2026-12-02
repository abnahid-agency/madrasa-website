"use client"

import { T, useLanguage } from "@/components/language-provider"
import { formatBnDateWithoutYear, isDateWithinDays } from "@/lib/bn-format"
import type { Notice } from "@/lib/mock-data/types"
import { Download, Pin } from "lucide-react"
import { useEffect, useId, useRef, useState } from "react"

function isAvailablePdf(notice: Notice): boolean {
  const attachment = notice.attachment

  return Boolean(
    attachment?.available &&
    attachment.mimeType === "application/pdf" &&
    (attachment.fileId || attachment.contentUrl)
  )
}

function attachmentPreviewUrl(notice: Notice): string | undefined {
  const attachment = notice.attachment

  if (!isAvailablePdf(notice)) return undefined

  // Use the existing application endpoint for Google Drive files.
  // The endpoint should serve PDFs inline for browser preview.
  if (attachment?.fileId) {
    return `/api/drive/files/${encodeURIComponent(attachment.fileId)}/content`
  }

  return attachment?.contentUrl || undefined
}

function attachmentDownloadUrl(notice: Notice): string | undefined {
  const attachment = notice.attachment

  if (!isAvailablePdf(notice)) return undefined

  // Existing download endpoint.
  if (attachment?.fileId) {
    return `/api/drive/files/${encodeURIComponent(attachment.fileId)}/content?download=1`
  }

  return attachment?.downloadUrl || attachment?.contentUrl || undefined
}

export function NoticeCard({
  notice,
  compact = false,
}: {
  notice: Notice
  compact?: boolean
}) {
  const { lang } = useLanguage()
  const [isOpen, setIsOpen] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  const publishedAt = notice.publishedAt ?? notice.createdAt
  const [day, ...month] = formatBnDateWithoutYear(publishedAt).split(" ")

  const title =
    lang === "en" && notice.titleEn
      ? notice.titleEn
      : notice.title

  const hasPdf = isAvailablePdf(notice)
  const previewUrl = attachmentPreviewUrl(notice)
  const downloadUrl = attachmentDownloadUrl(notice)
  const isNew = isDateWithinDays(publishedAt, 14)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isOpen && !dialog.open) {
      dialog.showModal()
    }

    if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  return (
    <li
      /*
       * Single-card list pattern:
       * - Border, radius and shadow now live ONLY on the parent <ul> (see
       *   the wrapper snippet below), so row shadows can never stack/merge.
       * - Rows are flat (no own radius/border/shadow) and separated by a
       *   1px hairline; last row drops the separator.
       * - Hover feedback is a background tint instead of a bigger shadow.
       * - Pinned notices keep the tinted background plus a 3px inset left
       *   accent bar (replaces the old full blue border without doubling
       *   up with the row separators).
       *
       * Required parent <ul> (wherever NoticeCard is mapped):
       *
       *   <ul className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
       *     {notices.map((n) => (
       *       <NoticeCard key={n.id} notice={n} />
       *     ))}
       *   </ul>
       *
       * (Remove the old `space-y-*` gap on the <ul> — rows must touch.
       * If the list already sits inside a bordered/shadowed card, keep
       * that card and give the <ul> only `divide`-free rows: still one
       * border + one shadow for the whole list.)
       */
      className={`border-b border-slate-100 transition-colors last:border-b-0 ${
        notice.pinned
          ? "bg-[var(--m-notice-bg)] shadow-[inset_3px_0_0_0_var(--m-blue)]"
          : "hover:bg-slate-50"
      }`}
    >
      <div
        className={`flex flex-wrap items-center gap-3 ${
          compact ? "p-2.5" : "p-3 sm:p-4"
        }`}
      >
        {/* Publication Date */}
        <time
          dateTime={publishedAt}
          aria-label={formatBnDateWithoutYear(publishedAt)}
          className="grid size-11 shrink-0 place-content-center rounded-md bg-[var(--m-notice-bg)] text-center leading-none ring-1 ring-[#CFE0F5]"
        >
          <span className="text-[15px] font-bold text-[var(--m-blue-strong)]">
            {day}
          </span>

          <span className="mt-1 text-[10px] font-medium text-[var(--m-meta)]">
            {month.join(" ")}
          </span>
        </time>

        {/* Notice Information */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 text-[13.5px] font-medium leading-snug text-slate-700 [overflow-wrap:anywhere]">
              {title}
            </h3>

            {notice.pinned && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-blue-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-[var(--m-blue-strong)]">
                <Pin className="size-3" />
                <T t={{ bn: "পিন করা", en: "Pinned" }} />
              </span>
            )}

            {compact && isNew && (
              <span className="shrink-0 rounded-full bg-[var(--m-new-pill)] px-2 py-px text-[10px] font-bold text-white">
                <T t={{ bn: "নতুন", en: "NEW" }} />
              </span>
            )}
          </div>
        </div>

        {/* Notice Actions */}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {hasPdf && downloadUrl && (
            <a
              href={downloadUrl}
              download={!notice.attachment?.fileId ? notice.attachment?.name : undefined}
              aria-label={lang === "en" ? "Download PDF" : "PDF ডাউনলোড করুন"}
              title={lang === "en" ? "Download PDF" : "PDF ডাউনলোড"}
              className="inline-flex size-9 items-center justify-center rounded-md border border-[#CFE0F5] bg-white text-[var(--m-blue-strong)] transition-colors hover:bg-[var(--m-notice-bg)]"
            >
              <Download className="size-4" />
            </a>
          )}

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-haspopup="dialog"
            className="inline-flex min-h-9 items-center justify-center rounded-md bg-[var(--m-blue)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--m-blue-strong)]"
          >
            <T t={{ bn: "বিস্তারিত দেখুন", en: "View details" }} />
          </button>
        </div>
      </div>

      {/* Keep your existing Notice Details Modal here, unchanged */}
    </li>
  )
}