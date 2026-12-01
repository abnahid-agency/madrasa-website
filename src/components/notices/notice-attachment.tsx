import Image from "next/image"
import { FileText } from "lucide-react"
import type { NoticeAttachment } from "@/lib/mock-data/types"

export function NoticeAttachmentDisplay({
  attachment,
  compact = false,
}: {
  attachment?: NoticeAttachment
  compact?: boolean
}) {
  if (!attachment?.available || !attachment.contentUrl) return null

  const isImage = attachment.mimeType?.startsWith("image/") ?? false
  const isPdf = attachment.mimeType === "application/pdf"

  return (
    <section className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <FileText className="h-5 w-5 shrink-0 text-[var(--m-blue)]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800">{attachment.name}</p>
            <p className="text-xs text-slate-500">
              {isPdf ? "PDF document" : isImage ? "Image attachment" : "Attachment"}
              {attachment.sizeLabel ? ` · ${attachment.sizeLabel}` : ""}
            </p>
          </div>
        </div>
        <a
          href={attachment.contentUrl}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 rounded-md bg-[var(--m-blue)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
        >
          {isPdf ? "Open PDF" : "View attachment"}
        </a>
      </div>

      {isImage ? (
        <a
          href={attachment.contentUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-3 block overflow-hidden rounded-md"
          aria-label={`Open ${attachment.name}`}
        >
          <Image
            src={attachment.contentUrl}
            alt={attachment.name}
            width={1200}
            height={900}
            unoptimized
            className={compact ? "max-h-64 w-full object-contain" : "max-h-[720px] w-full object-contain"}
          />
        </a>
      ) : isPdf && !compact ? (
        <iframe
          title={attachment.name}
          src={attachment.contentUrl}
          loading="lazy"
          className="mt-3 h-[min(70vh,720px)] w-full rounded-md border border-slate-200"
        />
      ) : null}
    </section>
  )
}
