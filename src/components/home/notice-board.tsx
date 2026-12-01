import Link from "next/link"
import { BellDot, Plus } from "lucide-react"
import { UI } from "@/lib/i18n"
import { T } from "@/components/language-provider"
import { SectionCard } from "@/components/home/section-card"
import { formatBnMonthShort, isDateWithinDays, toBnDigits } from "@/lib/bn-format"
import { listPublishedNotices } from "@/lib/notices"

export async function NoticeBoard() {
  const notices = await listPublishedNotices(5)

  return (
    <SectionCard
      headerClassName="bg-gradient-to-r from-[var(--m-cardblue-from)] to-[var(--m-cardblue-to)]"
      title={{ bn: "নোটিশ বোর্ড", en: "Notice Board" }}
      icon={<BellDot />}
      action={
        <Link
          href="/notices"
          className="flex shrink-0 items-center gap-1 rounded bg-white/15 px-2 py-1 text-[12px] font-medium text-white transition-colors hover:bg-white/25"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          <T as="span" t={UI.viewAllNotices} />
        </Link>
      }
    >
      <ul className="flex flex-col">
        {notices.length > 0 ? (
          notices.map((notice) => {
            const publishedDate = notice.publishedAt ?? notice.createdAt
            const date = new Date(publishedDate)
            const day = toBnDigits(date.getDate())
            const month = formatBnMonthShort(publishedDate)
            const isNew = isDateWithinDays(publishedDate, 14)

            return (
              <li key={notice.id} className="border-b border-slate-100 last:border-b-0">
                <Link
                  href="/notices"
                  className="flex min-h-14 items-center gap-2.5 px-2.5 py-2 transition-colors hover:bg-[var(--m-notice-bg)]"
                >
                  <span className="grid w-11 shrink-0 place-content-center rounded bg-[var(--m-notice-bg)] py-1 text-center leading-none ring-1 ring-[#CFE0F5]">
                    <span className="text-[15px] font-bold text-[var(--m-blue-strong)]">
                      {day}
                    </span>
                    <span className="mt-0.5 text-[10.5px] font-medium text-[var(--m-meta)]">
                      {month}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 text-[13.5px] leading-snug font-medium text-slate-700">
                    {notice.title}
                  </span>
                  {isNew ? (
                    <span className="shrink-0 rounded-full bg-[var(--m-new-pill)] px-2 py-px text-[11px] font-bold text-white">
                      <T as="span" t={{ bn: "নতুন", en: "NEW" }} />
                    </span>
                  ) : null}
                </Link>
              </li>
            )
          })
        ) : (
          <li className="px-3 py-5 text-center text-sm text-slate-500">
            কোনো প্রকাশিত নোটিশ নেই
          </li>
        )}
      </ul>
    </SectionCard>
  )
}
