import { T } from "@/components/language-provider"
import { InnerPage } from "@/components/layout/inner-page"
import { SectionCard } from "@/components/home/section-card"

export default function NoticesLoading() {
  return (
    <InnerPage
      title={{ bn: "নোটিশ বোর্ড", en: "Notice Board" }}
      subtitle={{
        bn: "মাদরাসার সর্বশেষ বিজ্ঞপ্তি ও সিদ্ধান্তসমূহ",
        en: "The latest circulars and decisions of the madrasah",
      }}
    >
      <SectionCard
        headerClassName="bg-gradient-to-r from-[var(--m-cardblue-from)] to-[var(--m-cardblue-to)]"
        title={{ bn: "সব নোটিশ", en: "All notices" }}
      >
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-4 p-4"
        >
          <T t={{ bn: "নোটিশ লোড হচ্ছে…", en: "Loading notices…" }} />
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex animate-pulse items-start gap-3">
              <span className="h-12 w-[4.5rem] shrink-0 rounded bg-slate-100" />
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
