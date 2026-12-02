"use client"

import { useEffect } from "react"
import { T } from "@/components/language-provider"
import { Button } from "@/components/ui/button"

export default function NoticesError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Notice page failed to load:", error)
  }, [error])

  return (
    <main className="site-container px-3 py-8 sm:px-4">
      <section
        role="alert"
        className="rounded-md border border-slate-200 bg-white px-5 py-8 text-center shadow-sm"
      >
        <h1 className="text-lg font-bold text-slate-800">
          <T t={{ bn: "নোটিশ লোড করা যায়নি", en: "Notices could not be loaded" }} />
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          <T t={{ bn: "আবার চেষ্টা করুন।", en: "Please try again." }} />
        </p>
        <Button
          type="button"
          onClick={reset}
          className="mt-4"
        >
          <T t={{ bn: "আবার চেষ্টা করুন", en: "Try again" }} />
        </Button>
      </section>
    </main>
  )
}
