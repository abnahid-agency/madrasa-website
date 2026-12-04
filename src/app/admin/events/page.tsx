import { redirect } from "next/navigation"

export default function LegacyEventsAdminPage(): never {
  redirect("/admin/posts?type=EVENT")
}
