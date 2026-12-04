import Image from "next/image"
import Link from "next/link"
import { Plus } from "lucide-react"
import type { PostStatus } from "@prisma/client"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { DeletePostButton } from "@/components/admin/posts/delete-post-button"
import { getPostRepository } from "@/lib/posts"
import { postListFiltersSchema } from "@/lib/posts/schema"
import { CMS_POST_TYPE_LABELS, CMS_POST_TYPES } from "@/lib/posts/labels"

export const metadata = { title: "পোস্টসমূহ" }
export const instant = false

const STATUS_LABELS: Record<PostStatus, string> = {
  DRAFT: "খসড়া",
  PUBLISHED: "প্রকাশিত",
  ARCHIVED: "আর্কাইভ",
}
const POST_STATUSES: PostStatus[] = ["DRAFT", "PUBLISHED", "ARCHIVED"]

function dateLabel(value: string | null) {
  if (!value) return "—"
  return new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium" }).format(new Date(value))
}

export default async function AdminPostsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; status?: string; page?: string; saved?: string; deleted?: string }>
}) {
  const params = await searchParams
  const filters = postListFiltersSchema.safeParse({
    query: params.q,
    type: params.type ?? "ALL",
    status: params.status ?? "ALL",
    page: Number(params.page ?? 1),
    pageSize: 10,
  })

  if (!filters.success) {
    return <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">অনুসন্ধানের ফিল্টারগুলো সঠিক নয়। ফিল্টার মুছে আবার চেষ্টা করুন।</p>
  }

  let stats
  let result
  try {
    const repository = getPostRepository()
    ;[stats, result] = await Promise.all([repository.stats(), repository.list(filters.data)])
  } catch (error) {
    console.error("Could not load unified posts dashboard.", error)
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800" role="alert">
        পোস্ট ব্যবস্থাপনা লোড করা যায়নি। ডাটাবেস মাইগ্রেশন প্রয়োগ হয়েছে কি না যাচাই করুন।
      </div>
    )
  }

  const pageCount = Math.max(1, Math.ceil(result.total / result.pageSize))
  const query = new URLSearchParams()
  if (filters.data.query) query.set("q", filters.data.query)
  if (filters.data.type && filters.data.type !== "ALL") query.set("type", filters.data.type)
  if (filters.data.status && filters.data.status !== "ALL") query.set("status", filters.data.status)
  const baseQuery = query.toString()

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="পোস্টসমূহ"
        description="ঘোষণা, সংবাদ, মাদরাসার কার্যক্রম ও ইভেন্ট এক জায়গা থেকে পরিচালনা করুন।"
        breadcrumb={[{ label: "ড্যাশবোর্ড", href: "/admin" }, { label: "পোস্টসমূহ" }]}
        actions={
          <Link href="/admin/posts/new" className="inline-flex items-center gap-2 rounded-lg bg-admin-primary px-4 py-2.5 text-sm font-semibold text-admin-on-primary shadow-sm transition-colors hover:bg-admin-primary-container">
            <Plus className="size-4" aria-hidden="true" /> নতুন পোস্ট
          </Link>
        }
      />

      {params.saved === "1" ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">পোস্টটি সংরক্ষণ করা হয়েছে।</p> : null}
      {params.deleted === "1" ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">পোস্টটি মুছে ফেলা হয়েছে।</p> : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="পোস্টের পরিসংখ্যান">
        {[
          ["মোট পোস্ট", stats.total],
          ["প্রকাশিত", stats.published],
          ["খসড়া", stats.drafts],
          ["ইভেন্ট", stats.events],
        ].map(([label, count]) => (
          <div key={label} className="rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-4 shadow-xs">
            <p className="text-sm text-admin-on-surface-variant">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-admin-on-surface">{count}</p>
          </div>
        ))}
      </section>

      <form method="get" className="grid gap-3 rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-4 sm:grid-cols-[minmax(0,1fr)_200px_180px_auto]">
        <input type="search" name="q" defaultValue={filters.data.query ?? ""} placeholder="শিরোনাম বা স্লাগ খুঁজুন" className="rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm" />
        <select name="type" defaultValue={filters.data.type ?? "ALL"} className="rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm">
          <option value="ALL">সব ধরন</option>
          {CMS_POST_TYPES.map((type) => <option key={type} value={type}>{CMS_POST_TYPE_LABELS[type].bn}</option>)}
        </select>
        <select name="status" defaultValue={filters.data.status ?? "ALL"} className="rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm">
          <option value="ALL">সব অবস্থা</option>
          {POST_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
        </select>
        <button type="submit" className="rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-admin-on-primary">ফিল্টার</button>
      </form>

      <div className="overflow-hidden rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-admin-surface-container-low text-xs text-admin-on-surface-variant">
              <tr>
                <th scope="col" className="px-4 py-3">পোস্ট</th>
                <th scope="col" className="px-4 py-3">ধরন</th>
                <th scope="col" className="px-4 py-3">প্রকাশের তারিখ</th>
                <th scope="col" className="px-4 py-3">অবস্থা</th>
                <th scope="col" className="px-4 py-3 text-right">কাজ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-admin-outline-variant/70">
              {result.items.map((post) => (
                <tr key={post.id} className="align-middle">
                  <td className="px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {post.featuredImageUrl ? <Image src={post.featuredImageUrl} alt="" width={64} height={48} unoptimized className="size-16 shrink-0 rounded-md object-cover" /> : <div aria-hidden="true" className="size-16 shrink-0 rounded-md bg-admin-surface-container" />}
                      <div className="min-w-0">
                        <Link href={`/admin/posts/${post.id}`} className="font-semibold text-admin-on-surface hover:text-admin-primary hover:underline">{post.titleBn}</Link>
                        {post.titleEn ? <p className="truncate text-xs text-admin-on-surface-variant">{post.titleEn}</p> : null}
                        <p className="truncate text-xs text-admin-outline">/posts/{post.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{CMS_POST_TYPE_LABELS[post.type].bn}</td>
                  <td className="px-4 py-3">{dateLabel(post.publishedAt)}</td>
                  <td className="px-4 py-3">{STATUS_LABELS[post.status]}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Link href={`/admin/posts/${post.id}`} className="rounded-md border border-admin-outline-variant px-2.5 py-1.5 text-xs font-medium hover:bg-admin-surface-container">সম্পাদনা</Link>
                      <DeletePostButton id={post.id} />
                    </div>
                  </td>
                </tr>
              ))}
              {result.items.length === 0 ? <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-admin-on-surface-variant">এই ফিল্টারে কোনো পোস্ট পাওয়া যায়নি।</td></tr> : null}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-admin-outline-variant px-4 py-3 text-sm">
          <span className="text-admin-on-surface-variant">মোট {result.total}টি · পৃষ্ঠা {result.page} / {pageCount}</span>
          <div className="flex gap-2">
            <Link aria-disabled={result.page <= 1} className={`rounded-md border px-3 py-1.5 ${result.page <= 1 ? "pointer-events-none border-admin-outline-variant/50 text-admin-outline/50" : "border-admin-outline-variant hover:bg-admin-surface-container"}`} href={`/admin/posts?${baseQuery}${baseQuery ? "&" : ""}page=${result.page - 1}`}>আগের</Link>
            <Link aria-disabled={result.page >= pageCount} className={`rounded-md border px-3 py-1.5 ${result.page >= pageCount ? "pointer-events-none border-admin-outline-variant/50 text-admin-outline/50" : "border-admin-outline-variant hover:bg-admin-surface-container"}`} href={`/admin/posts?${baseQuery}${baseQuery ? "&" : ""}page=${result.page + 1}`}>পরের</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
