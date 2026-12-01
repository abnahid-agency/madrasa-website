export const DEFAULT_AVATARS = {
  male: "/images/avatars/male-teacher.webp",
  female: "/images/avatars/female-teacher.webp",
} as const

export function defaultAvatar(gender: string): string {
  return gender.toLowerCase() === "female" ? DEFAULT_AVATARS.female : DEFAULT_AVATARS.male
}

export function transliterateBnToEn(value: string): string {
  const map: Record<string, string> = {
    "আ": "a", "ই": "i", "ঈ": "i", "উ": "u", "ঊ": "u", "এ": "e", "ঐ": "oi", "ও": "o", "ঔ": "ou",
    "ক": "k", "খ": "kh", "গ": "g", "ঘ": "gh", "ঙ": "ng", "চ": "ch", "ছ": "chh", "জ": "j", "ঝ": "jh",
    "ট": "t", "ঠ": "th", "ড": "d", "ঢ": "dh", "ণ": "n", "ত": "t", "থ": "th", "দ": "d", "ধ": "dh",
    "ন": "n", "প": "p", "ফ": "f", "ব": "b", "ভ": "bh", "ম": "m", "য": "y", "র": "r", "ল": "l",
    "শ": "sh", "ষ": "sh", "স": "s", "হ": "h", "য়": "y", "ং": "ng", "ঃ": "h", "ঁ": "n",
  }
  return value.split("").map((char) => map[char] ?? char).join("").replace(/\s+/g, " ").trim().replace(/\b\w/g, (char) => char.toUpperCase())
}
