import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"
import { InnerPage } from "@/components/layout/inner-page"
import { PendingNote } from "@/components/layout/pending-note"
import { LeadershipCard } from "@/components/home/leadership-cards"
import { UsersRound } from "lucide-react"
import { SectionCard } from "@/components/home/section-card"
import Image from "next/image"
import { getPublishedAdministrativeProfiles, getPublishedGoverningBoardMembers, toLeadership } from "@/lib/administration"
import { T } from "@/components/language-provider"

export const metadata: Metadata = createPageMetadata({
  title: "প্রশাসন",
  path: "/administration",
})
export const instant = false

export default async function AdministrationPage() {
  const [profiles, members] = await Promise.all([
    getPublishedAdministrativeProfiles(),
    getPublishedGoverningBoardMembers(),
  ])
  const principal = profiles.find((profile) => profile.positionType === "PRINCIPAL")
  const vicePrincipal = profiles.find((profile) => profile.positionType === "VICE_PRINCIPAL")

  return (
    <InnerPage
      title={{ bn: "প্রশাসন", en: "Administration" }}
      subtitle={{
        bn: "অধ্যক্ষ, উপাধ্যক্ষ ও প্রতিষ্ঠান পরিচালনার দায়িত্বে নিয়োজিত ব্যক্তিবর্গ",
        en: "The principal, vice principal and the people charged with running the institution",
      }}
    >
      <div className="flex flex-col gap-4">
        {/* Anchor targets from the navigation: /administration#principal, #vice-principal */}
        <div id="principal" className="scroll-mt-4">
          {principal ? <LeadershipCard person={toLeadership(principal)} /> : null}
        </div>
        <div id="vice-principal" className="scroll-mt-4">
          {vicePrincipal ? <LeadershipCard person={toLeadership(vicePrincipal)} /> : null}
        </div>

        <SectionCard
          headerClassName="bg-[var(--m-sec-vp)]"
          title={{ bn: "গভর্নিং বডি ও ম্যানেজিং কমিটি", en: "Governing Body & Managing Committee" }}
          icon={<UsersRound />}
        >
          <div id="committee" className="p-3.5">
            {members.length === 0 ? (
              <PendingNote
                text={{
                  bn: "গভর্নিং বডির সদস্য তালিকা প্রশাসনের অনুমোদনের পর এখানে প্রকাশিত হবে।",
                  en: "The list of governing body members will be published here once approved by the administration.",
                }}
                variant="soon"
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {members.map((member) => (
                  <article key={member.id} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
                    {member.photoUrl ? (
                      <Image src={member.photoUrl} alt={member.nameBn} width={64} height={64} sizes="64px" className="size-16 shrink-0 rounded-md object-cover" />
                    ) : null}
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--m-ink-heading)]">
                        <T t={{ bn: member.nameBn, en: member.nameEn || member.nameBn }} />
                      </p>
                      {member.designationBn || member.designationEn ? (
                        <p className="mt-1 text-sm text-slate-600">
                          <T t={{ bn: member.designationBn, en: member.designationEn || member.designationBn }} />
                        </p>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </SectionCard>
      </div>
    </InnerPage>
  )
}
