import { T } from "@/components/language-provider"
import { InnerPage } from "@/components/layout/inner-page"
import { SectionCard } from "@/components/home/section-card"

export default function DownloadsLoading() {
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
      >
        <div role="status" aria-live="polite" className="flex flex-col gap-4 p-4">
          <T t={{ bn: "ডাউনলোড নথি লোড হচ্ছে…", en: "Loading downloads…" }} />
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex animate-pulse items-start gap-3">
              <span className="size-10 shrink-0 rounded bg-slate-100" />
              <span className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
                <span className="h-4 w-2/3 rounded bg-slate-100" />
                <span className="h-3 w-full rounded bg-slate-100" />
              </span>
            </div>
          ))}
        </div>
      </SectionCard>
    </InnerPage>
  )
}
