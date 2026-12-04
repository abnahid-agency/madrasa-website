import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { PostForm } from "@/components/admin/posts/post-form"
import { CMS_POST_TYPES } from "@/lib/posts/labels"

export const metadata = { title: "নতুন পোস্ট" }
export const instant = false

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams
  const initialType = CMS_POST_TYPES.find((candidate) => candidate === type)
  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="নতুন পোস্ট তৈরি করুন"
        breadcrumb={[{ label: "ড্যাশবোর্ড", href: "/admin" }, { label: "পোস্টসমূহ", href: "/admin/posts" }, { label: "নতুন পোস্ট" }]}
      />
      <PostForm initialType={initialType} />
    </div>
  )
}
