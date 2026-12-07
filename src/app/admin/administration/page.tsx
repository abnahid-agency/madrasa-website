import { AdminPageHeader } from "@/components/admin/admin-page-header"
import {
  AdministrativeProfileForm,
  GoverningBoardMemberForm,
} from "@/components/admin/administration/administration-forms"
import { DeleteBoardMemberButton } from "@/components/admin/administration/delete-board-member-button"
import { prisma } from "@/lib/prisma"
import { CircleCheck, Pencil, Plus, UserRound, X } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import {
  deleteGoverningBoardMemberAction,
  saveAdministrativeProfileAction,
  saveGoverningBoardMemberAction,
} from "./actions"

export const metadata = { title: "প্রশাসনিক" }
export const instant = false

const BN_DIGITS = "০১২৩৪৫৬৭৮৯"

function toBnDigits(value: string | number) {
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)])
}

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
        active
          ? "bg-admin-success-container text-admin-on-success-container"
          : "bg-admin-surface-container-low text-admin-on-surface-variant"
      }`}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {active ? "সক্রিয়" : "নিষ্ক্রিয়"}
    </span>
  )
}

export default async function AdministrationAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; saved?: string }>
}) {
  const params = await searchParams
  const [profiles, members, editingMember] = await Promise.all([
    prisma.administrativeProfile.findMany({ orderBy: { positionType: "asc" } }),
    prisma.governingBoardMember.findMany({ orderBy: [{ displayOrder: "asc" }, { nameBn: "asc" }] }),
    params.edit
      ? prisma.governingBoardMember.findUnique({ where: { id: params.edit } })
      : Promise.resolve(null),
  ])
  const principal = profiles.find((profile) => profile.positionType === "PRINCIPAL")
  const vicePrincipal = profiles.find((profile) => profile.positionType === "VICE_PRINCIPAL")

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="প্রশাসনিক"
        description="অধ্যক্ষ, উপাধ্যক্ষ এবং গভর্নিং বডি ও ম্যানেজিং কমিটির তথ্য পরিচালনা করুন।"
        breadcrumb={[{ label: "প্রশাসন" }, { label: "প্রশাসনিক" }]}
      />
      {params.saved ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg bg-admin-success-container p-3 text-sm text-admin-on-success-container"
        >
          <span className="flex items-center gap-2">
            <CircleCheck aria-hidden className="size-4 shrink-0" />
            প্রশাসনিক তথ্য সংরক্ষণ হয়েছে।
          </span>
          <Link
            href="/admin/administration"
            aria-label="সফলতা বার্তা বন্ধ করুন"
            className="rounded-md p-1 transition-colors hover:opacity-70"
          >
            <X aria-hidden className="size-4" />
          </Link>
        </div>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold text-admin-primary">অধ্যক্ষ ও উপাধ্যক্ষ</h2>
        {principal ? (
          <AdministrativeProfileForm
            action={saveAdministrativeProfileAction}
            profile={principal}
            positionType="PRINCIPAL"
            title="অধ্যক্ষের বাণী"
          />
        ) : (
          <p role="alert" className="text-sm text-admin-error">
            ডাটাবেজে অধ্যক্ষের স্থায়ী পদটি নেই। মাইগ্রেশন চালানোর পর পৃষ্ঠাটি রিফ্রেশ করুন।
          </p>
        )}
        {vicePrincipal ? (
          <AdministrativeProfileForm
            action={saveAdministrativeProfileAction}
            profile={vicePrincipal}
            positionType="VICE_PRINCIPAL"
            title="উপাধ্যক্ষের বাণী"
          />
        ) : (
          <p role="alert" className="text-sm text-admin-error">
            ডাটাবেজে উপাধ্যক্ষের স্থায়ী পদটি নেই। মাইগ্রেশন চালানোর পর পৃষ্ঠাটি রিফ্রেশ করুন।
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-admin-primary">গভর্নিং বডি ও ম্যানেজিং কমিটি</h2>
          <span className="inline-flex items-center rounded-full bg-admin-surface-container-low px-2.5 py-0.5 text-xs font-medium text-admin-on-surface-variant">
            {toBnDigits(members.length)} জন সদস্য
          </span>
        </div>
        <p className="text-sm text-admin-on-surface-variant">
          সক্রিয় সদস্যরাই জনসাধারণের প্রশাসন পাতায় দেখা যাবে।
        </p>

        <div className="overflow-x-auto rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest">
          {members.length > 0 ? (
            <table className="w-full min-w-[720px] text-left text-sm">
              <caption className="sr-only">গভর্নিং বডি ও ম্যানেজিং কমিটির সদস্য তালিকা</caption>
              <thead className="border-b border-admin-outline-variant/40 bg-admin-surface-container-low">
                <tr>
                  <th scope="col" className="w-[38%] p-3 font-medium text-admin-on-surface-variant">সদস্য</th>
                  <th scope="col" className="w-[22%] p-3 font-medium text-admin-on-surface-variant">পদবি</th>
                  <th scope="col" className="w-[8%] p-3 font-medium text-admin-on-surface-variant">ক্রম</th>
                  <th scope="col" className="w-[18%] p-3 font-medium text-admin-on-surface-variant">অবস্থা</th>
                  <th scope="col" className="w-[14%] p-3 font-medium text-admin-on-surface-variant">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  const isEditingRow = params.edit === member.id
                  return (
                    <tr
                      key={member.id}
                      className={`border-b border-admin-outline-variant/20 last:border-0 ${isEditingRow ? "bg-admin-surface-container-low" : ""}`}
                    >
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          {member.photoUrl ? (
                            <Image
                              src={member.photoUrl}
                              alt={member.nameBn}
                              width={40}
                              height={40}
                              className="size-10 shrink-0 rounded-md object-cover"
                              unoptimized
                            />
                          ) : (
                            <span
                              aria-hidden
                              className="flex size-10 shrink-0 items-center justify-center rounded-md bg-admin-surface-container-low text-admin-on-surface-variant"
                            >
                              <UserRound className="size-5" />
                            </span>
                          )}
                          <span className="min-w-0">
                            <strong className="block truncate">{member.nameBn}</strong>
                            {member.nameEn ? (
                              <span className="block truncate text-xs text-admin-outline">{member.nameEn}</span>
                            ) : null}
                          </span>
                        </div>
                      </td>
                      <td className="p-3">{member.designationBn || member.designationEn || "—"}</td>
                      <td className="p-3 tabular-nums">{member.displayOrder}</td>
                      <td className="p-3">
                        <div className="flex flex-col items-start gap-1.5">
                          <StatusBadge active={member.isActive} />
                          <span className="text-xs text-admin-on-surface-variant">
                            {member.showOnHomepage ? "হোমপেজে দেখানো হয়" : "হোমপেজে লুকানো"}
                          </span>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1">
                          <Link
                            href={`/admin/administration?edit=${encodeURIComponent(member.id)}#member-form`}
                            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-admin-primary transition-colors hover:bg-admin-surface-container-low"
                          >
                            <Pencil aria-hidden className="size-4" />
                            {isEditingRow ? "সম্পাদনা হচ্ছে" : "সম্পাদনা"}
                          </Link>
                          <DeleteBoardMemberButton
                            action={deleteGoverningBoardMemberAction}
                            memberId={member.id}
                            name={member.nameBn}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <span
                aria-hidden
                className="flex size-12 items-center justify-center rounded-full bg-admin-surface-container-low text-admin-on-surface-variant"
              >
                <UserRound className="size-6" />
              </span>
              <p className="text-sm font-medium text-admin-on-surface">এখনও কোনো কমিটির সদস্য যোগ করা হয়নি।</p>
              <p className="text-sm text-admin-on-surface-variant">নিচের ফর্ম থেকে প্রথম সদস্যটি যোগ করুন।</p>
              <Link
                href="#member-form"
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-admin-on-primary transition-colors hover:opacity-90"
              >
                <Plus aria-hidden className="size-4" />
                সদস্য যোগ করুন
              </Link>
            </div>
          )}
        </div>

        {params.edit && !editingMember ? (
          <p role="alert" className="text-sm text-admin-error">
            সম্পাদনার জন্য নির্বাচিত সদস্যকে পাওয়া যায়নি — সদস্যটি আগেই মুছে ফেলা হয়েছে।{" "}
            <Link href="/admin/administration" className="underline">
              নতুন সদস্য যোগ করুন
            </Link>
          </p>
        ) : null}

        {/* key প্রোপটি জরুরি: অন্য সদস্য সম্পাদনা করতে গেলে ফর্ম নতুন করে লোড হয়,
            নাহলে আগের সদস্যের পুরোনো মান ইনপুটে আটকে থাকে। */}
        <div id="member-form" className="scroll-mt-24">
          <GoverningBoardMemberForm
            key={editingMember?.id ?? "new"}
            action={saveGoverningBoardMemberAction}
            member={editingMember}
          />
        </div>
      </section>
    </div>
  )
}