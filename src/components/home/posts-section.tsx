import Link from "next/link"
import { Newspaper } from "lucide-react"
import { T } from "@/components/language-provider"
import { SectionCard } from "@/components/home/section-card"
import { getPostRepository } from "@/lib/posts"
import { CMS_POST_TYPE_LABELS } from "@/lib/posts/labels"
import { connection } from "next/server"

export async function PostsSection() {
  await connection()
  let posts
  try {
    posts = (await getPostRepository().list({ publishedOnly: true, pageSize: 4 })).items
  } catch (error) {
    console.error("Could not load recent unified posts.", error)
    return (
      <SectionCard
        title={{ bn: "সাম্প্রতিক পোস্ট", en: "Recent posts" }}
        icon={<Newspaper />}
        headerClassName="bg-gradient-to-r from-[var(--m-cardblue-from)] to-[var(--m-cardblue-to)]"
      >
        <p role="alert" className="p-3 text-sm text-red-800">পোস্ট লোড করা যায়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।</p>
      </SectionCard>
    )
  }

  return (
    <SectionCard
      title={{ bn: "সাম্প্রতিক পোস্ট", en: "Recent posts" }}
      icon={<Newspaper />}
      action={<Link href="/posts" className="rounded bg-white/15 px-2 py-1 text-xs text-white hover:bg-white/25"><T t={{ bn: "সব পোস্ট", en: "View all posts" }} /></Link>}
      headerClassName="bg-gradient-to-r from-[var(--m-cardblue-from)] to-[var(--m-cardblue-to)]"
    >
      <ul>
        {posts.map((post) => (
          <li key={post.id} className="border-b border-slate-100 last:border-0">
            <Link href={`/posts/${post.slug}`} className="block px-3 py-2.5 hover:bg-[var(--m-notice-bg)]">
              <span className="text-sm font-semibold text-[var(--m-ink-heading)]"><T t={{ bn: post.titleBn, en: post.titleEn }} /></span>
              <span className="mt-0.5 block text-xs text-[var(--m-meta)]"><T t={CMS_POST_TYPE_LABELS[post.type]} /></span>
            </Link>
          </li>
        ))}
        {posts.length === 0 ? <li className="px-3 py-4 text-sm text-slate-600"><T t={{ bn: "এখনো কোনো পোস্ট প্রকাশিত হয়নি।", en: "No posts have been published yet." }} /></li> : null}
      </ul>
    </SectionCard>
  )
}
