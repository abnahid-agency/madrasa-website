import { redirect } from "next/navigation"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { MediaLibrary } from "@/components/media/media-library"
import { getDriveActor } from "@/lib/drive/auth"
import { isDriveCategoryId } from "@/lib/drive/categories"
import { getDriveDashboard } from "@/lib/drive/service"
import { getImageKitLibraryData } from "@/lib/imagekit/service"

export const metadata = { title: "মিডিয়া লাইব্রেরি" }
export const instant = false

/**
 * The page loads Drive and ImageKit metadata; provider operations remain behind
 * their authenticated service and route-handler boundaries.
 */
export default async function AdminMediaPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; driveError?: string; account?: string; category?: string }>
}) {
  const actor = await getDriveActor()
  if (!actor) redirect("/login")

  const [data, params, imageKit] = await Promise.all([
    getDriveDashboard(actor),
    searchParams,
    getImageKitLibraryData(actor),
  ])
  const initialCategory =
    params.category && isDriveCategoryId(params.category) && actor.allowedCategories.includes(params.category)
      ? params.category
      : undefined

  const flash = params.driveError
    ? { kind: "error" as const, message: params.driveError }
    : params.connected
      ? {
          kind: "success" as const,
          message: params.account
            ? `Google Drive সংযুক্ত হয়েছে (${params.account})।`
            : "Google Drive সফলভাবে সংযুক্ত হয়েছে।",
        }
      : null

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="মিডিয়া লাইব্রেরি"
        description="Google Drive ও ImageKit-ভিত্তিক কেন্দ্রীয় মিডিয়া ব্যবস্থাপনা — নোটিশ, একাডেমিক নথি, ফলাফল, গ্যালারি ও প্রশাসনিক ফাইল।"
        breadcrumb={[{ label: "ড্যাশবোর্ড", href: "/admin" }, { label: "মিডিয়া লাইব্রেরি" }]}
      />
      <MediaLibrary
        mode="admin"
        initialCategory={initialCategory}
        initial={{ ...data, imageKit }}
        flash={flash}
        actor={{
          id: actor.id,
          name: actor.name,
          roleLabel: actor.roleLabel,
          allowedCategories: actor.allowedCategories,
          canManageConnection: actor.canManageConnection,
          canPublish: actor.canPublish,
          isSuperAdmin: actor.isSuperAdmin,
        }}
      />
    </div>
  )
}
