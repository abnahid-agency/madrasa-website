"use client"

import Image from "next/image"
import Link from "next/link"
import { useActionState, useState } from "react"
import { ImagePlus, LoaderCircle, RefreshCw, Trash2 } from "lucide-react"
import type { PostType } from "@prisma/client"
import { transliterateBnToEn } from "@/lib/teacher-utils"
import { CMS_POST_TYPE_LABELS, CMS_POST_TYPES } from "@/lib/posts/labels"
import type { ContentPost, PostImage } from "@/lib/posts/types"
import {
  createPostAction,
  updatePostAction,
  type PostActionState,
} from "@/app/admin/posts/actions"
import { RichTextEditor } from "./rich-text-editor"

const initialState: PostActionState = { error: null, fieldErrors: {} }
const inputClass = "mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2.5 text-sm text-admin-on-surface focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none"

type ManagedImage = Omit<PostImage, "id"> & { id: string }
type UploadedPostAsset = { id: string; url: string; name: string; width: number | null; height: number | null }

function localDateValue(value?: string | null) {
  if (!value) return ""
  return value.slice(0, 10)
}

function localDateTimeValue(value?: string | null) {
  if (!value) return ""
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function makeSlug(titleEn: string, titleBn: string) {
  return (titleEn.trim() || transliterateBnToEn(titleBn))
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "")
}

function uploadPostImage(file: File, onProgress: (progress: number) => void) {
  return new Promise<UploadedPostAsset>((resolve, reject) => {
    const formData = new FormData()
    formData.set("file", file)
    const request = new XMLHttpRequest()
    request.open("POST", "/api/admin/posts/media")
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onerror = () => reject(new Error("ছবি আপলোড করা যায়নি। নেটওয়ার্ক সংযোগ যাচাই করুন।"))
    request.onload = () => {
      let result: { asset?: UploadedPostAsset; error?: string } = {}
      try {
        result = JSON.parse(request.responseText) as typeof result
      } catch {
        reject(new Error("ছবি আপলোড সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।"))
        return
      }
      if (request.status < 200 || request.status >= 300 || !result.asset) {
        reject(new Error(result.error || `ছবি আপলোড করা যায়নি (HTTP ${request.status})।`))
        return
      }
      onProgress(100)
      resolve(result.asset)
    }
    request.send(formData)
  })
}

function imageId() {
  return crypto.randomUUID()
}

