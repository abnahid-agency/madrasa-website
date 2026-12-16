import type { Metadata } from "next"
import { DonationPage } from "@/components/donation/donation-page"
import { getDonation } from "@/lib/donation"
import { createPageMetadata } from "@/lib/seo"

export const instant = false
export const metadata: Metadata = createPageMetadata({ title: "অনুদান", path: "/donate" })
export default async function DonateRoute() { const donation = await getDonation(); return <DonationPage donation={donation} /> }
