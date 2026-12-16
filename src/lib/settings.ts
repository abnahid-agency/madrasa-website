import "server-only"

import { Prisma } from "@prisma/client"
import { z } from "zod"
import { prisma } from "@/lib/prisma"

/**
 * Whitelisted, non-sensitive operational settings.
 *
 * Explicitly excluded: homepage/About institutional content, contact details,
 * authentication secrets, API keys, Drive tokens and any environment value.
 */

export const SETTINGS_KEYS = {
  noticesPerPage: "content.noticesPerPage",
  dashboardActivityLimit: "admin.dashboardActivityLimit",
} as const

export type SettingsKey = keyof typeof SETTINGS_KEYS

export const settingsSchema = z.object({
  noticesPerPage: z.coerce
    .number()
    .int("পৃষ্ঠা আকার পূর্ণসংখ্যা হতে হবে।")
    .min(1, "কমপক্ষে ১টি নোটিশ প্রতি পৃষ্ঠায়।")
    .max(50, "সর্বোচ্চ ৫০টি নোটিশ প্রতি পৃষ্ঠায়।"),
  dashboardActivityLimit: z.coerce
    .number()
    .int("কার্যক্রম সংখ্যা পূর্ণসংখ্যা হতে হবে।")
    .min(1, "কমপক্ষে ১টি কার্যক্রম দেখান।")
    .max(20, "সর্বোচ্চ ২০টি কার্যক্রম দেখান।"),
})

export type SiteSettings = z.infer<typeof settingsSchema>

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  noticesPerPage: 10,
  dashboardActivityLimit: 4,
}

function parseValue(key: SettingsKey, value: unknown): number | null {
  const schema =
    key === "noticesPerPage"
      ? settingsSchema.shape.noticesPerPage
      : settingsSchema.shape.dashboardActivityLimit
  const parsed = schema.safeParse(value)
  return parsed.success ? parsed.data : null
}

async function readSetting(key: SettingsKey): Promise<number | null> {
  try {
    const record = await prisma.siteSetting.findUnique({
      where: { key: SETTINGS_KEYS[key] },
      select: { value: true },
    })
    return record ? parseValue(key, record.value) : null
  } catch {
    // Before the additive migration is applied the table may not exist yet.
    // Public pages must keep working with their existing defaults.
    return null
  }
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const [noticesPerPage, dashboardActivityLimit] = await Promise.all([
    readSetting("noticesPerPage"),
    readSetting("dashboardActivityLimit"),
  ])
  return {
    noticesPerPage: noticesPerPage ?? DEFAULT_SITE_SETTINGS.noticesPerPage,
    dashboardActivityLimit:
      dashboardActivityLimit ?? DEFAULT_SITE_SETTINGS.dashboardActivityLimit,
  }
}

export async function saveSiteSettings(
  input: unknown,
  updatedById: string
): Promise<SiteSettings> {
  const parsed = settingsSchema.safeParse(input)
  if (!parsed.success) {
    throw new SettingsValidationError(parsed.error.issues[0]?.message ?? "সেটিংস সঠিক নয়।")
  }

  try {
    await prisma.$transaction(
      (Object.entries(SETTINGS_KEYS) as Array<[SettingsKey, string]>).map(([name, key]) =>
        prisma.siteSetting.upsert({
          where: { key },
          update: { value: parsed.data[name], updatedById },
          create: { key, value: parsed.data[name], updatedById },
        })
      )
    )
  } catch (error) {
    // The table is created by the reviewed migration; until it is applied the
    // admin gets an explicit message instead of a generic 500.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      throw new SettingsUnavailableError()
    }
    throw error
  }
  return parsed.data
}

export class SettingsValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "SettingsValidationError"
  }
}

export class SettingsUnavailableError extends Error {
  constructor() {
    super("সেটিংস ডেটাবেস টেবিলটি এখনো প্রস্তুত নয়। মাইগ্রেশন প্রয়োগ করুন।")
    this.name = "SettingsUnavailableError"
  }
}
