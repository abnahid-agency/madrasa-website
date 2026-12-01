import Link from "next/link"
import { getContent } from "@/lib/content-store"
import { postTypeLabels, type PostType } from "@/data/posts/posts"
import { savePost } from "./actions"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { AdminField, AdminSubmit, AdminTextarea } from "@/components/admin/admin-form"

export const instant = false

/** Posts & gallery editor — auth is handled by the (dashboard) layout. */
export default async function AdminPostsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>
}) {
  const [{ posts }, { edit }] = await Promise.all([getContent(), searchParams])
  const post = posts.find((item) => item.id === edit) ?? posts[0]
  const field = (name: string, value?: string, label?: string) => (
    <AdminField label={label || name} name={name} defaultValue={value} />
  )

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="পোস্ট ও গ্যালারি ব্যবস্থাপনা"
        description="ইভেন্ট, প্রতিযোগিতা, কার্যক্রম ও ফটো গ্যালারির একীভূত সংগ্রহ।"
        breadcrumb={[{ label: "ড্যাশবোর্ড", href: "/admin" }, { label: "পোস্ট ও গ্যালারি" }]}
      />

      {/* Existing posts */}
      {posts.length > 0 ? (
        <div className="rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-space-md shadow-xs">
          <p className="pb-2 text-label-md font-semibold text-admin-on-surface-variant">বিদ্যমান পোস্টসমূহ</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {posts.map((item) => (
              <Link
                key={item.id}
                href={`/admin/posts?edit=${item.id}`}
                className={`rounded-lg border p-3 text-sm transition-colors ${
                  item.id === post?.id
                    ? "border-admin-secondary bg-admin-secondary-container/50"
                    : "border-admin-outline-variant bg-admin-surface-container-low hover:bg-admin-surface-container"
                }`}
              >
                <b className="text-admin-on-surface">{item.title.bn}</b>
                <span className="ml-2 text-xs text-admin-outline">{postTypeLabels[item.type].bn}</span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {/* Editor */}
      <form
        action={savePost}
        className="grid gap-3.5 rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-space-md shadow-xs sm:grid-cols-2"
      >
        <input type="hidden" name="id" value={post?.id || ""} />
        {field("titleBn", post?.title.bn, "শিরোনাম (বাংলা)")}
        {field("titleEn", post?.title.en, "শিরোনাম (English)")}
        {field("slug", post?.slug, "স্লাগ")}
        <label className="block text-sm font-medium text-admin-on-surface">
          ধরন
          <select
            name="type"
            defaultValue={post?.type || "general"}
            className="mt-1 w-full cursor-pointer rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm text-admin-on-surface focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none"
          >
            {(Object.keys(postTypeLabels) as PostType[]).map((type) => (
              <option key={type} value={type}>
                {postTypeLabels[type].bn}
              </option>
            ))}
          </select>
        </label>
        {field("dateBn", post?.date?.bn, "তারিখ (বাংলা)")}
        {field("dateEn", post?.date?.en, "তারিখ (English)")}
        {field("locationBn", post?.location?.bn, "স্থান (বাংলা)")}
        {field("locationEn", post?.location?.en, "স্থান (English)")}
        <AdminTextarea label="সংক্ষিপ্ত বিবরণ (বাংলা)" name="shortBn" defaultValue={post?.shortDescription.bn} rows={2} className="sm:col-span-2" />
        <AdminTextarea label="পূর্ণ বিবরণ (বাংলা)" name="descriptionBn" defaultValue={post?.description.bn} rows={5} className="sm:col-span-2" />
        <label className="block text-sm font-medium text-admin-on-surface">
          স্ট্যাটাস
          <select
            name="status"
            defaultValue={post?.status || "draft"}
            className="mt-1 w-full cursor-pointer rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm text-admin-on-surface focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none"
          >
            <option value="draft">খসড়া</option>
            <option value="published">প্রকাশিত</option>
            <option value="archived">আর্কাইভ</option>
          </select>
        </label>
        <AdminSubmit label="পোস্ট সংরক্ষণ করুন" className="sm:col-span-2" />
      </form>
    </div>
  )
}
