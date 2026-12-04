import { redirect } from "next/navigation"

export default function LegacyNewEventPage(): never {
  redirect("/admin/posts/new?type=EVENT")
}
