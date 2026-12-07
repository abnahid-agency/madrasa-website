"use client"

import { T, useLanguage } from "@/components/language-provider"
import { formatBnMonthShort, isDateWithinDays, toBnDigits } from "@/lib/bn-format"
import type { Notice } from "@/lib/mock-data/types"
import Link from "next/link"

const ENGLISH_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const

function formatEnglishDate(iso: string) {
  const date = new Date(iso)
  return { day: String(date.getDate()), month: ENGLISH_MONTHS[date.getMonth()] }
}

export function NoticeBoardList({ notices }: { notices: Notice[] }) {
  const { lang } = useLanguage()

  return (
    <ul className="flex flex-col">
      {notices.length > 0 ? (
        notices.map((notice) => {
          const publishedDate = notice.publishedAt ?? notice.createdAt
          const date = lang === "en"
            ? formatEnglishDate(publishedDate)
            : { day: toBnDigits(new Date(publishedDate).getDate()), month: formatBnMonthShort(publishedDate) }
          const title = lang === "en" && notice.titleEn ? notice.titleEn : notice.title

          return (
            <li key={notice.id} className="border-b border-slate-100 last:border-b-0">
              <Link href="/notices" className="flex min-h-14 items-center gap-2.5 px-2.5 py-2 transition-colors hover:bg-[var(--m-notice-bg)]">
                <span className="grid w-11 shrink-0 place-content-center rounded bg-[var(--m-notice-bg)] py-1 text-center leading-none ring-1 ring-[#CFE0F5]">
                  <span className="text-[15px] font-bold text-[var(--m-blue-strong)]">{date.day}</span>
                  <span className="mt-0.5 text-[10.5px] font-medium text-[var(--m-meta)]">{date.month}</span>
                </span>
                <span className="min-w-0 flex-1 text-[13.5px] leading-snug font-medium text-slate-700">{title}</span>
                {isDateWithinDays(publishedDate, 14) ? (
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
          <T t={{ bn: "কোনো প্রকাশিত নোটিশ নেই", en: "There are no published notices." }} />
        </li>
      )}
    </ul>
  )
}
