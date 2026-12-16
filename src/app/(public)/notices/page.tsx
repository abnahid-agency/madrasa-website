import { SectionCard } from "@/components/home/section-card"
import { T } from "@/components/language-provider"
import { InnerPage } from "@/components/layout/inner-page"
import { NoticeCard } from "@/components/notices/notice-card"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
} from "@/components/ui/pagination"
import { formatBnNumber, toBnDigits } from "@/lib/bn-format"
import { UI } from "@/lib/i18n"
import {
  listPublishedNoticesPage,
  NOTICE_PAGE_SIZE,
} from "@/lib/notices"
import { getSiteSettings } from "@/lib/settings"
import { createPageMetadata } from "@/lib/seo"
import { BellDot, ChevronLeft, ChevronRight, Plus } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { Fragment } from "react"

export const metadata: Metadata = createPageMetadata({
  title: "নোটিশ বোর্ড",
  path: "/notices",
})

export const instant = false

type NoticesPageProps = {
  searchParams: Promise<{ page?: string | string[] }>
}

function getRequestedPage(value: string | string[] | undefined): number {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return 1
  const page = Number(value)
  return Number.isSafeInteger(page) ? page : 1
}

function pageHref(page: number): string {
  return page === 1 ? "/notices" : `/notices?page=${page}`
}

export default async function NoticesPage({ searchParams }: NoticesPageProps) {
  const { page: pageParam } = await searchParams
  const requestedPage = getRequestedPage(pageParam)
  const { noticesPerPage } = await getSiteSettings()
  const { notices, total, page, pageCount } = await listPublishedNoticesPage(
    requestedPage,
    noticesPerPage || NOTICE_PAGE_SIZE
  )

  if (pageParam !== undefined) {
    if (Array.isArray(pageParam) || String(requestedPage) !== pageParam) {
      redirect(pageHref(page))
    }
    if (page !== requestedPage) redirect(pageHref(page))
  }

  const visiblePages = [...new Set([1, page - 1, page, page + 1, pageCount])]
    .filter((pageNumber) => pageNumber >= 1 && pageNumber <= pageCount)
    .sort((a, b) => a - b)

  return (
    <InnerPage
      title={{ bn: "নোটিশ বোর্ড", en: "Notice Board" }}
      subtitle={{
        bn: "মাদরাসার সর্বশেষ বিজ্ঞপ্তি ও সিদ্ধান্তসমূহ",
        en: "The latest circulars and decisions of the madrasah",
      }}
    >
      <div className="flex flex-col gap-4">
        <SectionCard
          headerClassName="bg-gradient-to-r from-[var(--m-cardblue-from)] to-[var(--m-cardblue-to)]"
          title={{ bn: "সব নোটিশ", en: "All notices" }}
          icon={<BellDot />}
          action={
            <span className="flex shrink-0 items-center gap-1 rounded bg-white/15 px-2 py-1 text-[12px] font-medium text-white">
              <Plus className="size-3.5" aria-hidden="true" />
              <T as="span" t={UI.viewAllNotices} />
            </span>
          }
        >
          {notices.length > 0 ? (
           <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
  {/* নীল header... */}
  <ul className="flex flex-col">
    {notices.map((notice) => (
      <NoticeCard key={notice.id} notice={notice} />
    ))}
  </ul>
</div>
          ) : (
            <p className="px-3 py-5 text-center text-sm text-slate-500">
              <T t={{ bn: "কোনো প্রকাশিত নোটিশ নেই", en: "There are no published notices." }} />
            </p>
          )}
        </SectionCard>

        {pageCount > 1 ? (
          <div className="flex flex-col items-center gap-3 pt-1">
            <Pagination aria-label="নোটিশ পৃষ্ঠা / Notice pages">
              <PaginationContent className="flex-wrap justify-center">
                {page > 1 ? (
                  <PaginationItem>
                    <PaginationLink
                      href={pageHref(page - 1)}
                      size="default"
                      aria-label="আগের পৃষ্ঠা / Previous page"
                    >
                      <ChevronLeft className="size-4" aria-hidden="true" />
                      <span className="hidden sm:inline">
                        <T t={{ bn: "আগের", en: "Previous" }} />
                      </span>
                    </PaginationLink>
                  </PaginationItem>
                ) : null}
                {visiblePages.map((pageNumber, index) => {
                  const previousPage = visiblePages[index - 1]
                  return (
                    <Fragment key={pageNumber}>
                      {previousPage && pageNumber - previousPage > 1 ? (
                        <PaginationItem>
                          <PaginationEllipsis />
                        </PaginationItem>
                      ) : null}
                      <PaginationItem>
                        <PaginationLink
                          href={pageHref(pageNumber)}
                          isActive={pageNumber === page}
                          aria-label={`পৃষ্ঠা ${toBnDigits(pageNumber)} / Page ${pageNumber}`}
                        >
                          {toBnDigits(pageNumber)}
                        </PaginationLink>
                      </PaginationItem>
                    </Fragment>
                  )
                })}
                {page < pageCount ? (
                  <PaginationItem>
                    <PaginationLink
                      href={pageHref(page + 1)}
                      size="default"
                      aria-label="পরের পৃষ্ঠা / Next page"
                    >
                      <span className="hidden sm:inline">
                        <T t={{ bn: "পরের", en: "Next" }} />
                      </span>
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </PaginationLink>
                  </PaginationItem>
                ) : null}
              </PaginationContent>
            </Pagination>
            <p className="text-center text-xs text-slate-500">
              <T
                t={{
                  bn: `পৃষ্ঠা ${formatBnNumber(page)} / ${formatBnNumber(pageCount)} · মোট ${formatBnNumber(total)}টি নোটিশ`,
                  en: `Page ${page} of ${pageCount} · ${total} notices`,
                }}
              />
            </p>
          </div>
        ) : total > 0 ? (
          <p className="text-center text-xs text-slate-500">
            <T
              t={{
                bn: `মোট ${formatBnNumber(total)}টি নোটিশ`,
                en: `${total} notices`,
              }}
            />
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Link
            href="/downloads"
            className="text-[14px] font-medium text-[var(--m-blue)] hover:underline"
          >
            <T t={{ bn: "সব ডাউনলোড দেখুন →", en: "See all downloads →" }} />
          </Link>
          <Link
            href="/posts?type=event"
            className="text-[14px] font-medium text-[var(--m-blue)] hover:underline"
          >
            <T t={{ bn: "অনুষ্ঠানসমূহ দেখুন →", en: "See the events →" }} />
          </Link>
        </div>
      </div>
    </InnerPage>
  )
}
