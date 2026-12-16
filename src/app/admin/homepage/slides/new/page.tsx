import { connection } from "next/server"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { SlideForm } from "@/components/admin/homepage/slide-form"
import { requirePermission } from "@/lib/admin-auth"

export const metadata = { title: "Create Homepage Slide" }
export const instant = false

export default async function NewHomepageSlidePage() {
  await requirePermission("content")
  await connection()
  return <div className="flex flex-col gap-6"><AdminPageHeader title="Create New Slide" description="Add a new image, message, and call to action to the homepage slider." breadcrumb={[{ label: "Content" }, { label: "Homepage Manager", href: "/admin/homepage" }, { label: "Create New Slide" }]} /><SlideForm /></div>
}
