"use client"

import Link from "next/link"
import Image from "next/image"
import { useActionState, useEffect, useRef, useState } from "react"
import { ImagePlus, LoaderCircle, RefreshCw, Search, Trash2 } from "lucide-react"
import { transliterateBnToEn } from "@/lib/teacher-utils"
import type { Event, EventGalleryImage } from "@/lib/events/types"
import type { EventMediaAsset } from "@/lib/events/media-types"
import {
  createEventAction,
  updateEventAction,
  type EventActionState,
} from "@/app/admin/events/actions"

const initialState: EventActionState = { error: null, fieldErrors: {} }
const inputClass = "mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2.5 text-sm text-admin-on-surface focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none"

type SelectedImage = Pick<EventMediaAsset, "id" | "url" | "thumbnailUrl" | "altText" | "altTextEn">

function localDateValue(value?: string) {
  if (!value) return ""
  return value.slice(0, 10)
}

function makeSlug(titleEn: string, titleBn: string, eventDate: string) {
  const source = titleEn.trim() || transliterateBnToEn(titleBn)
  const slug = source.toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "")
  if (slug) return slug
  const date = eventDate ? eventDate.slice(0, 10) : new Date().toISOString().slice(0, 10)
  return `event-${date}-${crypto.randomUUID().slice(0, 6)}`
}

function Field({
  label,
  name,
  defaultValue,
  type = "text",
  required = false,
  rows,
  errors,
  onChange,
  onBlur,
}: {
  label: string
  name: string
  defaultValue: string
  type?: string
  required?: boolean
  rows?: number
  errors?: string[]
  onChange?: (value: string) => void
  onBlur?: () => void
}) {
  const control = rows ? (
    <textarea
      name={name}
      defaultValue={defaultValue}
      rows={rows}
      required={required}
      className={inputClass}
      onChange={(event) => onChange?.(event.currentTarget.value)}
      onBlur={onBlur}
    />
  ) : (
    <input
      name={name}
      type={type}
      defaultValue={defaultValue}
      required={required}
      className={inputClass}
      onChange={(event) => onChange?.(event.currentTarget.value)}
      onBlur={onBlur}
    />
  )
  return (
    <label className="block text-sm font-medium text-admin-on-surface">
      {label}
      {control}
      {errors?.map((error) => <span key={error} className="mt-1 block text-xs text-red-700">{error}</span>)}
    </label>
  )
}

