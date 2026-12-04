import { notFound } from "next/navigation"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { PostForm } from "@/components/admin/posts/post-form"
import { getPostRepository } from "@/lib/posts"

export const metadata = { title: "পোস্ট সম্পাদনা" }
export const instant = false

export default async function EditPostPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ saved?: string }>
}) {
  const [{ id }, query] = await Promise.all([params, searchParams])
  let post
  try {
    post = await getPostRepository().getById(id)
  } catch (error) {
    console.error("Could not load post for editing.", error)
    return <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">পোস্টটি লোড করা যায়নি। ডাটাবেস মাইগ্রেশন প্রয়োগ হয়েছে কি না যাচাই করুন।</p>
  }
  if (!post) notFound()
  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="পোস্ট সম্পাদনা"
        breadcrumb={[{ label: "ড্যাশবোর্ড", href: "/admin" }, { label: "পোস্টসমূহ", href: "/admin/posts" }, { label: post.titleBn }]}
      />
      {query.saved === "1" ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">পোস্টটি সংরক্ষণ করা হয়েছে।</p> : null}
      <PostForm post={post} />
    </div>
  )
}
