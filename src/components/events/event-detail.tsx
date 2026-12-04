import Image from "next/image"
import Link from "next/link"
import { CalendarDays, MapPin } from "lucide-react"
import { T } from "@/components/language-provider"
import { LocalizedEventDate } from "@/components/events/localized-event-date"
import { InnerPage } from "@/components/layout/inner-page"
import { SectionCard } from "@/components/home/section-card"
import type { Event } from "@/lib/events/types"

export function EventDetail({ event, preview = false }: { event: Event; preview?: boolean }) {
  return (
    <InnerPage
      title={{ bn: event.titleBn, en: event.titleEn }}
      subtitle={{ bn: event.shortDescBn, en: event.shortDescEn }}
    >
      <div className="flex flex-col gap-4">
        {preview ? (
          <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            ইভেন্ট প্রিভিউ — এই পৃষ্ঠাটি শুধু অনুমতিপ্রাপ্ত প্রশাসক দেখতে পারেন।
          </p>
        ) : null}
        <SectionCard
          title={{ bn: event.titleBn, en: event.titleEn }}
          icon={<CalendarDays />}
          headerClassName="bg-gradient-to-r from-[var(--m-cardblue-from)] to-[var(--m-cardblue-to)]"
        >
          <div className="grid gap-4 p-3 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:p-4">
            {event.coverImageUrl ? (
              <Image
                src={event.coverImageUrl}
                alt={event.coverImageAltBn || event.titleBn}
                width={900}
                height={560}
                unoptimized
                className="h-full max-h-[360px] w-full rounded-lg object-cover"
                priority
              />
            ) : null}
            <div className="self-center">
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-[var(--m-meta)]">
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="size-4" aria-hidden="true" />
                  <LocalizedEventDate value={event.eventDate} />
                </span>
                {event.locationBn || event.locationEn ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-4" aria-hidden="true" />
                    <T t={{ bn: event.locationBn, en: event.locationEn }} />
                  </span>
                ) : null}
              </div>
              {event.bodyBn || event.bodyEn ? (
                <p className="mt-4 whitespace-pre-line leading-7 text-slate-700">
                  <T t={{ bn: event.bodyBn, en: event.bodyEn }} />
                </p>
              ) : null}
            </div>
          </div>
        </SectionCard>
        {event.gallery.length ? (
          <SectionCard
            title={{ bn: "ইভেন্টের ছবি", en: "Event photographs" }}
            headerClassName="bg-gradient-to-r from-[var(--m-cardblue-from)] to-[var(--m-cardblue-to)]"
          >
            <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3">
              {event.gallery.map((image) => (
                <figure key={image.id} className="overflow-hidden rounded-lg border border-slate-100">
                  <div className="relative aspect-[4/3] bg-[var(--m-notice-bg)]">
                    <Image
                      src={image.url}
                      alt={image.altBn || event.titleBn}
                      fill
                      sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                  {image.captionBn || image.captionEn ? (
                    <figcaption className="p-2 text-sm text-[var(--m-meta)]">
                      <T t={{ bn: image.captionBn, en: image.captionEn }} />
                    </figcaption>
                  ) : null}
                </figure>
              ))}
            </div>
          </SectionCard>
        ) : null}
        <Link href="/posts?type=event" className="w-fit text-sm font-medium text-[var(--m-blue)] hover:underline">
          <T t={{ bn: "← সব ইভেন্ট", en: "← All events" }} />
        </Link>
      </div>
    </InnerPage>
  )
}