export function EventForm({ event }: { event?: Event }) {
  const action = event ? updateEventAction.bind(null, event.id) : createEventAction
  const [state, formAction, pending] = useActionState(action, initialState)
  const [slug, setSlug] = useState(event?.slug ?? "")
  const slugInputRef = useRef<HTMLInputElement>(null)
  const [slugDirty, setSlugDirty] = useState(Boolean(event))
  const [titleBn, setTitleBn] = useState(event?.titleBn ?? "")
  const [titleEn, setTitleEn] = useState(event?.titleEn ?? "")
  const [eventDate, setEventDate] = useState(localDateValue(event?.eventDate))
  const [slugAvailability, setSlugAvailability] = useState<"idle" | "checking" | "available" | "taken" | "error">("idle")
  const [slugSuggestion, setSlugSuggestion] = useState("")
  const [coverImage, setCoverImage] = useState<SelectedImage | null>(
    event?.coverImageUrl
      ? {
          id: event.coverImageId ?? "",
          url: event.coverImageUrl,
          thumbnailUrl: event.coverImageThumbnailUrl ?? null,
          altText: event.coverImageAltBn,
          altTextEn: event.coverImageAltEn,
        }
      : null
  )
  const [coverAltBn, setCoverAltBn] = useState(event?.coverImageAltBn ?? "")
  const [coverAltEn, setCoverAltEn] = useState(event?.coverImageAltEn ?? "")
  const [gallery, setGallery] = useState<EventGalleryImage[]>(event?.gallery ?? [])
  const [mediaError, setMediaError] = useState("")
  const [mediaBusy, setMediaBusy] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState("")
  const [pickerAssets, setPickerAssets] = useState<EventMediaAsset[]>([])
  const [pickerLoading, setPickerLoading] = useState(false)
  const [draggedGalleryIndex, setDraggedGalleryIndex] = useState<number | null>(null)

  useEffect(() => {
    if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return
    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ slug })
        if (event?.id) params.set("excludeId", event.id)
        const response = await fetch(`/api/admin/events/slug?${params}`, {
          cache: "no-store",
          signal: controller.signal,
        })
        if (!response.ok) throw new Error("স্লাগ যাচাই করা যায়নি।")
        const result = (await response.json()) as { available: boolean; suggestion: string | null }
        setSlugAvailability(result.available ? "available" : "taken")
        setSlugSuggestion(result.suggestion ?? "")
      } catch (error) {
        if (!controller.signal.aborted) {
          setSlugAvailability("error")
          console.error("Event slug availability check failed.", error)
        }
      }
    }, 350)
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [event?.id, slug])

  const previewHref = event ? `/posts/${encodeURIComponent(event.slug)}?preview=1` : null
  const slugError = state.fieldErrors.slug?.[0]
  const slugChanged = Boolean(event?.status === "PUBLISHED" && slug !== event.slug)

  function regenerateSlug() {
    const generated = makeSlug(titleEn, titleBn, eventDate)
    setSlug(generated)
    setSlugAvailability("checking")
    setSlugDirty(true)
  }

  function ensureSlug() {
    if (slugDirty || (!titleBn.trim() && !titleEn.trim())) return
    const generated = makeSlug(titleEn, titleBn, eventDate)
    setSlug(generated)
    setSlugAvailability("checking")
    setSlugDirty(true)
    if (slugInputRef.current) slugInputRef.current.value = generated
  }

  async function loadMediaAssets(query = pickerQuery) {
    setPickerLoading(true)
    setMediaError("")
    try {
      const response = await fetch(`/api/admin/events/media?q=${encodeURIComponent(query)}`, { cache: "no-store" })
      const result = await response.json() as { assets?: EventMediaAsset[]; error?: string }
      if (!response.ok) throw new Error(result.error || "মিডিয়া লাইব্রেরি লোড করা যায়নি।")
      setPickerAssets(result.assets ?? [])
    } catch (error) {
      setMediaError(error instanceof Error ? error.message : "মিডিয়া লাইব্রেরি লোড করা যায়নি।")
    } finally {
      setPickerLoading(false)
    }
  }

  async function uploadFiles(files: File[], target: "cover" | "gallery") {
    if (!files.length) return
    setMediaBusy(true)
    setMediaError("")
    const uploaded: EventMediaAsset[] = []
    const failures: string[] = []
    for (const file of files) {
      const uploadData = new FormData()
      uploadData.set("file", file)
      uploadData.set("altText", target === "cover" ? coverAltBn : "")
      uploadData.set("altTextEn", target === "cover" ? coverAltEn : "")
      try {
        const response = await fetch("/api/admin/events/media", { method: "POST", body: uploadData })
        const result = await response.json() as { asset?: EventMediaAsset; error?: string }
        if (!response.ok || !result.asset) throw new Error(result.error || "ছবি আপলোড করা যায়নি।")
        uploaded.push(result.asset)
      } catch (error) {
        failures.push(error instanceof Error ? error.message : "ছবি আপলোড করা যায়নি।")
      }
    }
    if (uploaded.length && target === "cover") {
      const asset = uploaded[0]
      setCoverImage({
        id: asset.id,
        url: asset.url,
        thumbnailUrl: asset.thumbnailUrl,
        altText: asset.altText,
        altTextEn: asset.altTextEn,
      })
    }
    if (uploaded.length && target === "gallery") {
      setGallery((current) => [
        ...current,
        ...uploaded.map((asset, index) => ({
          id: asset.id,
          mediaAssetId: asset.id,
          url: asset.url,
          thumbnailUrl: asset.thumbnailUrl,
          altBn: asset.altText,
          altEn: asset.altTextEn,
          captionBn: "",
          captionEn: "",
          sortOrder: current.length + index,
        })),
      ])
    }
    if (failures.length) setMediaError(failures.join(" "))
    setMediaBusy(false)
  }

  function chooseCover(asset: EventMediaAsset) {
    setCoverImage({
      id: asset.id,
      url: asset.url,
      thumbnailUrl: asset.thumbnailUrl,
      altText: asset.altText,
      altTextEn: asset.altTextEn,
    })
    setCoverAltBn(asset.altText)
    setCoverAltEn(asset.altTextEn)
    setPickerOpen(false)
  }

  function updateGalleryImage(index: number, patch: Partial<EventGalleryImage>) {
    setGallery((current) => current.map((image, imageIndex) => imageIndex === index ? { ...image, ...patch } : image))
  }

  function moveGalleryImage(index: number, direction: -1 | 1) {
    setGallery((current) => {
      const target = index + direction
      if (target < 0 || target >= current.length) return current
      const reordered = current.slice()
      ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
      return reordered.map((image, sortOrder) => ({ ...image, sortOrder }))
    })
  }

  function reorderGalleryImage(from: number, to: number) {
    setGallery((current) => {
      if (from === to || to < 0 || to >= current.length) return current
      const reordered = current.slice()
      const [moved] = reordered.splice(from, 1)
      reordered.splice(to, 0, moved)
      return reordered.map((image, sortOrder) => ({ ...image, sortOrder }))
    })
  }

  return (
    <form
      action={formAction}
      onSubmit={ensureSlug}
      className="grid gap-4 rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-4 shadow-xs sm:grid-cols-2 sm:p-6"
    >
      <input type="hidden" name="coverImageId" value={coverImage?.id ?? ""} />
      <input type="hidden" name="coverImageUrl" value={coverImage?.url ?? ""} />
      <input type="hidden" name="coverImageThumbnailUrl" value={coverImage?.thumbnailUrl ?? ""} />
      <input type="hidden" name="coverImageAltBn" value={coverAltBn} />
      <input type="hidden" name="coverImageAltEn" value={coverAltEn} />
      <input type="hidden" name="gallery" value={JSON.stringify(gallery)} />
      <Field label="শিরোনাম (বাংলা)" name="titleBn" defaultValue={event?.titleBn ?? ""} required errors={state.fieldErrors.titleBn} onChange={setTitleBn} />
      <Field label="Title (English)" name="titleEn" defaultValue={event?.titleEn ?? ""} errors={state.fieldErrors.titleEn} onChange={setTitleEn} onBlur={ensureSlug} />
      <div className="sm:col-span-2">
        <label className="block text-sm font-medium text-admin-on-surface">
          স্লাগ
          <div className="mt-1 flex gap-2">
            <input
              ref={slugInputRef}
              name="slug"
              value={slug}
              onFocus={ensureSlug}
              onChange={(inputEvent) => {
                const nextSlug = inputEvent.currentTarget.value.toLowerCase().trim().replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").slice(0, 80)
                setSlug(nextSlug)
                setSlugAvailability(nextSlug ? "checking" : "idle")
                setSlugDirty(true)
              }}
              maxLength={80}
              className={inputClass}
              aria-invalid={Boolean(slugError || slugAvailability === "taken")}
            />
            <button type="button" onClick={regenerateSlug} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-admin-outline-variant px-3 text-xs font-medium hover:bg-admin-surface-container" aria-label="স্লাগ পুনরায় তৈরি">
              <RefreshCw className="size-3.5" aria-hidden="true" />
              পুনরায় তৈরি
            </button>
          </div>
          {slugAvailability === "checking" ? <span className="mt-1 block text-xs text-admin-on-surface-variant">স্লাগ যাচাই হচ্ছে…</span> : null}
          {slugAvailability === "available" ? <span className="mt-1 block text-xs text-emerald-700">স্লাগটি ব্যবহার করা যাবে।</span> : null}
          {slugAvailability === "taken" ? <span className="mt-1 block text-xs text-red-700">এই স্লাগটি ব্যবহৃত হয়েছে। শেষে -2 যোগ করে চেষ্টা করুন।</span> : null}
          {slugAvailability === "taken" && slugSuggestion ? (
            <button type="button" onClick={() => { setSlug(slugSuggestion); setSlugAvailability("checking") }} className="mt-1 text-xs font-medium text-admin-primary underline">
              প্রস্তাবিত স্লাগ ব্যবহার করুন: {slugSuggestion}
            </button>
          ) : null}
          {slugAvailability === "error" ? <span className="mt-1 block text-xs text-amber-700">স্লাগ যাচাই করা যায়নি; সংরক্ষণের সময় আবার যাচাই হবে।</span> : null}
          {slugError ? <span className="mt-1 block text-xs text-red-700">{slugError}</span> : null}
          {slugChanged ? <span className="mt-1 block text-xs text-amber-700">স্লাগ পরিবর্তনে পুরনো লিংক ভেঙে যেতে পারে।</span> : null}
        </label>
      </div>
      <Field label="তারিখ" name="eventDate" type="date" defaultValue={eventDate} required errors={state.fieldErrors.eventDate} onChange={setEventDate} />
      <Field label="স্থান (বাংলা)" name="locationBn" defaultValue={event?.locationBn ?? ""} errors={state.fieldErrors.locationBn} />
      <Field label="Location (English)" name="locationEn" defaultValue={event?.locationEn ?? ""} errors={state.fieldErrors.locationEn} />
      <Field label="সংক্ষিপ্ত বিবরণ (বাংলা)" name="shortDescBn" defaultValue={event?.shortDescBn ?? ""} rows={2} errors={state.fieldErrors.shortDescBn} />
      <Field label="Short description (English)" name="shortDescEn" defaultValue={event?.shortDescEn ?? ""} rows={2} errors={state.fieldErrors.shortDescEn} />
      <Field label="পূর্ণ বিবরণ (বাংলা)" name="bodyBn" defaultValue={event?.bodyBn ?? ""} rows={5} errors={state.fieldErrors.bodyBn} />
      <Field label="Full description (English)" name="bodyEn" defaultValue={event?.bodyEn ?? ""} rows={5} errors={state.fieldErrors.bodyEn} />
      <div className="sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-admin-on-surface">কভার ইমেজ</h2>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-medium hover:bg-admin-surface-container">
              <ImagePlus className="size-4" aria-hidden="true" />
              ছবি আপলোড
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={mediaBusy}
                onChange={(inputEvent) => {
                  const files = Array.from(inputEvent.currentTarget.files ?? [])
                  inputEvent.currentTarget.value = ""
                  void uploadFiles(files.slice(0, 1), "cover")
                }}
              />
            </label>
            <button type="button" onClick={() => { setPickerOpen(true); void loadMediaAssets("") }} className="rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-medium hover:bg-admin-surface-container">
              মিডিয়া লাইব্রেরি থেকে নির্বাচন
            </button>
            {coverImage ? <button type="button" onClick={() => { setCoverImage(null); setCoverAltBn(""); setCoverAltEn("") }} className="rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50">কভার সরান</button> : null}
          </div>
        </div>
        {coverImage?.url ? (
          <Image
            src={coverImage.url}
            alt={coverImage.altText || "ইভেন্টের কভার"}
            width={480}
            height={300}
            unoptimized
            className="mt-3 max-h-48 w-auto max-w-full rounded-lg object-cover"
          />
        ) : null}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="কভার ছবির বর্ণনা (বাংলা)" name="coverAltBn" defaultValue={coverAltBn} onChange={setCoverAltBn} />
          <Field label="Cover image alt text (English)" name="coverAltEn" defaultValue={coverAltEn} onChange={setCoverAltEn} />
        </div>
        <p className="mt-2 text-xs text-admin-on-surface-variant">JPG, PNG বা WebP; সর্বোচ্চ ৫ MB। নমুনা ছবিগুলো বাস্তব মাদরাসার ছবি নয়।</p>
      </div>
      <section className="space-y-3 sm:col-span-2" aria-labelledby="gallery-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="gallery-title" className="text-sm font-semibold text-admin-on-surface">ইভেন্ট ফটো গ্যালারি</h2>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-medium hover:bg-admin-surface-container">
            <ImagePlus className="size-4" aria-hidden="true" />
            একাধিক ছবি আপলোড
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={mediaBusy}
              onChange={(inputEvent) => {
                const files = Array.from(inputEvent.currentTarget.files ?? [])
                inputEvent.currentTarget.value = ""
                void uploadFiles(files, "gallery")
              }}
            />
          </label>
        </div>
        {gallery.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {gallery.map((image, index) => (
              <div
                key={image.id}
                draggable
                onDragStart={() => setDraggedGalleryIndex(index)}
                onDragOver={(dragEvent) => dragEvent.preventDefault()}
                onDrop={(dropEvent) => {
                  dropEvent.preventDefault()
                  if (draggedGalleryIndex !== null) reorderGalleryImage(draggedGalleryIndex, index)
                  setDraggedGalleryIndex(null)
                }}
                onDragEnd={() => setDraggedGalleryIndex(null)}
                className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 rounded-lg border border-admin-outline-variant p-3"
              >
                <Image src={image.thumbnailUrl || image.url} alt={image.altBn || "ইভেন্টের ছবি"} width={96} height={96} unoptimized className="size-24 rounded-md object-cover" />
                <div className="min-w-0 space-y-2">
                  <input aria-label="ছবির বাংলা ক্যাপশন" value={image.captionBn} onChange={(change) => updateGalleryImage(index, { captionBn: change.currentTarget.value })} placeholder="ক্যাপশন (বাংলা)" className={inputClass} />
                  <input aria-label="ছবির English caption" value={image.captionEn} onChange={(change) => updateGalleryImage(index, { captionEn: change.currentTarget.value })} placeholder="Caption (English)" className={inputClass} />
                  <div className="flex gap-2">
                    <input aria-label="ছবির বাংলা alt text" value={image.altBn} onChange={(change) => updateGalleryImage(index, { altBn: change.currentTarget.value })} placeholder="Alt text (বাংলা)" className={inputClass} />
                    <input aria-label="ছবির English alt text" value={image.altEn} onChange={(change) => updateGalleryImage(index, { altEn: change.currentTarget.value })} placeholder="Alt text (English)" className={inputClass} />
                  </div>
                  <div className="flex justify-end gap-1">
                    <button type="button" onClick={() => moveGalleryImage(index, -1)} disabled={index === 0} className="rounded border border-admin-outline-variant px-2 py-1 text-xs disabled:opacity-40">উপরে</button>
                    <button type="button" onClick={() => moveGalleryImage(index, 1)} disabled={index === gallery.length - 1} className="rounded border border-admin-outline-variant px-2 py-1 text-xs disabled:opacity-40">নিচে</button>
                    <button type="button" onClick={() => setGallery((current) => current.filter((_, itemIndex) => itemIndex !== index).map((photo, sortOrder) => ({ ...photo, sortOrder })))} className="rounded p-1 text-red-700 hover:bg-red-50" aria-label="ছবি সরান"><Trash2 className="size-4" aria-hidden="true" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="rounded-lg bg-admin-surface-container-low p-3 text-xs text-admin-on-surface-variant">এখনো কোনো গ্যালারি ছবি যোগ করা হয়নি।</p>}
      </section>
      {mediaError ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 sm:col-span-2">{mediaError}</p> : null}
      {mediaBusy ? <p className="inline-flex items-center gap-2 text-xs text-admin-on-surface-variant sm:col-span-2"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />ছবি আপলোড হচ্ছে…</p> : null}
      <label className="flex items-center gap-2 text-sm font-medium text-admin-on-surface">
        <input type="checkbox" name="published" defaultChecked={event?.status === "PUBLISHED"} className="size-4 accent-admin-primary" />
        প্রকাশিত
      </label>
      {state.error ? <p role="alert" className="sm:col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-admin-outline-variant pt-4 sm:col-span-2">
        <Link href="/admin/events" className="text-sm font-medium text-admin-on-surface-variant hover:underline">বাতিল</Link>
        <div className="flex items-center gap-2">
          {previewHref ? <Link href={previewHref} target="_blank" rel="noreferrer" className="rounded-lg border border-admin-outline-variant px-4 py-2 text-sm font-medium hover:bg-admin-surface-container">প্রিভিউ</Link> : null}
          <button type="submit" disabled={pending || mediaBusy || slugAvailability === "taken" || slugAvailability === "checking"} className="inline-flex items-center gap-2 rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-admin-on-primary disabled:cursor-not-allowed disabled:opacity-60">
            {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
            {event ? "আপডেট করুন" : "ইভেন্ট সংরক্ষণ করুন"}
          </button>
        </div>
      </div>
      {pickerOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="presentation" onMouseDown={(mouseEvent) => {
          if (mouseEvent.target === mouseEvent.currentTarget) setPickerOpen(false)
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="media-picker-title" className="max-h-[85vh] w-full max-w-3xl overflow-auto rounded-xl bg-white p-4 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <h2 id="media-picker-title" className="text-lg font-semibold">মিডিয়া লাইব্রেরি</h2>
              <button type="button" onClick={() => setPickerOpen(false)} className="rounded-md px-3 py-1 text-sm hover:bg-slate-100">বন্ধ</button>
            </div>
            <div className="my-4 flex gap-2">
              <input value={pickerQuery} onChange={(change) => setPickerQuery(change.currentTarget.value)} className={inputClass} placeholder="ছবি খুঁজুন" aria-label="মিডিয়া লাইব্রেরি অনুসন্ধান" />
              <button type="button" onClick={() => { void loadMediaAssets(pickerQuery) }} className="inline-flex items-center gap-1 rounded-lg bg-admin-primary px-3 py-2 text-sm text-admin-on-primary"><Search className="size-4" aria-hidden="true" />খুঁজুন</button>
            </div>
            {pickerLoading ? <p className="py-8 text-center text-sm">মিডিয়া লাইব্রেরি লোড হচ্ছে…</p> : null}
            {!pickerLoading && pickerAssets.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {pickerAssets.map((asset) => (
                  <button type="button" key={asset.id} onClick={() => chooseCover(asset)} className="overflow-hidden rounded-lg border border-slate-200 text-left hover:border-admin-primary">
                    <Image src={asset.thumbnailUrl || asset.url} alt={asset.altText || asset.altTextEn || "মিডিয়া লাইব্রেরির ছবি"} width={320} height={240} unoptimized className="aspect-[4/3] w-full object-cover" />
                    <span className="block truncate p-2 text-xs">{asset.altText || asset.storageKey.split("/").pop()}</span>
                  </button>
                ))}
              </div>
            ) : null}
            {!pickerLoading && !pickerAssets.length ? <p className="py-8 text-center text-sm text-slate-600">মিডিয়া লাইব্রেরিতে কোনো ছবি নেই।</p> : null}
          </section>
        </div>
      ) : null}
    </form>
  )
}
