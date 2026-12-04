import Link from "next/link"
import { T } from "@/components/language-provider"

export function NotFoundContent() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 py-16">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-bold tracking-[0.2em] text-[var(--m-blue)]">404</p>
        <h1 className="mt-3 text-2xl font-bold text-[var(--m-ink-heading)]">
          <T t={{ bn: "পৃষ্ঠা পাওয়া যায়নি", en: "Page not found" }} />
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--m-meta)]">
          <T t={{
            bn: "লিংকটি ভুল হতে পারে অথবা পৃষ্ঠাটি সরিয়ে ফেলা হয়েছে।",
            en: "The link may be incorrect or the page may have been moved.",
          }} />
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="rounded-lg bg-[var(--m-blue)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90">
            <T t={{ bn: "হোমে ফিরে যান", en: "Back to home" }} />
          </Link>
          <Link href="/posts?type=event" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-[var(--m-blue-strong)] hover:bg-[var(--m-notice-bg)]">
            <T t={{ bn: "ইভেন্ট দেখুন", en: "Browse events" }} />
          </Link>
        </div>
      </section>
    </main>
  )
}
