import "server-only"

import type { AdministrativePositionType } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import type { Leadership } from "@/data/leadership/leadership"

const positionLabels: Record<
  AdministrativePositionType,
  { id: Leadership["id"]; title: Leadership["titleKey"]; suffixBn: string; suffixEn: string; fallbackImage: string }
> = {
  PRINCIPAL: {
    id: "principal",
    title: "principalTitle",
    suffixBn: "অধ্যক্ষ",
    suffixEn: "Principal",
    fallbackImage: "/images/principal.jpg",
  },
  VICE_PRINCIPAL: {
    id: "vice-principal",
    title: "vicePrincipalTitle",
    suffixBn: "উপাধ্যক্ষ",
    suffixEn: "Vice Principal",
    fallbackImage: "/images/vice-principal.jpg",
  },
}

export async function getPublishedAdministrativeProfiles() {
  return prisma.administrativeProfile.findMany({
    where: { isActive: true, showOnHomepage: true },
    orderBy: [{ displayOrder: "asc" }, { positionType: "asc" }],
  })
}

export async function getPublishedGoverningBoardMembers() {
  return prisma.governingBoardMember.findMany({
    where: { isActive: true, showOnHomepage: true },
    orderBy: [{ displayOrder: "asc" }, { nameBn: "asc" }],
  })
}

export function toLeadership(profile: {
  positionType: AdministrativePositionType
  nameBn: string
  nameEn: string
  designationBn: string
  designationEn: string
  photoUrl: string | null
  messageBn: string | null
  messageEn: string | null
}): Leadership {
  const position = positionLabels[profile.positionType]
  return {
    id: position.id,
    titleKey: position.title,
    image: profile.photoUrl || position.fallbackImage,
    imageAlt: {
      bn: `${position.suffixBn} ${profile.nameBn}`,
      en: `${position.suffixEn} ${profile.nameEn || profile.nameBn}`,
    },
    message: { bn: profile.messageBn ?? "", en: profile.messageEn ?? "" },
    name: { bn: profile.nameBn, en: profile.nameEn || profile.nameBn },
    nameSuffix: { bn: position.suffixBn, en: position.suffixEn },
    designation: {
      bn: profile.designationBn || position.suffixBn,
      en: profile.designationEn || position.suffixEn,
    },
  }
}

export function getAdministrativePositionFromSlug(slug: string): AdministrativePositionType | null {
  if (slug === "principal") return "PRINCIPAL"
  if (slug === "vice-principal") return "VICE_PRINCIPAL"
  return null
}
