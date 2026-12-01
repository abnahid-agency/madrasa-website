import { NoticesClient } from "@/components/admin/notices/notices-client"
import { noticeService } from "@/lib/notices"

export const metadata = { title: "নোটিশ ব্যবস্থাপনা" }
export const instant = false

/** Auth is handled once by the (dashboard) layout — this page only loads data. */
export default async function AdminNoticesPage() {
  const notices = await noticeService.list()
  return <NoticesClient initialNotices={notices} />
}
