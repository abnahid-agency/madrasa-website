import type { Metadata } from "next"
import Link from "next/link"
import { connection } from "next/server"
import { BellDot, Plus } from "lucide-react"
import { createPageMetadata } from "@/lib/seo"
import { UI } from "@/lib/i18n"
import { T } from "@/components/language-provider"
import { InnerPage } from "@/components/layout/inner-page"
import { SectionCard } from "@/components/home/section-card"
import { NoticeAttachmentDisplay } from "@/components/notices/notice-attachment"
import { listPublishedNotices } from "@/lib/notices"
import { formatBnDate } from "@/lib/bn-format"

export const metadata: Metadata = createPageMetadata({
  title: "নোটিশ বোর্ড",
  path: "/notices",
})

export const instant = false

export default async function NoticesPage() {
  await connection()
  const publishedNotices = await listPublishedNotices()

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
          {publishedNotices.length > 0 ? (
            <ul className="flex flex-col">
              {publishedNotices.map((notice) => (
                <li key={notice.id} className="border-b border-slate-100 px-3 py-4 last:border-b-0">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 w-28 shrink-0 text-xs text-slate-500">
                      {formatBnDate(notice.publishedAt ?? notice.createdAt)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[14.5px] font-medium leading-snug text-slate-700">
                        {notice.title}
                      </h3>
                      {notice.summary ? (
                        <p className="mt-1 text-sm font-medium leading-relaxed text-slate-600">
                          {notice.summary}
                        </p>
                      ) : null}
                      {notice.body ? (
                        <div
                          className="notice-content mt-2 text-sm leading-relaxed text-slate-600 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-300 [&_blockquote]:pl-3 [&_h1]:my-3 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:my-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:my-2 [&_h3]:font-semibold [&_li]:ml-5 [&_ol]:my-2 [&_ol]:list-decimal [&_p+p]:mt-2 [&_ul]:my-2 [&_ul]:list-disc"
                          dangerouslySetInnerHTML={{ __html: notice.body }}
                        />
                      ) : null}
                      <NoticeAttachmentDisplay attachment={notice.attachment} compact />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-5 text-center text-sm text-slate-500">
              কোনো প্রকাশিত নোটিশ নেই
            </p>
          )}
        </SectionCard>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Link
            href="/downloads"
            className="text-[14px] font-medium text-[var(--m-blue)] hover:underline"
          >
            <T t={{ bn: "সব ডাউনলোড দেখুন →", en: "See all downloads →" }} />
          </Link>
          <Link
            href="/events"
            className="text-[14px] font-medium text-[var(--m-blue)] hover:underline"
          >
            <T t={{ bn: "অনুষ্ঠানসমূহ দেখুন →", en: "See the events →" }} />
          </Link>
        </div>
      </div>
    </InnerPage>
  )
}
