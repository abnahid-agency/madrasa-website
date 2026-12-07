import { NoticeBoardList } from "@/components/home/notice-board-list"
import { SectionCard } from "@/components/home/section-card"
import { T } from "@/components/language-provider"
import { UI } from "@/lib/i18n"
import { listPublishedNotices } from "@/lib/notices"
import { BellDot, Plus } from "lucide-react"
import Link from "next/link"

export async function NoticeBoard() {
  const notices = await listPublishedNotices(5)

  return (
    <SectionCard
      headerClassName="bg-gradient-to-r from-[var(--m-cardblue-from)] to-[var(--m-cardblue-to)]"
      title={{ bn: "নোটিশ বোর্ড", en: "Notice Board" }}
      icon={<BellDot />}
      action={
        <Link
          href="/notices"
          className="flex shrink-0 items-center gap-1 rounded bg-white/15 px-2 py-1 text-[12px] font-medium text-white transition-colors hover:bg-white/25"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          <T as="span" t={UI.viewAllNotices} />
        </Link>
      }
    >
      <NoticeBoardList notices={notices} />
    </SectionCard>
  )
}
