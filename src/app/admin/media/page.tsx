import { redirect } from "next/navigation"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { MediaLibrary } from "@/components/media/media-library"
import { getDriveActor } from "@/lib/drive/auth"
import { getDriveDashboard } from "@/lib/drive/service"

export const metadata = { title: "মিডিয়া লাইব্রেরি" }
export const instant = false

/**
 * Google Drive media library (admin). The page is a thin server wrapper: all
 * Drive work happens in `src/lib/drive/*`, and the client component only talks
 * to the validated `/api/drive/*` route handlers.
 */
export default async function AdminMediaPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; driveError?: string; account?: string }>
}) {
  const actor = await getDriveActor()
  if (!actor) redirect("/login")

  const [data, params] = await Promise.all([getDriveDashboard(actor), searchParams])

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
        description="Google Drive-ভিত্তিক কেন্দ্রীয় ফাইল ব্যবস্থাপনা — নোটিশ, একাডেমিক নথি, ফলাফল, গ্যালারি ও প্রশাসনিক ফাইল।"
        breadcrumb={[{ label: "ড্যাশবোর্ড", href: "/admin" }, { label: "মিডিয়া লাইব্রেরি" }]}
      />
      <MediaLibrary
        mode="admin"
        initial={data}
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
