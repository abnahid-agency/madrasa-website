"use client"

import Image from "next/image"
import { useState } from "react"
import type { GalleryPhoto } from "@/data/gallery/gallery"
import { ImageLightbox } from "@/components/gallery/image-lightbox"
import { useLanguage } from "@/components/language-provider"
import { postImageUrl } from "@/lib/posts/image-url"

export function EventPhotos({ photos }: { photos: GalleryPhoto[] }) {
  const { lang } = useLanguage()
  const [selected, setSelected] = useState<number | null>(null)
  return <><div className="grid grid-cols-2 gap-2 p-3 md:grid-cols-3">{photos.map((photo, index) => <figure key={photo.id} className="overflow-hidden rounded-lg"><button type="button" onClick={() => setSelected(index)} className="relative block aspect-[4/3] w-full overflow-hidden focus-visible:outline-2 focus-visible:outline-[var(--m-blue)]"><Image src={postImageUrl(photo.src, photo.assetId ?? null, 800) ?? photo.src} alt={photo.alt[lang]} fill sizes="(max-width: 767px) 50vw, 300px" unoptimized={Boolean(photo.assetId)} className="object-cover transition-transform hover:scale-105" /></button>{photo.caption?.[lang] ? <figcaption className="px-2 py-1.5 text-sm text-[var(--m-meta)]">{photo.caption[lang]}</figcaption> : null}</figure>)}</div><ImageLightbox key={selected ?? "closed"} photos={photos} selectedIndex={selected} onClose={() => setSelected(null)} /></>
}
