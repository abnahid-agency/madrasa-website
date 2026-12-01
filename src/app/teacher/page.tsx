import { redirect } from "next/navigation"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { MediaLibrary } from "@/components/media/media-library"
import { getTeacherDriveActor } from "@/lib/drive/auth"
import { getDriveDashboard } from "@/lib/drive/service"

export const metadata = { title: "আমার ফাইল" }
export const instant = false

export default async function TeacherPage() {
  const actor = await getTeacherDriveActor()
  if (!actor) redirect("/teacher/login")

  const data = await getDriveDashboard(actor)

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="আমার ফাইল"
        description="আপনার অনুমোদিত ক্যাটাগরিতে ফাইল আপলোড করুন এবং নিজের আপলোড করা ফাইল দেখুন। প্রকাশ ও ড্রাইভ সংযোগ শুধু প্রশাসনের হাতে।"
        breadcrumb={[{ label: "শিক্ষক পোর্টাল" }, { label: "আমার ফাইল" }]}
      />
      <MediaLibrary
        mode="teacher"
        initial={data}
        flash={null}
        actor={{
          id: actor.id,
          name: actor.name,
          roleLabel: actor.roleLabel,
          allowedCategories: actor.allowedCategories,
          canManageConnection: false,
          canPublish: false,
          isSuperAdmin: false,
        }}
      />
    </div>
  )
}
