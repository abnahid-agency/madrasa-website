import type { Metadata } from "next"
import { connection } from "next/server"
import { CalendarDays, Download, ExternalLink, FileDown, Files, HardDrive } from "lucide-react"
import { createPageMetadata } from "@/lib/seo"
import { infoPanels } from "@/data/madrasa"
import { T } from "@/components/language-provider"
import { InnerPage } from "@/components/layout/inner-page"
import { PendingNote } from "@/components/layout/pending-note"
import { SectionCard } from "@/components/home/section-card"
import { formatBnDate } from "@/lib/bn-format"
import { formatFileSize } from "@/lib/drive/categories"
import { getPublicDocuments } from "@/lib/drive/service"

export const metadata: Metadata = createPageMetadata({
  title: "ডাউনলোডস",
  path: "/downloads",
})

export const instant = false

/* Static catalogue entries are kept for items the office has not supplied yet.
   Published Google Drive documents are read at request time and only include
   records explicitly approved for public access. */
const downloads = infoPanels.find((panel) => panel.id === "downloads")!

export default async function DownloadsPage() {
  await connection()
  const publishedDocuments = await getPublicDocuments()

  return (
    <InnerPage
      title={{ bn: "ডাউনলোডস", en: "Downloads" }}
      subtitle={{
        bn: "ভর্তি ফরম, রুটিন, সার্টিফিকেট ও সার্কুলার",
        en: "Admission forms, routines, certificates and circulars",
      }}
    >
      <div className="flex flex-col gap-4">
        {publishedDocuments.length > 0 ? (
          <SectionCard
            headerClassName="bg-[var(--m-panel-green)]"
            title={{ bn: "প্রকাশিত নথি", en: "Published documents" }}
            icon={<Files />}
          >
            <ul className="flex flex-col p-2">
              {publishedDocuments.map((document) => (
                <li
                  key={document.id}
                  className="border-b border-slate-100 last:border-b-0"
                >
                  <div className="flex flex-col gap-2 px-2 py-2.5 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <FileDown
                        className="mt-0.5 size-4.5 shrink-0 text-[var(--m-panel-green)]"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-slate-800">
                          {document.title}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] text-slate-500">
                          <span className="rounded-full bg-[var(--m-notice-bg)] px-2 py-0.5 font-medium text-[var(--m-blue-strong)] ring-1 ring-[#CFE0F5]">
                            {document.categoryLabel}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <HardDrive className="size-3" aria-hidden="true" />
                            {formatFileSize(document.size)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="size-3" aria-hidden="true" />
                            {formatBnDate(document.uploadedAt)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 pl-7 sm:pl-0">
                      <a
                        href={document.contentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                      >
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        <T t={{ bn: "দেখুন", en: "View" }} />
                      </a>
                      <a
                        href={document.downloadUrl}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--m-blue-strong)] px-2.5 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[var(--m-nav)]"
                      >
                        <Download className="size-3.5" aria-hidden="true" />
                        <T t={{ bn: "ডাউনলোড", en: "Download" }} />
                      </a>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </SectionCard>
        ) : null}

        <SectionCard
          headerClassName="bg-[var(--m-panel-red)]"
          title={{ bn: "ডাউনলোড তালিকা", en: "Download list" }}
          icon={<Download />}
        >
          <ul className="flex flex-col p-2">
            {downloads.items.map((item, index) => (
              <li
                /* Anchor targets from the navigation:
                   /downloads#admission-form (first item),
                   /downloads#circulars (Notices & Circulars). */
                id={
                  index === 0
                    ? "admission-form"
                    : item.en === "Notices & circulars"
                      ? "circulars"
                      : undefined
                }
                key={index}
                className="scroll-mt-4 border-b border-slate-100 last:border-b-0"
              >
                <div className="flex min-h-12 items-center gap-2.5 px-2 py-1.5">
                  <FileDown className="size-4.5 shrink-0 text-[var(--m-panel-red)]" aria-hidden="true" />
                  <span className="min-w-0 flex-1 text-[14px] text-slate-700">
                    <T as="span" t={item} />
                  </span>
                  <span className="shrink-0 rounded-full bg-[var(--m-notice-bg)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--m-blue-strong)] ring-1 ring-[#CFE0F5]">
                    <T t={{ bn: "শীঘ্রই আপলোড হবে", en: "Uploading soon" }} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>

        <PendingNote
          text={{
            bn: "প্রতিটি ফরম ও সার্কুলার স্ক্যান করে এই তালিকায় ডাউনলোড লিংক হিসেবে সংযুক্ত হবে; আপাতত মাদরাসা অফিস থেকে ফরম সংগ্রহ করুন।",
            en: "Each form and circular will be scanned and attached to this list as a download link; collect forms from the madrasah office in the meantime.",
          }}
        />
      </div>
    </InnerPage>
  )
}
