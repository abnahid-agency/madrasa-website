import { DonationSection } from "@/components/home/donation-section";
import { EventsSection } from "@/components/home/events-section";
import { GallerySection } from "@/components/home/gallery-section";
import { HeroSlider } from "@/components/home/hero-slider";
import { InfoPanels } from "@/components/home/info-panels";
import { InstitutionIntro } from "@/components/home/institution-intro";
import { LeadershipCards, LeadershipCardsFallback } from "@/components/home/leadership-cards";
import { NoticeBoard } from "@/components/home/notice-board";
import { NoticeTicker } from "@/components/home/notice-ticker";
import { PostsSection } from "@/components/home/posts-section";
import { QuickLinks } from "@/components/home/quick-links";
import { createPageMetadata, educationalOrganizationSchema, SITE, websiteSchema } from "@/lib/seo";
import type { Metadata } from "next";
import { Suspense } from "react";
import { getActiveHomepageSlides } from "@/lib/homepage";

export const metadata: Metadata = createPageMetadata({
  title: SITE.title,
  path: "/",
});

export const instant = false;

export default async function HomePage() {
  const slides = await getActiveHomepageSlides();
  return (
    <>
      <NoticeTicker />

      <main className="pb-4">
        {/* One shared container wraps the hero and every homepage section so
            they all line up with the header and footer columns. */}
        <div className="site-container px-3 pt-3.5 sm:px-4">
          <HeroSlider slides={slides} />

          <div className="mt-3.5 grid gap-3.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
            {/* Left column */}
            <div className="flex min-w-0 flex-col gap-3.5">
              <InstitutionIntro />
              <Suspense fallback={<LeadershipCardsFallback />}>
                <LeadershipCards />
              </Suspense>
              <InfoPanels />
            </div>

            {/* Sidebar */}
            <aside aria-label="সাইডবার / Sidebar" className="flex w-full min-w-0 flex-col gap-3.5 xl:max-w-90">
              <QuickLinks />
              <Suspense
                fallback={
                  <div
                    className="h-64 animate-pulse rounded-lg border border-slate-100 bg-slate-50"
                    aria-label="Loading notice board"
                  />
                }
              >
                <NoticeBoard />
              </Suspense>
              <Suspense
                fallback={
                  <div
                    className="h-64 animate-pulse rounded-lg border border-slate-100 bg-slate-50"
                    aria-label="Loading posts"
                  />
                }
              >
                <PostsSection />
              </Suspense>
              <Suspense
                fallback={
                  <div
                    className="h-64 animate-pulse rounded-lg border border-slate-100 bg-slate-50"
                    aria-label="Loading events"
                  />
                }
              >
                <EventsSection />
              </Suspense>
              <GallerySection />
              <DonationSection />
            </aside>
          </div>
        </div>
      </main>

      {/* Structured data: search engines / AEO can resolve the organization and site search. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(educationalOrganizationSchema()).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteSchema()).replace(/</g, "\\u003c"),
        }}
      />
    </>
  );
}
