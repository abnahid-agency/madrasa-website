"use client"

import { useLanguage } from "@/components/language-provider"

export function LocalizedEventDate({ value }: { value: string }) {
  const { lang } = useLanguage()
  const label = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    dateStyle: "long",
  }).format(new Date(value))
  return <time dateTime={value}>{label}</time>
}
