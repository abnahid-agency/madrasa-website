import type { Metadata } from "next"
import type { PostType } from "@prisma/client"
import { createPageMetadata } from "@/lib/seo"
import { connection } from "next/server"
import { T } from "@/components/language-provider"
import { InnerPage } from "@/components/layout/inner-page"
import { PostCard } from "@/components/posts/post-card"
import { getPostRepository } from "@/lib/posts"
import { CMS_POST_TYPE_LABELS, CMS_POST_TYPES } from "@/lib/posts/labels"
import type { ContentPost } from "@/lib/posts/types"

export const instant = false
export const metadata: Metadata = createPageMetadata({ title: "পোস্ট", path: "/posts" })

const filters: Array<PostType | "ALL"> = [
  "ALL",
  ...CMS_POST_TYPES,
]

function normalizeType(value?: string): PostType | "ALL" {
  const legacy: Record<string, PostType> = {
    event: "EVENT",
    competition: "COMPETITION",
    educational: "EDUCATIONAL_PROGRAM",
    gallery: "GALLERY",
  }
  if (!value || value === "all") return "ALL"
  const normalized = legacy[value.toLowerCase()] ?? value.toUpperCase()
  return filters.includes(normalized as PostType) ? normalized as PostType : "ALL"
}

export default async function PostsPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  await connection()
  const { type } = await searchParams
  const selected = normalizeType(type)
  let items: ContentPost[]
  let loadError = false
  try {
    items = (await getPostRepository().list({
      publishedOnly: true,
      type: selected,
      pageSize: 100,
    })).items
  } catch (error) {
    console.error("Could not load published posts.", error)
    items = []
    loadError = true
  }

  return (
    <InnerPage
      title={{ bn: "পোস্টসমূহ", en: "Posts" }}
      subtitle={{
        bn: "মাদরাসার ঘোষণা, সংবাদ, শিক্ষামূলক কার্যক্রম ও ইভেন্ট",
        en: "Madrasah announcements, news, educational programmes and events",
      }}
    >
      <div className="flex flex-col gap-4">
        <nav aria-label="পোস্টের ধরন / Post categories" className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <a
              key={filter}
              href={filter === "ALL" ? "/posts" : `/posts?type=${filter}`}
              aria-current={selected === filter ? "page" : undefined}
              className={(selected === filter ? "bg-[var(--m-blue)] text-white" : "bg-[var(--m-notice-bg)] text-[var(--m-blue-strong)]") + " rounded-full px-3 py-1.5 text-sm"}
            >
              {filter === "ALL" ? <T t={{ bn: "সব পোস্ট", en: "All posts" }} /> : <T t={CMS_POST_TYPE_LABELS[filter]} />}
            </a>
          ))}
        </nav>
        {loadError ? <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">পোস্ট লোড করা যায়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।</p> : null}
        {items.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((post) => <PostCard key={post.id} post={post} />)}
          </div>
        ) : !loadError ? (
          <p className="rounded-lg bg-white p-6 text-center text-sm text-[var(--m-meta)]">
            <T t={{ bn: "এই ধরনের কোনো প্রকাশিত পোস্ট নেই।", en: "No published posts found for this category." }} />
          </p>
        ) : null}
      </div>
    </InnerPage>
  )
}
