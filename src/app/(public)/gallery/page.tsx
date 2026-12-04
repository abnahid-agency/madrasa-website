import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"
import { connection } from "next/server"
import { InnerPage } from "@/components/layout/inner-page"
import { GalleryClient } from "@/components/gallery/gallery-client"
import { getPostRepository } from "@/lib/posts"
import type { GalleryAlbum } from "@/data/gallery/gallery"

export const instant = false

export const metadata: Metadata = createPageMetadata({
  title: "গ্যালারি",
  path: "/gallery",
})

export default async function GalleryPage() {
  await connection()
  let albums: GalleryAlbum[]
  try {
    const [events, galleries] = await Promise.all([
      getPostRepository().list({ type: "EVENT", publishedOnly: true, pageSize: 100 }),
      getPostRepository().list({ type: "GALLERY", publishedOnly: true, pageSize: 100 }),
    ])
    albums = [...events.items, ...galleries.items]
      .filter((post) => post.images.length > 0 || post.featuredImageUrl)
      .map((post) => ({
        id: post.id,
        title: { bn: post.titleBn, en: post.titleEn },
        description: { bn: post.shortDescBn, en: post.shortDescEn },
        ...(post.type === "EVENT" ? { eventSlug: post.slug } : {}),
        ...(post.eventDate || post.eventDateLabelBn || post.eventDateLabelEn
          ? {
              eventDate: {
                bn: post.eventDateLabelBn || (post.eventDate ? new Intl.DateTimeFormat("bn-BD", { dateStyle: "long" }).format(new Date(post.eventDate)) : ""),
                en: post.eventDateLabelEn || (post.eventDate ? new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(new Date(post.eventDate)) : ""),
              },
            }
          : {}),
        coverImage: post.featuredImageUrl ?? post.images[0]?.url ?? "",
        photos: post.images.length
          ? post.images.map((image) => ({
              id: image.id,
              src: image.url,
              assetId: image.assetId,
              alt: { bn: image.altBn || post.titleBn, en: image.altEn || post.titleEn || post.titleBn },
              ...(image.captionBn || image.captionEn ? { caption: { bn: image.captionBn, en: image.captionEn } } : {}),
            }))
          : post.featuredImageUrl
            ? [{
                id: `${post.id}-featured`,
                src: post.featuredImageUrl,
                assetId: post.featuredAssetId,
                alt: { bn: post.featuredImageAltBn || post.titleBn, en: post.featuredImageAltEn || post.titleEn || post.titleBn },
              }]
            : [],
        published: true,
      }))
  } catch (error) {
    console.error("Could not load gallery posts.", error)
    return (
      <InnerPage
        title={{ bn: "ফটো গ্যালারি", en: "Photo Gallery" }}
        subtitle={{ bn: "মাদরাসার ক্লাসকক্ষ, অনুষ্ঠান ও ক্যাম্পাসের দৃশ্য", en: "Views of the madrasah classrooms, events and campus" }}
      >
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">গ্যালারি লোড করা যায়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।</p>
      </InnerPage>
    )
  }
  return (
    <InnerPage
      title={{ bn: "ফটো গ্যালারি", en: "Photo Gallery" }}
      subtitle={{
        bn: "মাদরাসার ক্লাসকক্ষ, অনুষ্ঠান ও ক্যাম্পাসের দৃশ্য",
        en: "Views of the madrasah classrooms, events and campus",
      }}
    >
      <GalleryClient albums={albums} />
    </InnerPage>
  )
}
