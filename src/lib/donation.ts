import "server-only"

import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"

export type DonationInfo = {
  published: boolean
  title: { bn: string; en: string }
  description: { bn: string; en: string }
  purpose: { bn: string; en: string }
  bankName?: string
  branch?: string
  accountName?: string
  accountNumber?: string
  routingNumber?: string
  mobileProvider?: string
  mobileNumber?: string
  instructions: { bn: string; en: string }
  contact: { bn: string; en: string }
}

export const DEFAULT_DONATION: DonationInfo = {
  published: false,
  title: { bn: "অনুদান", en: "Donation" },
  description: { bn: "", en: "" },
  purpose: { bn: "", en: "" },
  instructions: { bn: "", en: "" },
  contact: { bn: "", en: "" },
}

const DONATION_SETTING_KEY = "content.donation"

function isDonationInfo(value: unknown): value is DonationInfo {
  if (!value || typeof value !== "object") return false
  const candidate = value as Partial<DonationInfo>
  return (
    typeof candidate.published === "boolean" &&
    typeof candidate.title?.bn === "string" &&
    typeof candidate.title?.en === "string" &&
    typeof candidate.description?.bn === "string" &&
    typeof candidate.description?.en === "string" &&
    typeof candidate.purpose?.bn === "string" &&
    typeof candidate.purpose?.en === "string" &&
    typeof candidate.instructions?.bn === "string" &&
    typeof candidate.instructions?.en === "string" &&
    typeof candidate.contact?.bn === "string" &&
    typeof candidate.contact?.en === "string"
  )
}

export async function getDonation(): Promise<DonationInfo> {
  try {
    const setting = await prisma.siteSetting.findUnique({
      where: { key: DONATION_SETTING_KEY },
      select: { value: true },
    })
    return isDonationInfo(setting?.value) ? setting.value : DEFAULT_DONATION
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      return DEFAULT_DONATION
    }
    throw error
  }
}

export async function saveDonation(donation: DonationInfo, updatedById: string): Promise<void> {
  await prisma.siteSetting.upsert({
    where: { key: DONATION_SETTING_KEY },
    update: { value: donation as Prisma.InputJsonValue, updatedById },
    create: { key: DONATION_SETTING_KEY, value: donation as Prisma.InputJsonValue, updatedById },
  })
}
