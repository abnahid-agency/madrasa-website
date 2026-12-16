"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { saveDonation as persistDonation, type DonationInfo } from "@/lib/donation"
import { requirePermission } from "@/lib/admin-auth"

export async function saveDonation(formData: FormData): Promise<void> {
  const actor = await requirePermission("content")
  const text = (name: string) => String(formData.get(name) || "").trim()
  const donation: DonationInfo = {
    published: formData.get("published") === "on",
    title: { bn: text("titleBn") || "অনুদান", en: text("titleEn") || "Donation" },
    description: { bn: text("descriptionBn"), en: text("descriptionEn") },
    purpose: { bn: text("purposeBn"), en: text("purposeEn") },
    bankName: text("bankName"),
    branch: text("branch"),
    accountName: text("accountName"),
    accountNumber: text("accountNumber"),
    routingNumber: text("routingNumber"),
    mobileProvider: text("mobileProvider"),
    mobileNumber: text("mobileNumber"),
    instructions: { bn: text("instructionsBn"), en: text("instructionsEn") },
    contact: { bn: text("contactBn"), en: text("contactEn") },
  }
  await persistDonation(donation, actor.userId)
  revalidatePath("/donate"); revalidatePath("/en/donate")
  redirect("/admin/donation?updated=1")
}
