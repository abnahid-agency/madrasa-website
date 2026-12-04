import type { MetadataRoute } from "next"
import { absoluteUrl } from "@/lib/seo"
import { getPostRepository } from "@/lib/posts"

const publicPaths = [
  "/",
  "/about",
  "/administration",
  "/academic",
  "/information",
  "/admission",
  "/notices",
  "/posts",
  "/gallery",
  "/teachers",
  "/downloads",
  "/results",
  "/contact",
  "/donate",
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const repository = getPostRepository()
  const firstPage = await repository.list({ publishedOnly: true, page: 1, pageSize: 100 })
  const pageCount = Math.ceil(firstPage.total / firstPage.pageSize)
  const remaining = await Promise.all(
    Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
      repository.list({ publishedOnly: true, page: index + 2, pageSize: firstPage.pageSize })
    )
  )
  const posts = [...firstPage.items, ...remaining.flatMap((page) => page.items)]

  return [
    ...publicPaths.map((path) => ({ url: absoluteUrl(path), changeFrequency: "weekly" as const })),
    ...posts.map((post) => ({
      url: absoluteUrl(`/posts/${post.slug}`),
      lastModified: new Date(post.updatedAt),
      changeFrequency: "monthly" as const,
    })),
  ]
}
