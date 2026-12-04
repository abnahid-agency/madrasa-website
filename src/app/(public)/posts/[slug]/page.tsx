import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { CalendarDays, Clock3, MapPin } from "lucide-react"
import { notFound, permanentRedirect } from "next/navigation"
import { connection } from "next/server"
import { T } from "@/components/language-provider"
import { InnerPage } from "@/components/layout/inner-page"
import { EventPhotos } from "@/components/gallery/event-photos"
import { PostCard } from "@/components/posts/post-card"
import { LocalizedRichContent } from "@/components/posts/localized-rich-content"
import { getPostRepository } from "@/lib/posts"
import { CMS_POST_TYPE_LABELS } from "@/lib/posts/labels"
import { postImageUrl } from "@/lib/posts/image-url"
import { absoluteUrl, articleSchema, createPageMetadata, eventSchema } from "@/lib/seo"
import { requirePermission } from "@/lib/admin-auth"
import { sanitizeNoticeBody } from "@/lib/notice-content"
import type { ContentPost } from "@/lib/posts/types"

export const instant = false

type RouteProps = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ preview?: string }>
}

function descriptionText(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 280)
}

function formattedDate(value: string) {
  const date = new Date(value)
  return {
    bn: new Intl.DateTimeFormat("bn-BD", { dateStyle: "long" }).format(date),
    en: new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(date),
  }
}

function postStructuredData(post: ContentPost) {
  const description = descriptionText(post.shortDescBn || post.bodyBn) || post.titleBn
  const image = post.featuredImageUrl ?? undefined
  if (post.type === "EVENT" && post.eventDate) {
    const startDate = post.eventTime
      ? `${post.eventDate.slice(0, 10)}T${post.eventTime}:00+06:00`
      : post.eventDate
    return eventSchema({
      name: post.titleBn,
      description,
      path: `/posts/${post.slug}`,
      startDate,
      locationName: post.locationBn || undefined,
      image,
    })
  }
  return articleSchema({
    title: post.titleBn,
    description,
    path: `/posts/${post.slug}`,
    publishedAt: post.publishedAt ?? post.createdAt,
    updatedAt: post.updatedAt,
    image,
  })
}

export async function generateMetadata({ params, searchParams }: RouteProps): Promise<Metadata> {
  await connection()
  const [{ slug }, query] = await Promise.all([params, searchParams])
  const preview = query.preview === "1"
  if (preview) await requirePermission("content")
  const repository = getPostRepository()
  let post = await repository.getBySlug(slug, !preview)
  let canonicalSlug = post?.slug ?? slug
  if (!post && !preview) {
    const redirectedSlug = await repository.getSlugRedirect(slug)
    if (redirectedSlug) {
      post = await repository.getBySlug(redirectedSlug, true)
      if (post) canonicalSlug = post.slug
    }
  }
  if (!post) notFound()

  const path = `/posts/${canonicalSlug}`
  const title = post.seoTitleBn || post.titleBn
  const description = post.seoDescriptionBn || descriptionText(post.shortDescBn || post.bodyBn) || post.titleBn
  const baseMetadata = createPageMetadata({
    title,
    description,
    path,
    image: post.featuredImageUrl
      ? postImageUrl(post.featuredImageUrl, post.featuredAssetId, 1200) ?? post.featuredImageUrl
      : undefined,
    type: "article",
    noIndex: preview,
    publishedTime: post.publishedAt ?? post.createdAt,
    modifiedTime: post.updatedAt,
    languageAlternates: {
      "bn-BD": absoluteUrl(path),
      "en-US": absoluteUrl(path),
    },
  })
  return {
    ...baseMetadata,
    other: {
      "og:title:en": post.seoTitleEn || post.titleEn || post.titleBn,
      "og:description:en": post.seoDescriptionEn || descriptionText(post.shortDescEn || post.bodyEn) || description,
    },
  }
}

