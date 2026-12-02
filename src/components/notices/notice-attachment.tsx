import Image from "next/image"
import { Download, ExternalLink, FileText } from "lucide-react"
import { T } from "@/components/language-provider"
import type { NoticeAttachment } from "@/lib/mock-data/types"

export function NoticeAttachmentDisplay({
  attachment,
  compact = false,
  previewInNewTab = false,
  previewUrl: previewUrlOverride,
  downloadUrl: downloadUrlOverride,
}: {
  attachment?: NoticeAttachment
  compact?: boolean
  previewInNewTab?: boolean
  previewUrl?: string
  downloadUrl?: string
}) {
  if (!attachment) return null

  const isImage = attachment.mimeType?.startsWith("image/") ?? false
  const isPdf = attachment.mimeType === "application/pdf"
  const previewUrl =
    previewUrlOverride ??
    (attachment.fileId
      ? `/api/drive/files/${encodeURIComponent(attachment.fileId)}/content`
      : attachment.contentUrl)
  const downloadUrl =
    downloadUrlOverride ??
    (attachment.fileId
      ? `/api/drive/files/${encodeURIComponent(attachment.fileId)}/content?download=1`
      : attachment.downloadUrl ?? attachment.contentUrl)

  if (!attachment.available || !previewUrl) {
    return (
      <section className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <FileText className="size-4 shrink-0" aria-hidden="true" />
          <span>
            {attachment.name ? `${attachment.name} — ` : ""}
            <T
              t={{
                bn: isPdf
                  ? "সংযুক্ত PDF ফাইলটি বর্তমানে উপলভ্য নয়।"
                  : "সংযুক্ত ফাইলটি বর্তমানে উপলভ্য নয়।",
                en: "The attached file is currently unavailable.",
              }}
            />
          </span>
        </p>
      </section>
    )
  }

  return (
    <section className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
      {isPdf ? (
        <h3 className="mb-3 text-sm font-bold text-slate-800">
          <T t={{ bn: "উপলভ্য PDF", en: "Available PDF" }} />
        </h3>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <FileText
            className={isPdf ? "size-8 shrink-0 text-red-500" : "size-5 shrink-0 text-[var(--m-blue)]"}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800">
              {attachment.name}
            </p>
            {!isPdf && attachment.sizeLabel ? (
              <p className="text-xs text-slate-500">{attachment.sizeLabel}</p>
            ) : null}
          </div>
        </div>

        {isPdf ? (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-[#CFE0F5] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--m-blue-strong)] transition-colors hover:bg-[var(--m-notice-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--m-blue)]"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              <T t={{ bn: "PDF প্রিভিউ দেখুন", en: "Preview PDF" }} />
            </a>
            {downloadUrl ? (
              <a
                href={downloadUrl}
                download={!attachment.fileId ? attachment.name : undefined}
                className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md bg-[var(--m-blue)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--m-blue-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--m-blue)]"
              >
                <Download className="size-4" aria-hidden="true" />
                <T t={{ bn: "PDF ডাউনলোড", en: "Download PDF" }} />
              </a>
            ) : null}
          </div>
        ) : (
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 items-center rounded-md bg-[var(--m-blue)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--m-blue-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--m-blue)]"
          >
            <T t={{ bn: "সংযুক্তি দেখুন", en: "View attachment" }} />
          </a>
        )}
      </div>

      {isImage ? (
        <a
          href={previewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 block overflow-hidden rounded-md"
          aria-label={`Open ${attachment.name}`}
        >
          <Image
            src={previewUrl}
            alt={attachment.name}
            width={1200}
            height={900}
            unoptimized
            className={compact ? "max-h-64 w-full object-contain" : "max-h-[720px] w-full object-contain"}
          />
        </a>
      ) : isPdf && !compact && !previewInNewTab ? (
        <iframe
          title={attachment.name}
          src={previewUrl}
          loading="lazy"
          className="mt-3 h-[min(70vh,720px)] w-full rounded-md border border-slate-200"
        />
      ) : null}
    </section>
  )
}
