import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { CalendarDays, Image as ImageIcon } from "lucide-react"
import { createPageMetadata } from "@/lib/seo"
import { T } from "@/components/language-provider"
import { InnerPage } from "@/components/layout/inner-page"
import { SectionCard } from "@/components/home/section-card"
import { getContent } from "@/lib/content-store"
import { getPublicDocuments } from "@/lib/drive/service"
import { PublishedFileList } from "@/components/drive/published-file-list"

export const instant = false

export const metadata: Metadata = createPageMetadata({
  title: "ইভেন্টস",
  path: "/events",
})

export default async function EventsPage() {
  const [{ events }, allDocs] = await Promise.all([
    getContent(),
    getPublicDocuments().catch(() => []),
  ])
  const eventPosters = allDocs.filter((d) => d.category === "events.posters")

  return (
    <InnerPage
      title={{ bn: "ইভেন্টস", en: "Events" }}
      subtitle={{
        bn: "মাদরাসার বার্ষিক, ধর্মীয় ও সাংস্কৃতিক অনুষ্ঠানসমূহ",
        en: "The madrasah's annual, religious and cultural programmes",
      }}
    >
      <div className="flex flex-col gap-4">
        {eventPosters.length > 0 ? (
          <SectionCard
            headerClassName="bg-[var(--m-panel-green)]"
            title={{ bn: "ইভেন্ট পোস্টার ও বিজ্ঞপ্তি", en: "Event posters & circulars" }}
            icon={<ImageIcon />}
          >
            <PublishedFileList documents={eventPosters} iconColor="var(--m-panel-green)" />
          </SectionCard>
        ) : null}

        <SectionCard
          headerClassName="bg-gradient-to-r from-[var(--m-cardblue-from)] to-[var(--m-cardblue-to)]"
          title={{ bn: "অনুষ্ঠান তালিকা", en: "Programme list" }}
          icon={<CalendarDays />}
        >
          <ul className="flex flex-col">
            {events.filter((event) => event.published).map((event) => (
              <li key={event.slug} className="border-b border-slate-100 last:border-b-0">
                <Link href={`/events/${event.slug}`} className="flex gap-3 p-3 transition-colors hover:bg-[var(--m-notice-bg)]">
                {event.image ? (
                  <Image
                    src={event.image}
                    alt={event.imageAlt?.bn ?? ""}
                    width={160}
                    height={120}
                    sizes="80px"
                    className="hidden h-[80px] w-[80px] shrink-0 rounded object-cover sm:block"
                  />
                ) : null}
                <span className="grid size-14 shrink-0 place-content-center rounded bg-[var(--m-notice-bg)] py-1.5 text-center leading-none ring-1 ring-[#CFE0F5]">
                  <span className="text-[17px] font-bold text-[var(--m-blue-strong)]">
                    <T as="span" t={event.day} />
                  </span>
                  <span className="mt-1 text-[11px] font-medium text-[var(--m-meta)]">
                    <T as="span" t={event.month} />
                  </span>
                </span>
                <div className="min-w-0 flex-1 self-center">
                  <p className="text-[15px] font-semibold text-[var(--m-ink-heading)]">
                    <T as="span" t={event.title} />
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[var(--m-meta)]"><T as="span" t={event.shortDescription} /></p>
                  <span className="mt-1 inline-block rounded-full bg-[var(--m-notice-bg)] px-2 py-0.5 text-[11px] text-[var(--m-blue-strong)]"><T t={event.eventType} /></span>
                </div>
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Link href="/notices" className="text-[14px] font-medium text-[var(--m-blue)] hover:underline">
            <T t={{ bn: "নোটিশ বোর্ড দেখুন →", en: "See the notice board →" }} />
          </Link>
          <Link href="/downloads" className="text-[14px] font-medium text-[var(--m-blue)] hover:underline">
            <T t={{ bn: "সব ডাউনলোড দেখুন →", en: "See all downloads →" }} />
          </Link>
        </div>
      </div>
    </InnerPage>
  )
}
