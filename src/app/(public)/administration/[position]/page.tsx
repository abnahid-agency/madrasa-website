import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { InnerPage } from "@/components/layout/inner-page"
import { T } from "@/components/language-provider"
import { getAdministrativePositionFromSlug, getPublishedAdministrativeProfiles } from "@/lib/administration"
import { createPageMetadata } from "@/lib/seo"

export const instant = false

const positionText = {
  PRINCIPAL: {
    title: { bn: "অধ্যক্ষের বাণী", en: "Principal's Message" },
    suffix: { bn: "অধ্যক্ষ", en: "Principal" },
  },
  VICE_PRINCIPAL: {
    title: { bn: "উপাধ্যক্ষের বাণী", en: "Vice Principal's Message" },
    suffix: { bn: "উপাধ্যক্ষ", en: "Vice Principal" },
  },
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ position: string }>
}): Promise<Metadata> {
  const { position: slug } = await params
  const positionType = getAdministrativePositionFromSlug(slug)
  if (!positionType) return createPageMetadata({ title: "প্রশাসন", path: "/administration" })
  return createPageMetadata({
    title: positionText[positionType].title.bn,
    path: `/administration/${slug}`,
  })
}

export default async function AdministrativeMessagePage({
  params,
}: {
  params: Promise<{ position: string }>
}) {
  const { position: slug } = await params
  const positionType = getAdministrativePositionFromSlug(slug)
  if (!positionType) notFound()

  const profiles = await getPublishedAdministrativeProfiles()
  const profile = profiles.find((item) => item.positionType === positionType)
  if (!profile || !(profile.messageBn || profile.messageEn)) notFound()

  const content = positionText[positionType]
  const name = { bn: profile.nameBn, en: profile.nameEn || profile.nameBn }
  const designation = {
    bn: profile.designationBn || content.suffix.bn,
    en: profile.designationEn || content.suffix.en,
  }
  const signature = { bn: profile.signatureBn ?? "", en: profile.signatureEn ?? "" }

  return (
    <InnerPage title={content.title}>
      <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row">
          {profile.photoUrl ? (
            <Image
              src={profile.photoUrl}
              alt={`${content.suffix.bn} ${profile.nameBn}`}
              width={240}
              height={240}
              sizes="112px"
              className="size-[112px] shrink-0 rounded-md object-cover object-top ring-1 ring-slate-200"
            />
          ) : null}
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold text-[var(--m-ink-heading)]">
              <T t={name} />
            </h2>
            <p className="mt-1 text-sm text-slate-600"><T t={designation} /></p>
            <p className="mt-5 whitespace-pre-wrap text-[15px] leading-8 text-slate-700">
              <T t={{ bn: profile.messageBn ?? "", en: profile.messageEn ?? "" }} />
            </p>
            {signature.bn || signature.en ? (
              <p className="mt-6 font-semibold text-[var(--m-ink-heading)]"><T t={signature} /></p>
            ) : null}
          </div>
        </div>
        <Link href="/administration" className="mt-6 inline-flex text-sm font-medium text-[var(--m-blue)] underline">
          <T t={{ bn: "প্রশাসন পাতায় ফিরে যান", en: "Back to administration" }} />
        </Link>
      </article>
    </InnerPage>
  )
}
