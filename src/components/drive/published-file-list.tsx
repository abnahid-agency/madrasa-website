import { CalendarDays, Download, ExternalLink, FileDown, HardDrive } from "lucide-react"
import { T } from "@/components/language-provider"
import { formatBnDate, formatBnMonthShort, isDateWithinDays, toBnDigits } from "@/lib/bn-format"
import { formatFileSize } from "@/lib/drive/categories"

export type PublishedDoc = {
  id: string
  title: string
  name: string
  category: string
  categoryLabel: string
  mimeType: string
  size: number | null
  uploadedAt: string
  contentUrl: string
  downloadUrl: string
  sharingUrl: string | null
}

type Props = {
  documents: PublishedDoc[]
  iconColor?: string
  showDateBadge?: boolean
  emptyMessage?: { bn: string; en: string }
}

export function PublishedFileList({
  documents,
  iconColor = "var(--m-blue-strong)",
  showDateBadge = false,
  emptyMessage,
}: Props) {
  if (documents.length === 0) {
    if (!emptyMessage) return null
    return (
      <div className="p-4 text-center text-sm text-slate-500">
        <T t={emptyMessage} />
      </div>
    )
  }

  return (
    <ul className="flex flex-col divide-y divide-slate-100">
      {documents.map((doc) => {
        const uploadDate = new Date(doc.uploadedAt)
        const day = toBnDigits(uploadDate.getDate())
        const month = formatBnMonthShort(doc.uploadedAt)
        const isNew = isDateWithinDays(doc.uploadedAt, 14)

        return (
          <li key={doc.id} className="transition-colors hover:bg-[var(--m-notice-bg)]/40">
            <div className="flex flex-col gap-2.5 px-3 py-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                {showDateBadge ? (
                  <span className="grid w-11 shrink-0 place-content-center rounded bg-[var(--m-notice-bg)] py-1 text-center leading-none ring-1 ring-[#CFE0F5]">
                    <span className="text-[15px] font-bold text-[var(--m-blue-strong)]">
                      {day}
                    </span>
                    <span className="mt-0.5 text-[10.5px] font-medium text-[var(--m-meta)]">
                      {month}
                    </span>
                  </span>
                ) : (
                  <FileDown
                    className="mt-0.5 size-5 shrink-0"
                    style={{ color: iconColor }}
                    aria-hidden="true"
                  />
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[14.5px] font-semibold leading-snug text-slate-800">
                      {doc.title}
                    </p>
                    {isNew ? (
                      <span className="shrink-0 rounded-full bg-[var(--m-new-pill)] px-2 py-px text-[11px] font-bold text-white">
                        <T as="span" t={{ bn: "নতুন", en: "NEW" }} />
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-slate-500">
                    <span className="rounded-full bg-[var(--m-notice-bg)] px-2 py-0.5 font-medium text-[var(--m-blue-strong)] ring-1 ring-[#CFE0F5]">
                      {doc.categoryLabel}
                    </span>
                    {doc.size ? (
                      <span className="inline-flex items-center gap-1">
                        <HardDrive className="size-3" aria-hidden="true" />
                        {formatFileSize(doc.size)}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="size-3" aria-hidden="true" />
                      {formatBnDate(doc.uploadedAt)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 pl-14 sm:pl-0">
                <a
                  href={doc.contentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                  <T t={{ bn: "দেখুন", en: "View" }} />
                </a>
                <a
                  href={doc.downloadUrl}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--m-blue-strong)] px-3 py-1.5 text-[12px] font-semibold text-white shadow-xs transition-colors hover:bg-[var(--m-nav)]"
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  <T t={{ bn: "ডাউনলোড", en: "Download" }} />
                </a>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
