"use client"

import { useLanguage } from "@/components/language-provider"

export function LocalizedRichContent({ bn, en }: { bn: string; en: string }) {
  const { lang } = useLanguage()
  const content = lang === "en" ? en || bn : bn || en
  if (!content) return null
  return (
    <div
      className="post-rich-content text-base leading-8 text-slate-700"
      dangerouslySetInnerHTML={{ __html: content }}
    />
  )
}
