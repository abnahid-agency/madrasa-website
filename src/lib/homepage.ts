import "server-only"

import { prisma } from "@/lib/prisma"
import { heroSlides } from "@/data/hero/hero"

export type HomepageSlide = {
  id: string
  image: string
  mobileImage: string | null
  position: "center" | "top" | "left" | "right"
  caption: { bn: string; en: string }
  description: { bn: string; en: string }
  cta: { labelBn: string; labelEn: string; url: string } | null
}

function positionOf(value: string): HomepageSlide["position"] {
  return value === "top" || value === "left" || value === "right" ? value : "center"
}

export async function getActiveHomepageSlides(): Promise<HomepageSlide[]> {
  let records: Awaited<ReturnType<typeof prisma.homepageSlider.findMany>>
  try {
    records = await prisma.homepageSlider.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }] })
  } catch {
    records = []
  }
  if (records.length === 0) {
    return heroSlides.map((slide, index) => ({
      id: `fallback-${index}`,
      image: slide.image,
      mobileImage: null,
      position: slide.position,
      caption: slide.caption,
      description: { bn: "", en: "" },
      cta: null,
    }))
  }
  return records.map((record) => ({
    id: record.id,
    image: record.imageUrl,
    mobileImage: record.mobileImageUrl,
    position: positionOf(record.position),
    caption: { bn: record.titleBn, en: record.titleEn },
    description: { bn: record.descriptionBn, en: record.descriptionEn },
    cta: record.ctaUrl && (record.ctaLabelBn || record.ctaLabelEn)
      ? { labelBn: record.ctaLabelBn ?? "", labelEn: record.ctaLabelEn ?? "", url: record.ctaUrl }
      : null,
  }))
}

export async function listHomepageSlides() {
  return prisma.homepageSlider.findMany({ orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }] })
}
