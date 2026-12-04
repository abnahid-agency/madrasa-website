import Image from "next/image"
import Link from "next/link"
import { CalendarDays, MapPin, Plus } from "lucide-react"
import { connection } from "next/server"
import { UI } from "@/lib/i18n"
import { T } from "@/components/language-provider"
import { SectionCard } from "@/components/home/section-card"
import { getPostRepository } from "@/lib/posts"
import { postImageUrl } from "@/lib/posts/image-url"
import type { ContentPost } from "@/lib/posts/types"

function eventDate(post: ContentPost) {
  if (post.eventDateLabelBn || post.eventDateLabelEn) {
    return { bn: post.eventDateLabelBn, en: post.eventDateLabelEn }
  }
  if (!post.eventDate) return null
  const date = new Date(post.eventDate)
  return {
    bn: new Intl.DateTimeFormat("bn-BD", { dateStyle: "long" }).format(date),
    en: new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(date),
  }
}

export async function EventsSection() {
  await connection()
  let events: ContentPost[]
  try {
    events = (await getPostRepository().list({
      type: "EVENT",
      publishedOnly: true,
      pageSize: 4,
    })).items
  } catch (error) {
    console.error("Could not load homepage event posts.", error)
    return (
      <SectionCard
        headerClassName="bg-gradient-to-r from-[var(--m-cardblue-from)] to-[var(--m-cardblue-to)]"
        title={{ bn: "ইভেন্টস", en: "Events" }}
        icon={<CalendarDays />}
      >
        <p role="alert" className="p-3 text-sm text-red-800">ইভেন্ট লোড করা যায়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।</p>
      </SectionCard>
    )
  }

  return (
    <SectionCard
      headerClassName="bg-gradient-to-r from-[var(--m-cardblue-from)] to-[var(--m-cardblue-to)]"
      title={{ bn: "ইভেন্টস", en: "Events" }}
      icon={<CalendarDays />}
      action={
        <Link href="/posts?type=EVENT" className="flex shrink-0 items-center gap-1 rounded bg-white/15 px-2 py-1 text-[12px] font-medium text-white transition-colors hover:bg-white/25">
          <Plus className="size-3.5" aria-hidden="true" />
          <T as="span" t={UI.viewAllEvents} />
        </Link>
      }
    >
      <ul className="flex flex-col">
        {events.map((event) => {
          const date = eventDate(event)
          const image = postImageUrl(event.featuredImageUrl, event.featuredAssetId, 240)
          return (
            <li key={event.id} className="border-b border-slate-100 last:border-b-0">
              <Link href={`/posts/${encodeURIComponent(event.slug)}`} className="flex items-start gap-2.5 px-2.5 py-3 transition-colors hover:bg-[var(--m-notice-bg)]">
                {image ? <Image src={image} alt={event.featuredImageAltBn || event.titleBn} width={80} height={80} unoptimized={Boolean(event.featuredAssetId)} className="size-14 shrink-0 rounded object-cover" /> : null}
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-medium leading-snug text-slate-700"><T as="span" t={{ bn: event.titleBn, en: event.titleEn }} /></span>
                  {event.shortDescBn || event.shortDescEn ? <span className="mt-1 block line-clamp-2 text-xs leading-snug text-[var(--m-meta)]"><T as="span" t={{ bn: event.shortDescBn, en: event.shortDescEn }} /></span> : null}
                  {date || event.locationBn || event.locationEn ? (
                    <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--m-meta)]">
                      {date ? <span className="inline-flex items-center gap-1"><CalendarDays className="size-3" aria-hidden="true" /><T as="span" t={date} /></span> : null}
                      {event.locationBn || event.locationEn ? <span className="inline-flex items-center gap-1"><MapPin className="size-3" aria-hidden="true" /><T as="span" t={{ bn: event.locationBn, en: event.locationEn }} /></span> : null}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          )
        })}
        {events.length === 0 ? <li className="px-3 py-4 text-sm text-slate-600">বর্তমানে কোনো প্রকাশিত ইভেন্ট নেই।</li> : null}
      </ul>
    </SectionCard>
  )
}
