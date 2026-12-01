import type { LucideIcon } from "lucide-react"
import { formatBnNumber } from "@/lib/bn-format"

/**
 * One of the four approved overview stat cards from dashbord.html.
 * Numbers arrive already derived from the shared mock-data layer.
 */
export function StatCard({
  icon: Icon,
  iconClass,
  label,
  value,
  hint,
}: {
  icon: LucideIcon
  /** Icon tile background/text classes from the reference (per-card tint). */
  iconClass: string
  label: string
  value: number
  hint?: string
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-space-md shadow-xs">
      <div className="min-w-0">
        <p className="text-label-md text-admin-on-surface-variant">{label}</p>
        <p className="mt-1 font-display text-headline-lg text-admin-primary tabular-nums">
          {formatBnNumber(value)}
        </p>
        {hint ? <p className="mt-1 truncate text-label-sm text-admin-outline">{hint}</p> : null}
      </div>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconClass}`}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
    </div>
  )
}
