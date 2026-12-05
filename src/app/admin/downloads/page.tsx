import { DownloadsClient } from "@/components/admin/downloads/downloads-client"
import { requirePermission } from "@/lib/admin-auth"
import { getDownloadAdminData } from "@/lib/downloads/service"

export const metadata = { title: "ডাউনলোড ব্যবস্থাপনা" }
export const instant = false

export default async function AdminDownloadsPage() {
  await requirePermission("content")
  const data = await getDownloadAdminData()
  return <DownloadsClient initial={data} />
}
