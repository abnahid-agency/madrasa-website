import type { Metadata } from "next"
import { NotFoundContent } from "@/components/layout/not-found-content"

export const metadata: Metadata = {
  title: "পৃষ্ঠা পাওয়া যায়নি | 404",
}

export default function PublicNotFound() {
  return <NotFoundContent />
}
