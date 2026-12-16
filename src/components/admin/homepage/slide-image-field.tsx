"use client"

import { ImagePlus, UploadCloud } from "lucide-react"
import Image from "next/image"
import { useEffect, useMemo, useRef, useState } from "react"

export function SlideImageField({ currentUrl }: { currentUrl?: string }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const previewUrl = useMemo(() => file ? URL.createObjectURL(file) : currentUrl ?? "", [currentUrl, file])

  useEffect(() => {
    if (file && previewUrl) return () => URL.revokeObjectURL(previewUrl)
  }, [file, previewUrl])

  function selectFile(next: File | undefined) {
    if (next?.type.startsWith("image/")) setFile(next)
  }

  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") inputRef.current?.click() }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => { event.preventDefault(); selectFile(event.dataTransfer.files[0]) }}
        className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-admin-outline-variant bg-admin-surface-container px-5 py-6 text-center transition hover:border-admin-primary hover:bg-admin-primary/5"
      >
        <UploadCloud className="size-7 text-admin-primary" aria-hidden />
        <p className="mt-2 text-sm font-semibold text-admin-on-surface">Drop an image here or browse</p>
        <p className="mt-1 text-xs text-admin-outline">JPEG, PNG, WebP, GIF or AVIF · max 10 MB</p>
        <input
          ref={inputRef}
          name="file"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="sr-only"
          onChange={(event) => selectFile(event.target.files?.[0])}
        />
        {file ? <p className="mt-2 max-w-full truncate text-xs font-medium text-admin-primary">Selected: {file.name}</p> : null}
      </div>
      <div className="relative flex min-h-36 items-center justify-center overflow-hidden rounded-xl border border-admin-outline-variant bg-admin-surface-container-low">
        {previewUrl ? <Image src={previewUrl} alt="Slide image preview" fill className="object-cover" unoptimized={previewUrl.startsWith("https://") && previewUrl.includes("blob.vercel-storage.com")} sizes="192px" /> : <div className="flex flex-col items-center gap-2 text-admin-outline"><ImagePlus className="size-7" aria-hidden /><span className="text-xs">Preview</span></div>}
      </div>
    </div>
  )
}
