import type { Metadata } from "next"
import { Files } from "lucide-react"
import { InnerPage } from "@/components/layout/inner-page"
import { SectionCard } from "@/components/home/section-card"
import { PublicDownloads } from "@/components/downloads/public-downloads"
import { getPublicDownloads } from "@/lib/downloads/service"
import { createPageMetadata } from "@/lib/seo"

export const metadata: Metadata = createPageMetadata({
  title: "ডাউনলোডস",
  path: "/downloads",
})

export const instant = false

export default async function DownloadsPage() {
  const { documents, categories, classes } = await getPublicDownloads()

  return (
    <InnerPage
      title={{ bn: "ডাউনলোডস", en: "Downloads" }}
      subtitle={{
        bn: "ভর্তি ফরম, রুটিন, সার্টিফিকেট ও সার্কুলার",
        en: "Admission forms, routines, certificates and circulars",
      }}
    >
      <SectionCard
        headerClassName="bg-[var(--m-panel-green)]"
        title={{ bn: "প্রকাশিত নথি", en: "Published documents" }}
        icon={<Files />}
      >
        <PublicDownloads
          documents={documents}
          categories={categories}
          classes={classes}
        />
      </SectionCard>
    </InnerPage>
  )
}
