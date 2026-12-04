import type { PostType } from "@prisma/client"
import type { LocalizedText } from "@/lib/i18n"

export const CMS_POST_TYPES = [
  "GENERAL",
  "EVENT",
  "NEWS",
  "ANNOUNCEMENT",
  "CAMPUS_ACTIVITY",
  "EDUCATIONAL_PROGRAM",
  "COMPETITION",
  "GALLERY",
] as const satisfies readonly PostType[]

export const CMS_POST_TYPE_LABELS: Record<PostType, LocalizedText> = {
  GENERAL: { bn: "সাধারণ পোস্ট", en: "General post" },
  EVENT: { bn: "ইভেন্ট", en: "Event" },
  NEWS: { bn: "সংবাদ", en: "News" },
  ANNOUNCEMENT: { bn: "ঘোষণা", en: "Announcement" },
  CAMPUS_ACTIVITY: { bn: "ক্যাম্পাস কার্যক্রম", en: "Campus activity" },
  EDUCATIONAL_PROGRAM: { bn: "শিক্ষামূলক কার্যক্রম", en: "Educational program" },
  COMPETITION: { bn: "প্রতিযোগিতা", en: "Competition" },
  GALLERY: { bn: "ফটো গ্যালারি", en: "Photo gallery" },
}
