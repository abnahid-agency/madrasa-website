import Image from "next/image"
import Link from "next/link"
import { CalendarDays } from "lucide-react"
import { T } from "@/components/language-provider"
import type { ContentPost } from "@/lib/posts/types"
import { CMS_POST_TYPE_LABELS } from "@/lib/posts/labels"
import { postImageUrl } from "@/lib/posts/image-url"

function dateLabel(post: ContentPost) {
  if (post.eventDateLabelBn || post.eventDateLabelEn) {
    return { bn: post.eventDateLabelBn, en: post.eventDateLabelEn }
  }
  const date = post.eventDate ?? post.publishedAt
  if (!date) return null
  const parsed = new Date(date)
  return {
    bn: new Intl.DateTimeFormat("bn-BD", { dateStyle: "long" }).format(parsed),
    en: new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(parsed),
  }
}

export function PostCard({ post }: { post: ContentPost }) {
  const date = dateLabel(post)
  const image = postImageUrl(post.featuredImageUrl, post.featuredAssetId, 720)
  return (
    <article className="overflow-hidden rounded-lg border border-slate-100 bg-white shadow-sm">
      <Link href={`/posts/${post.slug}`} className="group block">
        <div className="relative aspect-[16/9] bg-[var(--m-notice-bg)]">
          {image ? <Image src={image} alt={post.featuredImageAltBn || post.titleBn} fill sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 360px" unoptimized={Boolean(post.featuredAssetId)} className="object-cover transition-transform duration-200 group-hover:scale-105" /> : null}
        </div>
        <div className="p-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--m-meta)]">
            <span className="rounded-full bg-[var(--m-notice-bg)] px-2 py-0.5 text-[var(--m-blue-strong)]"><T t={CMS_POST_TYPE_LABELS[post.type]} /></span>
            {date ? <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden="true" /><T t={date} /></span> : null}
          </div>
          <h2 className="mt-2 font-semibold text-[var(--m-ink-heading)]"><T t={{ bn: post.titleBn, en: post.titleEn }} /></h2>
          <p className="mt-1 line-clamp-2 text-sm leading-6 text-[var(--m-meta)]"><T t={{ bn: post.shortDescBn, en: post.shortDescEn }} /></p>
          <span className="mt-3 inline-block text-sm font-medium text-[var(--m-blue)]"><T t={{ bn: "বিস্তারিত দেখুন →", en: "View details →" }} /></span>
        </div>
      </Link>
    </article>
  )
}
