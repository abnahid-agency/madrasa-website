import { notFound } from "next/navigation"
import { connection } from "next/server"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { SlideForm } from "@/components/admin/homepage/slide-form"
import { requirePermission } from "@/lib/admin-auth"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Edit Homepage Slide" }
export const instant = false

export default async function EditHomepageSlidePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("content")
  await connection()
  const { id } = await params
  const slide = await prisma.homepageSlider.findUnique({ where: { id } })
  if (!slide) notFound()
  return <div className="flex flex-col gap-6"><AdminPageHeader title="Edit Homepage Slide" description="Update this slide’s content, image, placement, and publication status." breadcrumb={[{ label: "Content" }, { label: "Homepage Manager", href: "/admin/homepage" }, { label: "Edit Slide" }]} /><SlideForm defaults={slide} /></div>
}
