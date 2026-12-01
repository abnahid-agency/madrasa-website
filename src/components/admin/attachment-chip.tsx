import { FileText } from "lucide-react"
import type { NoticeAttachment } from "@/lib/mock-data/types"

/**
 * Attachment chip from the notice reference: PDF icon (red), file name and a
 * human-readable size label. Purely informational in the mock stage.
 */
export function AttachmentChip({ attachment }: { attachment: NoticeAttachment }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-admin-surface-container-low px-2 py-1 text-label-md text-admin-on-surface-variant whitespace-nowrap">
      <FileText className="h-3.5 w-3.5 shrink-0 text-red-600" aria-hidden />
      <span className="max-w-40 truncate" title={attachment.name}>
        {attachment.name}
      </span>
      <span className="text-admin-outline">· {attachment.sizeLabel}</span>
    </span>
  )
}
