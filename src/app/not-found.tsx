import type { Metadata } from "next"
import PublicLayout from "./(public)/layout"
import { NotFoundContent } from "@/components/layout/not-found-content"

export const metadata: Metadata = {
  title: "পৃষ্ঠা পাওয়া যায়নি | 404",
}

export default function NotFound() {
  return (
    <PublicLayout>
      <NotFoundContent />
    </PublicLayout>
  )
}