export default async function PostDetailPage({ params, searchParams }: RouteProps) {
  await connection()
  const [{ slug }, query] = await Promise.all([params, searchParams])
  const preview = query.preview === "1"
  if (preview) await requirePermission("content")
  const repository = getPostRepository()
  const post = await repository.getBySlug(slug, !preview)

  if (!post && !preview) {
    const redirectedSlug = await repository.getSlugRedirect(slug)
    if (redirectedSlug) {
      const target = await repository.getBySlug(redirectedSlug, true)
      if (target) permanentRedirect(`/posts/${encodeURIComponent(target.slug)}`)
    }
  }
  if (!post) notFound()

  const related = preview
    ? []
    : (await repository.list({
        type: post.type,
        publishedOnly: true,
        pageSize: 4,
      })).items.filter((item) => item.id !== post.id).slice(0, 3)
  const featuredImage = postImageUrl(post.featuredImageUrl, post.featuredAssetId, 1800)
  const featuredAlt = post.featuredImageAltBn || post.featuredImageAltEn || post.titleBn
  const publishedDate = post.publishedAt ?? post.createdAt
  const safeBodyBn = sanitizeNoticeBody(post.bodyBn)
  const safeBodyEn = sanitizeNoticeBody(post.bodyEn)
  const structuredData = postStructuredData(post)
  const crumbData = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "হোম", item: absoluteUrl("/") },
      { "@type": "ListItem", position: 2, name: "পোস্টসমূহ", item: absoluteUrl("/posts") },
      { "@type": "ListItem", position: 3, name: post.titleBn, item: absoluteUrl(`/posts/${post.slug}`) },
    ],
  }

  return (
    <InnerPage
      hideHeader
      title={{ bn: post.titleBn, en: post.titleEn }}
      subtitle={{ bn: post.shortDescBn, en: post.shortDescEn }}
    >
      <article className="overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm">
        {preview ? <p role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">প্রিভিউ — এই খসড়াটি শুধু অনুমতিপ্রাপ্ত প্রশাসক দেখতে পারেন।</p> : null}
        {featuredImage ? (
          <div className="relative aspect-[16/9] max-h-[620px] w-full overflow-hidden bg-slate-100">
            <Image
              src={featuredImage}
              alt={featuredAlt}
              fill
              sizes="(max-width: 1279px) 100vw, calc(100vw - 380px)"
              priority
              unoptimized={Boolean(post.featuredAssetId)}
              className="object-cover"
            />
          </div>
        ) : null}
        <div className="p-4 sm:p-6 lg:p-8">
          <nav aria-label="ব্রেডক্রাম্ব / Breadcrumb" className="mb-4 text-sm text-slate-500">
            <Link href="/" className="hover:text-[var(--m-blue)] hover:underline"><T t={{ bn: "হোম", en: "Home" }} /></Link>
            <span className="px-2" aria-hidden="true">/</span>
            <Link href="/posts" className="hover:text-[var(--m-blue)] hover:underline"><T t={{ bn: "পোস্টসমূহ", en: "Posts" }} /></Link>
            <span className="px-2" aria-hidden="true">/</span>
            <span aria-current="page"><T t={{ bn: post.titleBn, en: post.titleEn }} /></span>
          </nav>
          <h1 className="text-2xl font-bold leading-tight text-[var(--m-ink-heading)] sm:text-3xl lg:text-4xl">
            <T t={{ bn: post.titleBn, en: post.titleEn }} />
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--m-meta)]">
            <span className="rounded-full bg-[var(--m-notice-bg)] px-3 py-1 text-[var(--m-blue-strong)]">
              <T t={CMS_POST_TYPE_LABELS[post.type]} />
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden="true" />
              <T t={{ bn: "প্রকাশিত", en: "Published" }} />{" "}
              <time dateTime={publishedDate}><T t={formattedDate(publishedDate)} /></time>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <T t={{ bn: "হালনাগাদ", en: "Updated" }} />{" "}
              <time dateTime={post.updatedAt}><T t={formattedDate(post.updatedAt)} /></time>
            </span>
            {post.type === "EVENT" && post.eventDate ? (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4" aria-hidden="true" />
                <T t={post.eventDateLabelBn || post.eventDateLabelEn
                  ? { bn: post.eventDateLabelBn, en: post.eventDateLabelEn }
                  : formattedDate(post.eventDate)} />
              </span>
            ) : null}
            {post.type === "EVENT" && post.eventTime ? (
              <span className="inline-flex items-center gap-1.5"><Clock3 className="size-4" aria-hidden="true" /><time>{post.eventTime}</time></span>
            ) : null}
            {post.type === "EVENT" && (post.locationBn || post.locationEn) ? (
              <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden="true" /><T t={{ bn: post.locationBn, en: post.locationEn }} /></span>
            ) : null}
          </div>
          {post.shortDescBn || post.shortDescEn ? (
            <p className="mt-6 border-l-4 border-[var(--m-blue)] pl-4 text-lg leading-8 text-slate-700">
              <T t={{ bn: post.shortDescBn, en: post.shortDescEn }} />
            </p>
          ) : null}
          {safeBodyBn || safeBodyEn ? <div className="mt-6"><LocalizedRichContent bn={safeBodyBn} en={safeBodyEn} /></div> : null}
        </div>
      </article>

      {post.competitions.length ? (
        <section className="mt-5 overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm" aria-labelledby="competition-results-title">
          <h2 id="competition-results-title" className="border-b border-slate-100 px-4 py-3 text-lg font-semibold text-[var(--m-ink-heading)] sm:px-6">
            <T t={{ bn: "প্রতিযোগিতার ফলাফল", en: "Competition results" }} />
          </h2>
          <div className="grid gap-3 p-4 md:grid-cols-2 sm:p-6">
            {post.competitions.map((competition) => (
              <section key={competition.id} className="rounded-lg border border-slate-100 p-3">
                <h3 className="font-semibold text-[var(--m-ink-heading)]"><T t={competition.name} /></h3>
                {competition.results.length ? (
                  <ol className="mt-2 space-y-2 text-sm text-slate-700">
                    {[...competition.results].sort((a, b) => a.position - b.position).map((result) => (
                      <li key={`${competition.id}-${result.position}`}>
                        <b>{result.position}.</b> <T t={result.studentName} />
                        {result.className ? <> — <T t={result.className} /></> : null}
                        {result.award ? <> · <T t={result.award} /></> : null}
                      </li>
                    ))}
                  </ol>
                ) : null}
              </section>
            ))}
          </div>
        </section>
      ) : null}

      {post.images.length ? (
        <section className="mt-5 overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm" aria-labelledby="post-gallery-title">
          <h2 id="post-gallery-title" className="border-b border-slate-100 px-4 py-3 text-lg font-semibold text-[var(--m-ink-heading)] sm:px-6">
            <T t={{ bn: "ছবির গ্যালারি", en: "Photo gallery" }} />
          </h2>
          <EventPhotos photos={post.images.map((image) => ({
            id: image.id,
            src: image.url,
            assetId: image.assetId,
            alt: { bn: image.altBn || post.titleBn, en: image.altEn || post.titleEn || post.titleBn },
            caption: image.captionBn || image.captionEn ? { bn: image.captionBn, en: image.captionEn } : undefined,
          }))} />
        </section>
      ) : null}

      {related.length ? (
        <section className="mt-5" aria-labelledby="related-posts-title">
          <h2 id="related-posts-title" className="mb-3 text-xl font-semibold text-[var(--m-ink-heading)]"><T t={{ bn: "সম্পর্কিত পোস্ট", en: "Related posts" }} /></h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => <PostCard key={item.id} post={item} />)}
          </div>
        </section>
      ) : null}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbData).replace(/</g, "\\u003c") }}
      />
    </InnerPage>
  )
}
