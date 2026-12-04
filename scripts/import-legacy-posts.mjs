import { readFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { PrismaClient, Prisma } from "@prisma/client"

try {
  process.loadEnvFile(fileURLToPath(new URL("../.env", import.meta.url)))
} catch (error) {
  if (error?.code !== "ENOENT") throw error
}

const prisma = new PrismaClient()
const sourcePath = path.join(process.cwd(), ".data", "madrasa-content.json")
const typeMap = {
  general: "GENERAL",
  event: "EVENT",
  competition: "COMPETITION",
  educational: "EDUCATIONAL_PROGRAM",
  gallery: "GALLERY",
}

function localized(value) {
  if (!value || typeof value !== "object") return { bn: "", en: "" }
  return {
    bn: typeof value.bn === "string" ? value.bn : "",
    en: typeof value.en === "string" ? value.en : "",
  }
}

function legacyEntries(content) {
  const saved = Array.isArray(content.posts) ? content.posts : []
  const events = (content.events ?? []).map((event) => ({
    id: `event-${event.slug}`,
    slug: event.slug,
    type: "event",
    title: event.title,
    shortDescription: event.shortDescription,
    description: event.description,
    date: event.date,
    location: event.location,
    coverImage: event.image,
    coverImageAlt: event.imageAlt,
    photos: (content.albums ?? []).find((album) => album.eventSlug === event.slug)?.photos ?? [],
    competitions: event.competitions ?? [],
    published: event.published,
  }))
  const albums = (content.albums ?? [])
    .filter((album) => !album.eventSlug)
    .map((album) => ({
      id: `album-${album.id}`,
      slug: `gallery-${album.id}`,
      type: "gallery",
      title: album.title,
      shortDescription: album.description,
      description: album.description,
      date: album.eventDate,
      coverImage: album.coverImage,
      photos: album.photos,
      published: album.published,
    }))
  const bySlug = new Map()
  for (const post of [...events, ...albums, ...saved]) {
    if (post?.slug && !bySlug.has(post.slug)) bySlug.set(post.slug, post)
  }
  return [...bySlug.values()]
}

function imageData(post) {
  const cover = post.coverImage ?? post.image ?? null
  const photos = Array.isArray(post.photos) ? post.photos : []
  const gallery = photos
    .filter((photo) => typeof photo?.src === "string" && photo.src !== cover)
    .map((photo, sortOrder) => ({
      url: photo.src,
      sortOrder,
      altBn: localized(photo.alt).bn || localized(post.title).bn,
      altEn: localized(photo.alt).en || localized(post.title).en,
      captionBn: localized(photo.caption).bn || null,
      captionEn: localized(photo.caption).en || null,
    }))
  return { cover, gallery }
}

function postData(post, assetIdsByUrl) {
  const title = localized(post.title)
  const short = localized(post.shortDescription)
  const description = localized(post.description)
  const date = localized(post.date)
  const location = localized(post.location)
  const alt = localized(post.coverImageAlt ?? post.imageAlt)
  const { cover, gallery } = imageData(post)
  const featuredAssetId = cover ? assetIdsByUrl.get(cover) : undefined
  const status = post.status === "archived"
    ? "ARCHIVED"
    : post.published === true || post.status === "published"
      ? "PUBLISHED"
      : "DRAFT"
  return {
    id: typeof post.id === "string" ? post.id : undefined,
    slug: post.slug,
    type: typeMap[post.type] ?? "GENERAL",
    titleBn: title.bn || title.en || post.slug,
    titleEn: title.en || null,
    shortDescBn: short.bn || short.en || null,
    shortDescEn: short.en || null,
    bodyBn: description.bn || description.en || null,
    bodyEn: description.en || null,
    eventDateLabelBn: date.bn || null,
    eventDateLabelEn: date.en || null,
    locationBn: location.bn || null,
    locationEn: location.en || null,
    status,
    publishedAt: typeof post.publishedAt === "string" ? new Date(post.publishedAt) : null,
    featuredImageUrl: cover,
    featuredImageAltBn: alt.bn || title.bn,
    featuredImageAltEn: alt.en || title.en || "",
    ...(Array.isArray(post.competitions) ? { competitions: post.competitions } : {}),
    ...(featuredAssetId ? { featuredAsset: { connect: { id: featuredAssetId } } } : {}),
    images: {
      create: gallery.map((image) => {
        const assetId = assetIdsByUrl.get(image.url)
        return {
          ...image,
          ...(assetId ? { asset: { connect: { id: assetId } } } : {}),
        }
      }),
    },
  }
}

let imported = 0
let skipped = 0
try {
  const content = JSON.parse(await readFile(sourcePath, "utf8"))
  const entries = legacyEntries(content)
  const imageUrls = [...new Set(entries.flatMap((entry) => {
    const { cover, gallery } = imageData(entry)
    return [cover, ...gallery.map((image) => image.url)].filter(Boolean)
  }))]
  const storedAssets = imageUrls.length
    ? await prisma.imageKitAsset.findMany({
        where: {
          url: { in: imageUrls },
          category: { in: ["gallery", "events.posters"] },
          mimeType: "image/webp",
          deletedAt: null,
        },
        select: { id: true, url: true },
      })
    : []
  const assetIdsByUrl = new Map(storedAssets.map((asset) => [asset.url, asset.id]))
  for (const entry of entries) {
    try {
      await prisma.post.create({ data: postData(entry, assetIdsByUrl) })
      imported += 1
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        skipped += 1
        continue
      }
      throw error
    }
  }
  console.log(`Legacy content import complete: ${imported} imported, ${skipped} already present.`)
} catch (error) {
  if (error?.code === "ENOENT") {
    console.error("Legacy content file is missing. Run the existing app once to initialize .data/madrasa-content.json, then retry.")
  } else {
    console.error("Legacy content import failed.", error)
  }
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