export function PostForm({ post, initialType }: { post?: ContentPost; initialType?: PostType }) {
  const action = post ? updatePostAction.bind(null, post.id) : createPostAction
  const [state, formAction, pending] = useActionState(action, initialState)
  const [type, setType] = useState<PostType>(post?.type ?? initialType ?? "GENERAL")
  const [titleBn, setTitleBn] = useState(post?.titleBn ?? "")
  const [titleEn, setTitleEn] = useState(post?.titleEn ?? "")
  const [slug, setSlug] = useState(post?.slug ?? "")
  const [slugManual, setSlugManual] = useState(Boolean(post))
  const [featuredImageUrl, setFeaturedImageUrl] = useState<string | null>(post?.featuredImageUrl ?? null)
  const [featuredAssetId, setFeaturedAssetId] = useState<string | null>(post?.featuredAssetId ?? null)
  const [featuredAltBn, setFeaturedAltBn] = useState(post?.featuredImageAltBn ?? "")
  const [featuredAltEn, setFeaturedAltEn] = useState(post?.featuredImageAltEn ?? "")
  const [images, setImages] = useState<ManagedImage[]>(post?.images.map((image) => ({ ...image })) ?? [])
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [mediaError, setMediaError] = useState("")

  function updateTitle(language: "bn" | "en", value: string) {
    if (language === "bn") setTitleBn(value)
    else setTitleEn(value)
    if (!slugManual) setSlug(makeSlug(language === "en" ? value : titleEn, language === "bn" ? value : titleBn))
  }

  function removeFeaturedImage() {
    setFeaturedImageUrl(null)
    setFeaturedAssetId(null)
    setFeaturedAltBn("")
    setFeaturedAltEn("")
  }

  async function handleUpload(fileList: FileList | null, target: "featured" | "gallery") {
    const files = Array.from(fileList ?? [])
    if (!files.length) return
    const accepted = files.slice(0, target === "featured" ? 1 : 50 - images.length)
    setMediaError("")
    setUploading(true)
    try {
      for (const file of accepted) {
        if (file.size > 10 * 1024 * 1024) throw new Error("প্রতিটি ছবির আকার সর্বোচ্চ ১০ MB হতে পারে।")
        setProgress(0)
        const asset = await uploadPostImage(file, setProgress)
        if (target === "featured") {
          setFeaturedImageUrl(asset.url)
          setFeaturedAssetId(asset.id)
          setFeaturedAltBn((current) => current || file.name.replace(/\.[^.]+$/, ""))
          setFeaturedAltEn((current) => current || file.name.replace(/\.[^.]+$/, ""))
        } else {
          setImages((current) => [
            ...current,
            {
              id: imageId(),
              assetId: asset.id,
              url: asset.url,
              sortOrder: current.length,
              altBn: "",
              altEn: "",
              captionBn: "",
              captionEn: "",
            },
          ])
        }
      }
    } catch (error) {
      setMediaError(error instanceof Error ? error.message : "ছবি আপলোড করা যায়নি।")
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }

  function moveImage(from: number, to: number) {
    setImages((current) => {
      if (to < 0 || to >= current.length || from === to) return current
      const reordered = current.slice()
      const [moved] = reordered.splice(from, 1)
      reordered.splice(to, 0, moved)
      return reordered.map((image, sortOrder) => ({ ...image, sortOrder }))
    })
  }

  function setImageField(index: number, field: keyof ManagedImage, value: string) {
    setImages((current) => current.map((image, itemIndex) =>
      itemIndex === index ? { ...image, [field]: value } : image
    ))
  }

  const eventType = type === "EVENT"

  return (
    <form action={formAction} className="grid gap-4 rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-4 shadow-xs sm:grid-cols-2 sm:p-6">
      <input type="hidden" name="featuredImageUrl" value={featuredImageUrl ?? ""} />
      <input type="hidden" name="featuredAssetId" value={featuredAssetId ?? ""} />
      <input type="hidden" name="images" value={JSON.stringify(images)} />
      <label className="block text-sm font-medium text-admin-on-surface">
        শিরোনাম (বাংলা)
        <input name="titleBn" required maxLength={200} value={titleBn} onChange={(event) => updateTitle("bn", event.currentTarget.value)} className={inputClass} />
        {state.fieldErrors.titleBn?.map((error) => <span key={error} className="mt-1 block text-xs text-red-700">{error}</span>)}
      </label>
      <label className="block text-sm font-medium text-admin-on-surface">
        Title (English)
        <input name="titleEn" maxLength={200} value={titleEn} onChange={(event) => updateTitle("en", event.currentTarget.value)} className={inputClass} />
        {state.fieldErrors.titleEn?.map((error) => <span key={error} className="mt-1 block text-xs text-red-700">{error}</span>)}
      </label>
      <label className="block text-sm font-medium text-admin-on-surface sm:col-span-2">
        স্লাগ
        <span className="mt-1 flex gap-2">
          <input name="slug" required maxLength={80} value={slug} onChange={(event) => { setSlug(event.currentTarget.value.toLowerCase().replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-")); setSlugManual(true) }} className={inputClass} />
          <button type="button" onClick={() => { setSlug(makeSlug(titleEn, titleBn)); setSlugManual(false) }} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-admin-outline-variant px-3 text-xs font-medium hover:bg-admin-surface-container" aria-label="স্লাগ পুনরায় তৈরি">
            <RefreshCw className="size-3.5" aria-hidden="true" /> পুনরায় তৈরি
          </button>
        </span>
        <span className="mt-1 block text-xs text-admin-on-surface-variant">URL: /posts/{slug || "your-post-slug"}</span>
        {state.fieldErrors.slug?.map((error) => <span key={error} className="mt-1 block text-xs text-red-700">{error}</span>)}
      </label>
      <label className="block text-sm font-medium text-admin-on-surface">
        কনটেন্টের ধরন
        <select name="type" value={type} onChange={(event) => setType(event.currentTarget.value as PostType)} className={inputClass}>
          {CMS_POST_TYPES.map((value) => (
            <option key={value} value={value}>{CMS_POST_TYPE_LABELS[value].bn}</option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-medium text-admin-on-surface">
        প্রকাশনার অবস্থা
        <select name="status" defaultValue={post?.status ?? "DRAFT"} className={inputClass}>
          <option value="DRAFT">খসড়া</option>
          <option value="PUBLISHED">প্রকাশিত</option>
          <option value="ARCHIVED">আর্কাইভ</option>
        </select>
      </label>
      <label className="block text-sm font-medium text-admin-on-surface">
        সংক্ষিপ্ত বিবরণ (বাংলা)
        <textarea name="shortDescBn" defaultValue={post?.shortDescBn ?? ""} maxLength={1000} rows={3} className={inputClass} />
      </label>
      <label className="block text-sm font-medium text-admin-on-surface">
        Short description (English)
        <textarea name="shortDescEn" defaultValue={post?.shortDescEn ?? ""} maxLength={1000} rows={3} className={inputClass} />
      </label>
      <div className="sm:col-span-2">
        <RichTextEditor name="bodyBn" label="পূর্ণ বিবরণ (বাংলা)" defaultValue={post?.bodyBn ?? ""} />
      </div>
      <div className="sm:col-span-2">
        <RichTextEditor name="bodyEn" label="Full content (English)" defaultValue={post?.bodyEn ?? ""} />
      </div>

      {eventType ? (
        <section className="grid gap-3 rounded-lg border border-admin-outline-variant p-3 sm:col-span-2 sm:grid-cols-2" aria-labelledby="event-fields-title">
          <h2 id="event-fields-title" className="font-semibold text-admin-on-surface sm:col-span-2">ইভেন্টের তথ্য</h2>
          <label className="block text-sm font-medium text-admin-on-surface">
            ইভেন্টের তারিখ
            <input name="eventDate" type="date" defaultValue={localDateValue(post?.eventDate)} className={inputClass} />
          </label>
          <label className="block text-sm font-medium text-admin-on-surface">
            ইভেন্টের সময়
            <input name="eventTime" type="time" defaultValue={post?.eventTime ?? ""} className={inputClass} />
          </label>
          <label className="block text-sm font-medium text-admin-on-surface">
            স্থান (বাংলা)
            <input name="locationBn" defaultValue={post?.locationBn ?? ""} maxLength={200} className={inputClass} />
          </label>
          <label className="block text-sm font-medium text-admin-on-surface">
            Location (English)
            <input name="locationEn" defaultValue={post?.locationEn ?? ""} maxLength={200} className={inputClass} />
          </label>
          <label className="block text-sm font-medium text-admin-on-surface">
            তারিখের প্রদর্শিত লেখা (বাংলা, ঐচ্ছিক)
            <input name="eventDateLabelBn" defaultValue={post?.eventDateLabelBn ?? ""} maxLength={100} className={inputClass} />
          </label>
          <label className="block text-sm font-medium text-admin-on-surface">
            Date display label (English, optional)
            <input name="eventDateLabelEn" defaultValue={post?.eventDateLabelEn ?? ""} maxLength={100} className={inputClass} />
          </label>
        </section>
      ) : (
        <>
          <input type="hidden" name="eventDate" value="" />
          <input type="hidden" name="eventTime" value="" />
          <input type="hidden" name="locationBn" value="" />
          <input type="hidden" name="locationEn" value="" />
          <input type="hidden" name="eventDateLabelBn" value="" />
          <input type="hidden" name="eventDateLabelEn" value="" />
        </>
      )}

      <section className="space-y-3 sm:col-span-2" aria-labelledby="featured-image-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="featured-image-title" className="font-semibold text-admin-on-surface">ফিচার্ড / ব্যানার ছবি</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-medium hover:bg-admin-surface-container">
              <ImagePlus className="size-4" aria-hidden="true" /> ছবি আপলোড
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" disabled={uploading} onChange={(event) => { void handleUpload(event.currentTarget.files, "featured"); event.currentTarget.value = "" }} />
            </label>
            {featuredImageUrl ? <button type="button" onClick={removeFeaturedImage} className="rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50">ছবি সরান</button> : null}
          </div>
        </div>
        {featuredImageUrl ? <Image src={featuredImageUrl} alt={featuredAltBn || titleBn} width={640} height={360} unoptimized className="max-h-64 w-full rounded-lg object-cover" /> : <p className="rounded-lg bg-admin-surface-container-low p-4 text-sm text-admin-on-surface-variant">একটি ছবি যোগ করলে সেটি পোস্টের শীর্ষ ব্যানার হিসেবে দেখা যাবে।</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium text-admin-on-surface">Alt text (বাংলা)<input value={featuredAltBn} onChange={(event) => setFeaturedAltBn(event.currentTarget.value)} name="featuredImageAltBn" maxLength={300} className={inputClass} /></label>
          <label className="block text-sm font-medium text-admin-on-surface">Alt text (English)<input value={featuredAltEn} onChange={(event) => setFeaturedAltEn(event.currentTarget.value)} name="featuredImageAltEn" maxLength={300} className={inputClass} /></label>
        </div>
        <p className="text-xs text-admin-on-surface-variant">JPEG, PNG, WebP বা AVIF, সর্বোচ্চ ১০ MB। সার্ভারে WebP-তে রূপান্তর করে ImageKit-এ রাখা হবে।</p>
      </section>

      <section className="space-y-3 sm:col-span-2" aria-labelledby="gallery-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="gallery-title" className="font-semibold text-admin-on-surface">অতিরিক্ত ছবি / গ্যালারি</h2>
            <p className="mt-1 text-xs text-admin-on-surface-variant">ফিচার্ড ছবিটি গ্যালারিতে আলাদাভাবে না যোগ করলে এখানে পুনরাবৃত্তি হবে না।</p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-medium hover:bg-admin-surface-container">
            <ImagePlus className="size-4" aria-hidden="true" /> একাধিক ছবি আপলোড
            <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" disabled={uploading || images.length >= 50} onChange={(event) => { void handleUpload(event.currentTarget.files, "gallery"); event.currentTarget.value = "" }} />
          </label>
        </div>
        {images.length ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {images.map((image, index) => (
              <div key={image.id} draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", String(index))} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); moveImage(Number(event.dataTransfer.getData("text/plain")), index) }} className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 rounded-lg border border-admin-outline-variant p-3">
                <Image src={image.url} alt={image.altBn || titleBn} width={96} height={96} unoptimized className="size-24 rounded-md object-cover" />
                <div className="min-w-0 space-y-2">
                  <input value={image.captionBn} onChange={(event) => setImageField(index, "captionBn", event.currentTarget.value)} placeholder="ক্যাপশন (বাংলা)" aria-label="ছবির বাংলা ক্যাপশন" className={inputClass} />
                  <input value={image.captionEn} onChange={(event) => setImageField(index, "captionEn", event.currentTarget.value)} placeholder="Caption (English)" aria-label="ছবির English caption" className={inputClass} />
                  <input value={image.altBn} onChange={(event) => setImageField(index, "altBn", event.currentTarget.value)} placeholder="Alt text (বাংলা)" aria-label="ছবির বাংলা alt text" className={inputClass} />
                  <input value={image.altEn} onChange={(event) => setImageField(index, "altEn", event.currentTarget.value)} placeholder="Alt text (English)" aria-label="ছবির English alt text" className={inputClass} />
                  <div className="flex justify-end gap-1">
                    <button type="button" onClick={() => moveImage(index, index - 1)} disabled={index === 0} className="rounded border border-admin-outline-variant px-2 py-1 text-xs disabled:opacity-40">উপরে</button>
                    <button type="button" onClick={() => moveImage(index, index + 1)} disabled={index === images.length - 1} className="rounded border border-admin-outline-variant px-2 py-1 text-xs disabled:opacity-40">নিচে</button>
                    <button type="button" onClick={() => setImages((current) => current.filter((_, currentIndex) => currentIndex !== index).map((photo, sortOrder) => ({ ...photo, sortOrder })))} className="rounded p-1 text-red-700 hover:bg-red-50" aria-label="গ্যালারি থেকে ছবি সরান"><Trash2 className="size-4" aria-hidden="true" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="rounded-lg bg-admin-surface-container-low p-3 text-sm text-admin-on-surface-variant">এখনো কোনো অতিরিক্ত ছবি নেই।</p>}
      </section>

      <div className="sm:col-span-2">
        <h2 className="mb-3 font-semibold text-admin-on-surface">SEO</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium text-admin-on-surface">SEO title (বাংলা)<input name="seoTitleBn" defaultValue={post?.seoTitleBn ?? ""} maxLength={200} className={inputClass} /></label>
          <label className="block text-sm font-medium text-admin-on-surface">SEO title (English)<input name="seoTitleEn" defaultValue={post?.seoTitleEn ?? ""} maxLength={200} className={inputClass} /></label>
          <label className="block text-sm font-medium text-admin-on-surface">SEO description (বাংলা)<textarea name="seoDescriptionBn" defaultValue={post?.seoDescriptionBn ?? ""} maxLength={500} rows={3} className={inputClass} /></label>
          <label className="block text-sm font-medium text-admin-on-surface">SEO description (English)<textarea name="seoDescriptionEn" defaultValue={post?.seoDescriptionEn ?? ""} maxLength={500} rows={3} className={inputClass} /></label>
        </div>
      </div>
      <label className="block text-sm font-medium text-admin-on-surface">
        প্রকাশের সময়
        <input name="publishedAt" type="datetime-local" defaultValue={localDateTimeValue(post?.publishedAt)} className={inputClass} />
        {state.fieldErrors.publishedAt?.map((error) => <span key={error} className="mt-1 block text-xs text-red-700">{error}</span>)}
      </label>
      {state.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 sm:col-span-2">{state.error}</p> : null}
      {mediaError ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 sm:col-span-2">{mediaError}</p> : null}
      {uploading ? <p role="status" className="inline-flex items-center gap-2 text-sm text-admin-on-surface-variant sm:col-span-2"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />ছবি আপলোড হচ্ছে {progress}%</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-admin-outline-variant pt-4 sm:col-span-2">
        <Link href="/admin/posts" className="text-sm font-medium text-admin-on-surface-variant hover:underline">বাতিল</Link>
        <div className="flex items-center gap-2">
          {post ? <Link href={`/posts/${post.slug}?preview=1`} target="_blank" rel="noreferrer" className="rounded-lg border border-admin-outline-variant px-4 py-2 text-sm font-medium hover:bg-admin-surface-container">প্রিভিউ</Link> : null}
          <button type="submit" disabled={pending || uploading} className="inline-flex items-center gap-2 rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-admin-on-primary disabled:cursor-not-allowed disabled:opacity-60">
            {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
            {post ? "পোস্ট আপডেট করুন" : "পোস্ট সংরক্ষণ করুন"}
          </button>
        </div>
      </div>
    </form>
  )
}
