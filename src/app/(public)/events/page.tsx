import { redirect } from "next/navigation"

export default function EventsRedirectPage(): never {
  redirect("/posts?type=event")
}
