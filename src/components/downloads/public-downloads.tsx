"use client"

import { useMemo, useState } from "react"
import { CalendarDays, Download, FileDown, HardDrive, Search } from "lucide-react"
import { T, useLanguage } from "@/components/language-provider"
import { formatBnDate } from "@/lib/bn-format"
import { formatFileSize } from "@/lib/drive/categories"
import type { DownloadCategoryData, DownloadClassData, PublicDownloadData } from "@/lib/downloads/types"

export function PublicDownloads({
  documents,
  categories,
  classes,
}: {
  documents: PublicDownloadData[]
  categories: DownloadCategoryData[]
  classes: DownloadClassData[]
}) {
  const { lang } = useLanguage()
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("")
  const [schoolClass, setSchoolClass] = useState("")

  const filteredDocuments = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return documents.filter((document) => {
      if (category && document.category.slug !== category) return false
      if (schoolClass && document.schoolClass?.slug !== schoolClass) return false
      if (!needle) return true
      const searchable = [
        document.titleBn,
        document.titleEn,
        document.descriptionBn,
        document.descriptionEn,
        document.category.nameBn,
        document.category.nameEn,
        document.schoolClass?.nameBn,
        document.schoolClass?.nameEn,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase()
      return searchable.includes(needle)
    })
  }, [documents, query, category, schoolClass])

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-3">
        <label className="relative block">
          <span className="sr-only">
            <T t={{ bn: "নথি খুঁজুন", en: "Search documents" }} />
          </span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={lang === "en" ? "Search downloads" : "নথি খুঁজুন"}
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-[var(--m-blue)]"
          />
        </label>
        <label>
          <span className="sr-only">
            <T t={{ bn: "ক্যাটাগরি অনুযায়ী", en: "Filter by category" }} />
          </span>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--m-blue)]"
          >
            <option value="">{lang === "en" ? "All categories" : "সব ক্যাটাগরি"}</option>
            {categories.map((item) => (
              <option key={item.id} value={item.slug}>
                {lang === "en" && item.nameEn ? item.nameEn : item.nameBn}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">
            <T t={{ bn: "ক্লাস অনুযায়ী", en: "Filter by class" }} />
          </span>
          <select
            value={schoolClass}
            onChange={(event) => setSchoolClass(event.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--m-blue)]"
          >
            <option value="">{lang === "en" ? "All classes" : "সব ক্লাস"}</option>
            {classes.map((item) => (
              <option key={item.id} value={item.slug}>
                {lang === "en" && item.nameEn ? item.nameEn : item.nameBn}
              </option>
            ))}
          </select>
        </label>
      </div>

      {filteredDocuments.length > 0 ? (
        <ul className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {filteredDocuments.map((document) => (
            <li key={document.id} className="border-b border-slate-100 last:border-b-0">
              <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:p-4">
                <FileDown className="hidden size-5 shrink-0 text-[var(--m-blue)] sm:block" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="break-words text-sm font-semibold text-slate-800">
                      {lang === "en" && document.titleEn ? document.titleEn : document.titleBn}
                    </h2>
                    {document.isFeatured ? (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        <T t={{ bn: "গুরুত্বপূর্ণ", en: "Important" }} />
                      </span>
                    ) : null}
                  </div>
                  {document.descriptionBn || document.descriptionEn ? (
                    <p className="mt-1 whitespace-pre-line text-xs leading-5 text-slate-600">
                      {lang === "en"
                        ? document.descriptionEn || document.descriptionBn
                        : document.descriptionBn || document.descriptionEn}
                    </p>
                  ) : null}
                  <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                    <span className="rounded-full bg-[var(--m-notice-bg)] px-2 py-0.5 font-medium text-[var(--m-blue-strong)] ring-1 ring-[#CFE0F5]">
                      {lang === "en" && document.category.nameEn
                        ? document.category.nameEn
                        : document.category.nameBn}
                    </span>
                    {document.schoolClass ? (
                      <span>
                        {lang === "en" && document.schoolClass.nameEn
                          ? document.schoolClass.nameEn
                          : document.schoolClass.nameBn}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1">
                      <HardDrive className="size-3" aria-hidden="true" />
                      {formatFileSize(document.file.size)}
                      {document.file.mimeType ? ` · ${document.file.mimeType}` : ""}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="size-3" aria-hidden="true" />
                      {formatBnDate(document.publishedAt)}
                    </span>
                  </p>
                </div>
                <a
                  href={`/api/downloads/${encodeURIComponent(document.slug)}/content?download=1`}
                  className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--m-blue-strong)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--m-nav)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--m-blue)]"
                >
                  <Download className="size-4" aria-hidden="true" />
                  <T t={{ bn: "ডাউনলোড", en: "Download" }} />
                </a>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-500">
          {documents.length === 0 ? (
            <T t={{ bn: "বর্তমানে কোনো প্রকাশিত ডাউনলোড নেই।", en: "There are no published downloads yet." }} />
          ) : (
            <T t={{ bn: "আপনার খোঁজের সঙ্গে মেলে এমন নথি পাওয়া যায়নি।", en: "No documents match your search." }} />
          )}
        </p>
      )}
    </div>
  )
}
