"use client"

import { FormEvent, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  File as FileIcon,
  HardDrive,
  Loader2,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Unplug,
  Upload,
  X,
} from "lucide-react"
import {
  DRIVE_CATEGORIES,
  DRIVE_CATEGORY_LIST,
  fileKind,
  formatFileSize,
  type DriveAuditAction,
  type DriveCategoryId,
  type DriveDashboardData,
  type DriveVisibility,
  type PublicDriveFile,
} from "@/lib/drive/categories"
import { IMAGEKIT_CATEGORY_CONFIG, isImageKitImageCategory, type ImageKitAsset } from "@/lib/imagekit/categories"
import { uploadImageKitAsset } from "@/lib/imagekit/upload-client"
import { formatBnDate, toBnDigits } from "@/lib/bn-format"
import { MediaTable } from "@/components/media/media-table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

/**
 * Shared media library UI for the admin dashboard and the teacher portal.
 *
 * It is a pure client component: provider credentials stay server-side.
 * Mutations go through authenticated Drive or ImageKit routes.
 */

type MediaLibraryActor = {
  id: string
  name: string
  roleLabel: string
  allowedCategories: DriveCategoryId[]
  canManageConnection: boolean
  canPublish: boolean
  isSuperAdmin: boolean
}

type Notice = { kind: "success" | "error"; message: string } | null

type Props = {
  mode: "admin" | "teacher"
  initialCategory?: DriveCategoryId
  initial: DriveDashboardData & {
    imageKit?: { configured: boolean; missing: string[]; files: ImageKitAsset[] }
  }
  flash: Notice
  actor: MediaLibraryActor
}

type MediaDialog =
  | { kind: "edit-title"; file: PublicDriveFile }
  | { kind: "publish"; file: PublicDriveFile }
  | { kind: "delete"; file: PublicDriveFile }
  | { kind: "imagekit-delete"; asset: ImageKitAsset }
  | { kind: "disconnect" }

const AUDIT_LABELS: Record<DriveAuditAction, string> = {
  connect: "ড্রাইভ সংযুক্ত",
  disconnect: "ড্রাইভ বিচ্ছিন্ন",
  upload: "ফাইল আপলোড",
  replace: "ফাইল প্রতিস্থাপন",
  delete: "ফাইল মুছে ফেলা",
  publish: "প্রকাশ করা",
  unpublish: "প্রকাশ বাতিল",
  "metadata-refresh": "মেটাডেটা হালনাগাদ",
}

const IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp,.gif"
const DOCUMENT_ACCEPT = `${IMAGE_ACCEPT},.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv`

function acceptFor(category: DriveCategoryId): string {
  return DRIVE_CATEGORIES[category].kind === "image" ? IMAGE_ACCEPT : DOCUMENT_ACCEPT
}

async function apiRequest(url: string, init: RequestInit): Promise<{ ok: true } & Record<string, unknown>> {
  const response = await fetch(url, init)
  const body = (await response.json().catch(() => null)) as
    | { ok?: boolean; error?: string }
    | null
  if (!response.ok || body?.ok === false) {
    throw new Error(body?.error || `Request failed (HTTP ${response.status}).`)
  }
  return (body ?? { ok: true }) as { ok: true } & Record<string, unknown>
}

export function MediaLibrary({ mode, initialCategory, initial, flash, actor }: Props) {
  const router = useRouter()
  const [notice, setNotice] = useState<Notice>(flash)
  const [busy, setBusy] = useState<string | null>(null)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [provider, setProvider] = useState<"drive" | "imagekit" | "blob">("drive")
  const [uploadCategory, setUploadCategory] = useState<DriveCategoryId | "">(
    initialCategory && actor.allowedCategories.includes(initialCategory)
      ? initialCategory
      : actor.allowedCategories[0] ?? ""
  )
  const [visibility, setVisibility] = useState<DriveVisibility>("institutional")
  const [title, setTitle] = useState("")
  const [preview, setPreview] = useState<PublicDriveFile | null>(null)
  const [replaceTarget, setReplaceTarget] = useState<PublicDriveFile | null>(null)
  const [dialog, setDialog] = useState<MediaDialog | null>(null)
  const [dialogTitle, setDialogTitle] = useState("")
  const uploadRef = useRef<HTMLInputElement>(null)
  const replaceRef = useRef<HTMLInputElement>(null)

  const { connection, storage, files, audit } = initial
  const connected = connection.connected
  const canOperate = connection.configured && connected
  const maxMb = connection.maxUploadMb
  const imageKitConfigured = initial.imageKit?.configured ?? false
  const imageKitCategory =
    provider === "imagekit" && uploadCategory && isImageKitImageCategory(uploadCategory)
      ? uploadCategory
      : null
  const useImageKitForUpload = imageKitCategory !== null
  const useBlobForUpload = provider === "blob"
  const canUpload = provider === "imagekit"
    ? imageKitCategory !== null && imageKitConfigured && actor.canPublish
    : useBlobForUpload
      ? mode === "admin" && actor.canPublish
      : canOperate

  const categories = useMemo(
    () => DRIVE_CATEGORY_LIST.filter((category) => actor.allowedCategories.includes(category.id)),
    [actor.allowedCategories]
  )

  function refresh() {
    router.refresh()
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const file = uploadRef.current?.files?.[0]
    if (!file) {
      setNotice({ kind: "error", message: "আপলোড করার জন্য একটি ফাইল নির্বাচন করুন।" })
      return
    }
    if (!uploadCategory) {
      setNotice({ kind: "error", message: "ফাইল ক্যাটাগরি নির্বাচন করুন।" })
      return
    }
    setBusy("upload")
    setUploadProgress(0)
    setNotice(null)
    try {
    if (provider === "imagekit" && !imageKitCategory) throw new Error("ImageKit supports configured public image categories only.")
    if (imageKitCategory) {
      const categoryConfig = IMAGEKIT_CATEGORY_CONFIG[imageKitCategory]
        if (file.size > categoryConfig.maxBytes) {
          throw new Error(`ফাইলটি ${Math.round(categoryConfig.maxBytes / (1024 * 1024))} MB সীমার চেয়ে বড়।`)
        }
      await uploadImageKitAsset(file, imageKitCategory, setUploadProgress)
      } else if (useBlobForUpload) {
        const category = uploadCategory === "teachers.profiles" || uploadCategory === "gallery" || uploadCategory === "events.posters" || uploadCategory === "administration.profiles"
          ? uploadCategory
          : null
        if (!category) throw new Error("Vercel Blob supports public image categories only.")
        const form = new FormData()
        form.set("file", file)
        form.set("category", category)
        form.set("altText", title)
        await apiRequest("/api/admin/media/blob", { method: "POST", body: form })
      } else {
        if (file.size > maxMb * 1024 * 1024) {
          throw new Error(`ফাইলটি ${maxMb} MB সীমার চেয়ে বড়।`)
        }
        const form = new FormData()
        form.set("file", file)
        form.set("category", uploadCategory)
        form.set("title", title)
        form.set("visibility", visibility)
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest()
          xhr.open("POST", "/api/drive/files")
          xhr.upload.onprogress = (progressEvent) => {
            if (progressEvent.lengthComputable) {
              setUploadProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100))
            }
          }
          xhr.onload = () => {
            const body = JSON.parse(xhr.responseText || "{}") as { ok?: boolean; error?: string }
            if (xhr.status >= 200 && xhr.status < 300 && body.ok !== false) resolve()
            else reject(new Error(body.error || `Request failed (HTTP ${xhr.status}).`))
          }
          xhr.onerror = () => reject(new Error("Network error during upload."))
          xhr.send(form)
        })
      }
      setNotice({
        kind: "success",
        message: `“${file.name}” ${useImageKitForUpload ? "ImageKit-এ" : useBlobForUpload ? "Vercel Blob-এ" : "Google Drive-এ"} আপলোড হয়েছে।`,
      })
      setTitle("")
      if (uploadRef.current) uploadRef.current.value = ""
      refresh()
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "আপলোড ব্যর্থ হয়েছে।" })
    } finally {
      setUploadProgress(null)
      setBusy(null)
    }
  }

  async function handleEditTitle(file: PublicDriveFile) {
    setDialogTitle(file.title)
    setDialog({ kind: "edit-title", file })
  }

  async function submitTitleEdit() {
    if (dialog?.kind !== "edit-title") return
    const file = dialog.file
    const nextTitle = dialogTitle.trim()
    if (!nextTitle || nextTitle === file.title) {
      setDialog(null)
      return
    }
    setBusy(`title:${file.id}`)
    setNotice(null)
    try {
      await apiRequest(`/api/drive/files/${file.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: nextTitle.trim() }),
      })
      setNotice({ kind: "success", message: "ফাইলের শিরোনাম পরিবর্তন হয়েছে।" })
      setDialog(null)
      refresh()
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "শিরোনাম পরিবর্তন ব্যর্থ হয়েছে।" })
    } finally {
      setBusy(null)
    }
  }

  async function handlePublish(file: PublicDriveFile) {
    const publish = file.publicationStatus !== "published"
    if (publish) {
      setDialog({ kind: "publish", file })
      return
    }
    await submitPublication(file, false)
  }

  async function submitPublication(file: PublicDriveFile, publish: boolean) {
    setBusy(`publish:${file.id}`)
    setNotice(null)
    try {
      await apiRequest(`/api/drive/files/${file.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publish }),
      })
      setNotice({
        kind: "success",
        message: publish ? "ফাইলটি প্রকাশিত হয়েছে।" : "ফাইলটি অপ্রকাশিত ও ব্যক্তিগত করা হয়েছে।",
      })
      setDialog(null)
      refresh()
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "অনুমতি পরিবর্তন ব্যর্থ হয়েছে।" })
    } finally {
      setBusy(null)
    }
  }

  async function handleDelete(file: PublicDriveFile) {
    setDialog({ kind: "delete", file })
  }

  async function submitDelete(file: PublicDriveFile) {
    setBusy(`delete:${file.id}`)
    setNotice(null)
    try {
      await apiRequest(`/api/drive/files/${file.id}`, { method: "DELETE" })
      setNotice({ kind: "success", message: "ফাইলটি Google Drive থেকে মুছে ফেলা হয়েছে।" })
      setDialog(null)
      refresh()
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "মুছে ফেলা ব্যর্থ হয়েছে।" })
    } finally {
      setBusy(null)
    }
  }

  function handleImageKitDelete(asset: ImageKitAsset) {
    setDialog({ kind: "imagekit-delete", asset })
  }

  async function submitImageKitDelete(asset: ImageKitAsset) {
    setBusy(`imagekit-delete:${asset.id}`)
    setNotice(null)
    try {
      await apiRequest(`/api/imagekit/assets/${encodeURIComponent(asset.id)}`, { method: "DELETE" })
      setNotice({ kind: "success", message: "ImageKit থেকে ছবিটি মুছে ফেলা হয়েছে।" })
      setDialog(null)
      refresh()
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "ImageKit ছবি মুছে ফেলা যায়নি।" })
    } finally {
      setBusy(null)
    }
  }

  async function handleReplace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!replaceTarget) return
    const file = replaceRef.current?.files?.[0]
    if (!file) {
      setNotice({ kind: "error", message: "নতুন ফাইল নির্বাচন করুন।" })
      return
    }
    setBusy(`replace:${replaceTarget.id}`)
    setNotice(null)
    try {
      const form = new FormData()
      form.set("file", file)
      await apiRequest(`/api/drive/files/${replaceTarget.id}/replace`, {
        method: "POST",
        body: form,
      })
      setNotice({ kind: "success", message: "ফাইলটি প্রতিস্থাপন করা হয়েছে।" })
      setReplaceTarget(null)
      refresh()
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "প্রতিস্থাপন ব্যর্থ হয়েছে।" })
    } finally {
      setBusy(null)
    }
  }

  async function handleDisconnect() {
    setDialog({ kind: "disconnect" })
  }

  async function submitDisconnect() {
    setBusy("disconnect")
    setNotice(null)
    try {
      await apiRequest("/api/drive/disconnect", { method: "POST" })
      setNotice({ kind: "success", message: "Google Drive সংযোগ বিচ্ছিন্ন হয়েছে।" })
      setDialog(null)
      refresh()
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "সংযোগ বিচ্ছিন্ন করা যায়নি।" })
    } finally {
      setBusy(null)
    }
  }

  async function copyLink(file: PublicDriveFile) {
    if (file.category === "downloads") {
      setNotice({
        kind: "error",
        message: "ডাউনলোড ফাইলের লিংক ডাউনলোড ম্যানেজমেন্টে প্রকাশিত নথি থেকে ব্যবহার করুন।",
      })
      return
    }
    if (file.visibility !== "public" || file.publicationStatus !== "published" || !file.sharingUrl) {
      setNotice({
        kind: "error",
        message: "ফাইলটি এখনও প্রকাশিত নয়। প্রকাশ করার পর পাবলিক শেয়ারিং লিংক কপি করা যাবে।",
      })
      return
    }
    try {
      await navigator.clipboard.writeText(file.sharingUrl)
    } catch {
      const input = document.createElement("textarea")
      input.value = file.sharingUrl
      document.body.appendChild(input)
      input.select()
      document.execCommand("copy")
      input.remove()
    }
    setNotice({ kind: "success", message: "শেয়ারিং লিংক কপি হয়েছে।" })
  }

  async function copyImageKitLink(asset: ImageKitAsset) {
    try {
      await navigator.clipboard.writeText(asset.url)
    } catch {
      const input = document.createElement("textarea")
      input.value = asset.url
      document.body.appendChild(input)
      input.select()
      document.execCommand("copy")
      input.remove()
    }
    setNotice({ kind: "success", message: "ImageKit পাবলিক URL কপি হয়েছে।" })
  }

  const storagePercent =
    storage?.limit && storage.usage
      ? Math.min(100, Math.round((storage.usage / storage.limit) * 100))
      : null

  return (
    <div className="flex flex-col gap-4">
      {notice ? (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-body-sm ${
            notice.kind === "error"
              ? "border-admin-error/40 bg-admin-error-container text-admin-on-error-container"
              : "border-admin-secondary/30 bg-admin-secondary-container text-admin-on-secondary-container"
          }`}
        >
          {notice.kind === "error" ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          )}
          <p className="flex-1">{notice.message}</p>
          <button type="button" aria-label="বন্ধ করুন" onClick={() => setNotice(null)}>
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ) : null}

      {/* Connection / status */}
      <section className="rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-space-md shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                connected
                  ? "bg-admin-secondary-container text-admin-on-secondary-container"
                  : "bg-admin-surface-container text-admin-outline"
              }`}
            >
              {connected ? <Cloud className="h-5 w-5" aria-hidden /> : <CloudOff className="h-5 w-5" aria-hidden />}
            </div>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-body-md font-semibold text-admin-on-surface">
                Google Drive
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-label-sm font-semibold ${
                    connected
                      ? "bg-admin-secondary-container text-admin-on-secondary-container"
                      : connection.needsReconnect
                        ? "bg-admin-error-container text-admin-on-error-container"
                        : "bg-admin-surface-container text-admin-outline"
                  }`}
                >
                  {connected ? "সংযুক্ত" : connection.needsReconnect ? "পুনঃসংযোগ প্রয়োজন" : "সংযুক্ত নয়"}
                </span>
              </p>
              <p className="mt-1 text-label-md text-admin-on-surface-variant">
                {connection.accountEmail
                  ? `${connection.accountEmail}${connection.accountName ? ` · ${connection.accountName}` : ""}`
                  : "কোনো Google অ্যাকাউন্ট সংযুক্ত নেই।"}
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-label-md text-admin-outline">
                <span className="inline-flex items-center gap-1">
                  <HardDrive className="h-3.5 w-3.5" aria-hidden />
                  রুট ফোল্ডার: {connection.rootFolderName}
                </span>
                <span>সর্বোচ্চ আপলোড: {toBnDigits(maxMb)} MB</span>
                {connection.connectedAt ? (
                  <span>সংযুক্ত: {formatBnDate(connection.connectedAt)}</span>
                ) : null}
              </p>
              {connection.lastError ? (
                <p className="mt-1 text-label-md text-admin-error">{connection.lastError}</p>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {mode === "admin" && actor.canManageConnection ? (
              connected ? (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-admin-outline-variant bg-admin-surface-container-lowest px-3 py-2 text-xs font-semibold text-admin-on-surface-variant transition-colors hover:bg-admin-error-container hover:text-admin-on-error-container disabled:opacity-50"
                >
                  {busy === "disconnect" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Unplug className="h-4 w-4" aria-hidden />
                  )}
                  সংযোগ বিচ্ছিন্ন
                </button>
              ) : (
                <a
                  href="/api/drive/oauth/start"
                  aria-disabled={!connection.configured}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold shadow-sm transition-colors ${
                    connection.configured
                      ? "bg-admin-primary text-admin-on-primary hover:bg-admin-primary-container"
                      : "pointer-events-none bg-admin-surface-container text-admin-outline"
                  }`}
                >
                  <Cloud className="h-4 w-4" aria-hidden />
                  Google Drive সংযুক্ত করুন
                </a>
              )
            ) : null}
          </div>
        </div>

        {!connection.configured ? (
          <div className="mt-3 rounded-lg bg-admin-tertiary-fixed px-3 py-2 text-label-md text-admin-on-tertiary-fixed">
            <p className="font-semibold">OAuth কনফিগারেশন প্রয়োজন</p>
            <p className="mt-0.5">
              সার্ভার পরিবেশে যোগ করুন: {connection.missingConfig.join(", ")}। বিস্তারিত{" "}
              <code>docs/google-drive-integration.md</code>-এ আছে।
            </p>
          </div>
        ) : null}

        {connection.needsReconnect && connection.configured && mode === "admin" && actor.canManageConnection ? (
          <p className="mt-3 rounded-lg bg-admin-error-container px-3 py-2 text-label-md text-admin-on-error-container">
            Google authorization আর কার্যকর নেই। পুনরায় “Google Drive সংযুক্ত করুন” চাপুন।
          </p>
        ) : null}

        {mode === "teacher" && !connected ? (
          <p className="mt-3 rounded-lg bg-admin-surface-container-low px-3 py-2 text-label-md text-admin-on-surface-variant">
            প্রশাসন এখনও Google Drive সংযুক্ত করেনি। সংযোগ হলে এখান থেকে অনুমোদিত ফাইল আপলোড করতে পারবেন।
          </p>
        ) : null}
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Upload */}
        <section className="rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-space-md shadow-xs xl:col-span-2">
          <h2 className="font-display text-headline-sm text-admin-primary">
            {mode === "admin" ? "ফাইল আপলোড" : "আমার ফাইল আপলোড"}
          </h2>
          <p className="mt-0.5 text-label-md text-admin-on-surface-variant">
            প্রকাশ্য ছবি ImageKit-এ যাবে; নথি ও ব্যক্তিগত ফাইল Google Drive-এ থাকবে।
          </p>

          {categories.length === 0 ? (
            <p className="mt-3 rounded-lg bg-admin-surface-container-low px-3 py-2 text-label-md text-admin-outline">
              আপনার ভূমিকার জন্য কোনো ফাইল ক্যাটাগরি অনুমোদিত নয়। প্রশাসনের সাথে যোগাযোগ করুন।
            </p>
          ) : (
            <form onSubmit={handleUpload} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-semibold text-admin-on-surface-variant">
                স্টোরেজ প্রদানকারী
                <select value={provider} onChange={(event) => { const next = event.target.value as "drive" | "imagekit" | "blob"; setProvider(next); if (next !== "drive") setVisibility("public") }} disabled={busy !== null || mode !== "admin"} className="w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-xs font-medium text-admin-on-surface">
                  <option value="drive">Google Drive (Default)</option>
                  <option value="imagekit">ImageKit</option>
                  <option value="blob">Vercel Blob (Public images)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-admin-on-surface-variant">
                ক্যাটাগরি
                <select
                  value={uploadCategory}
                  onChange={(event) => {
                    const category = event.target.value as DriveCategoryId
                    setUploadCategory(category)
                    if (category === "downloads") setVisibility("institutional")
                  }}
                  disabled={busy !== null}
                  className="w-full cursor-pointer rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-xs font-medium text-admin-on-surface focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none disabled:opacity-60"
                >
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label.bn}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-admin-on-surface-variant">
                দৃশ্যমানতা
                <select
                  value={visibility}
                  onChange={(event) => setVisibility(event.target.value as DriveVisibility)}
                  disabled={busy !== null}
                  className="w-full cursor-pointer rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-xs font-medium text-admin-on-surface focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none disabled:opacity-60"
                >
                  {actor.canPublish && uploadCategory !== "downloads" ? (
                    <option value="public">পাবলিক (ওয়েবসাইটে উন্মুক্ত)</option>
                  ) : null}
                  <option value="institutional">প্রাতিষ্ঠানিক (লগইন প্রয়োজন)</option>
                  <option value="private">ব্যক্তিগত (নিজের জন্য)</option>
                </select>
                {uploadCategory === "downloads" ? (
                  <span className="text-[11px] font-normal text-admin-outline">
                    ডাউনলোড নথির প্রকাশনা ডাউনলোড ব্যবস্থাপনা থেকে নিয়ন্ত্রণ করুন।
                  </span>
                ) : null}
              </label>

              {!useImageKitForUpload ? (
                <label className="flex flex-col gap-1 text-xs font-semibold text-admin-on-surface-variant sm:col-span-2">
                  শিরোনাম (ঐচ্ছিক)
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    maxLength={200}
                    placeholder="যেমন: দাখিল সিলেবাস ২০২৬"
                    disabled={busy !== null}
                    className="w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm text-admin-on-surface focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none disabled:opacity-60"
                  />
                </label>
              ) : null}

              <label className="flex flex-col gap-1 text-xs font-semibold text-admin-on-surface-variant sm:col-span-2">
                ফাইল
                <input
                  ref={uploadRef}
                  type="file"
                  accept={uploadCategory ? acceptFor(uploadCategory) : DOCUMENT_ACCEPT}
                  required
                  disabled={!canUpload || busy !== null}
                  className="w-full cursor-pointer rounded-lg border border-dashed border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-xs text-admin-on-surface-variant file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-admin-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-admin-on-primary disabled:opacity-60"
                />
              </label>

              <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                <button
                  type="submit"
                  disabled={!canUpload || busy !== null || !uploadCategory}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-admin-primary px-4 py-2 text-xs font-semibold text-admin-on-primary shadow-sm transition-colors hover:bg-admin-primary-container disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === "upload" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Upload className="h-4 w-4" aria-hidden />
                  )}
                  আপলোড করুন
                </button>
                  {uploadProgress !== null ? (
                    <span className="inline-flex min-w-28 items-center gap-2 text-label-md text-admin-on-surface-variant">
                      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-admin-surface-container-highest">
                        <span
                          className="block h-full rounded-full bg-admin-primary transition-[width]"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </span>
                      {uploadProgress}%
                    </span>
                  ) : null}
                <span className="text-label-md text-admin-outline">
                  {useImageKitForUpload
                    ? imageKitConfigured
                      ? "ImageKit-এ পাবলিক ছবি আপলোড হবে।"
                      : `ImageKit কনফিগার করতে হবে: ${(initial.imageKit?.missing ?? []).join(", ")}।`
                    : connection.configured
                      ? connected
                        ? "Google Drive-এ ফাইলের ধরন, আকার ও অনুমতি যাচাই হবে।"
                        : "এই ফাইলের জন্য Google Drive সংযুক্ত করুন।"
                      : "Google Drive কনফিগার না হলে এই ফাইল আপলোড বন্ধ থাকবে।"}
                </span>
              </div>
            </form>
          )}
        </section>

        {/* Storage + audit */}
        <div className="flex flex-col gap-4">
          <section className="rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-space-md shadow-xs">
            <h2 className="flex items-center gap-2 font-display text-headline-sm text-admin-primary">
              <HardDrive className="h-4.5 w-4.5" aria-hidden />
              স্টোরেজ
            </h2>
            {storage && storage.limit ? (
              <div className="mt-3">
                <div className="flex items-baseline justify-between text-label-md">
                  <span className="font-semibold text-admin-on-surface">
                    {formatFileSize(storage.usage)} / {formatFileSize(storage.limit)}
                  </span>
                  <span className="text-admin-outline">{toBnDigits(storagePercent ?? 0)}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-admin-surface-container">
                  <div
                    className="h-full rounded-full bg-admin-secondary"
                    style={{ width: `${storagePercent ?? 0}%` }}
                  />
                </div>
                {storage.usageInDrive !== null ? (
                  <p className="mt-1.5 text-label-md text-admin-outline">
                    Drive-এ ব্যবহৃত: {formatFileSize(storage.usageInDrive)}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-label-md text-admin-outline">
                {connection.connected
                  ? "এই OAuth স্কোপে স্টোরেজ তথ্য পাওয়া যায়নি।"
                  : "সংযোগ করার পর স্টোরেজ তথ্য দেখানো হবে।"}
              </p>
            )}
          </section>

          <section className="rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-space-md shadow-xs">
            <h2 className="flex items-center gap-2 font-display text-headline-sm text-admin-primary">
              <ShieldCheck className="h-4.5 w-4.5" aria-hidden />
              সাম্প্রতিক কার্যক্রম
            </h2>
            {audit.length === 0 ? (
              <p className="mt-2 text-label-md text-admin-outline">এখনও কোনো কার্যক্রম নেই।</p>
            ) : (
              <ul className="mt-2 flex flex-col divide-y divide-admin-outline-variant/40">
                {audit.slice(0, 7).map((entry) => (
                  <li key={entry.id} className="flex flex-col gap-0.5 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-label-md font-semibold text-admin-on-surface">
                        {AUDIT_LABELS[entry.action]}
                        {entry.fileName ? ` — ${entry.fileName}` : ""}
                      </p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-label-sm ${
                          entry.outcome === "success"
                            ? "bg-admin-secondary-container text-admin-on-secondary-container"
                            : "bg-admin-error-container text-admin-on-error-container"
                        }`}
                      >
                        {entry.outcome === "success" ? "সফল" : "ব্যর্থ"}
                      </span>
                    </div>
                    <p className="text-label-sm text-admin-outline">
                      {entry.actorName} · {formatBnDate(entry.at)}
                      {entry.detail ? ` · ${entry.detail}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <MediaTable
        mode={mode}
        files={files}
        imageKitFiles={initial.imageKit?.files ?? []}
        categories={categories}
        actorId={actor.id}
        isSuperAdmin={actor.isSuperAdmin}
        canPublish={actor.canPublish}
        busy={busy}
        onPreview={(file) => setPreview(file)}
        onCopyDriveLink={(file) => void copyLink(file)}
        onCopyImageKitLink={(asset) => void copyImageKitLink(asset)}
        onPublish={(file) => void handlePublish(file)}
        onEditTitle={(file) => void handleEditTitle(file)}
        onReplace={(file) => setReplaceTarget(file)}
        onDeleteDrive={(file) => void handleDelete(file)}
        onDeleteImageKit={handleImageKitDelete}
      />

      <AlertDialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia>
              {dialog?.kind === "delete" || dialog?.kind === "imagekit-delete" || dialog?.kind === "disconnect" ? (
                <AlertTriangle className="text-admin-error" aria-hidden />
              ) : dialog?.kind === "publish" ? (
                <ShieldCheck className="text-admin-primary" aria-hidden />
              ) : (
                <Pencil className="text-admin-primary" aria-hidden />
              )}
            </AlertDialogMedia>
            <AlertDialogTitle>
              {dialog?.kind === "edit-title"
                ? "ফাইলের শিরোনাম"
                : dialog?.kind === "publish"
                  ? "ফাইল প্রকাশ করবেন?"
                  : dialog?.kind === "delete"
                    ? "ফাইল মুছে ফেলবেন?"
                    : dialog?.kind === "imagekit-delete"
                      ? "ImageKit ছবি মুছে ফেলবেন?"
                    : "Google Drive সংযোগ বিচ্ছিন্ন করবেন?"}
            </AlertDialogTitle>
            {dialog?.kind === "edit-title" ? (
              <AlertDialogDescription>
                মিডিয়া লাইব্রেরিতে দেখানোর জন্য শিরোনাম পরিবর্তন করুন।
              </AlertDialogDescription>
            ) : (
              <AlertDialogDescription>
                {dialog?.kind === "publish"
                  ? "পাবলিশ করলে ফাইলটি পাবলিক ওয়েবসাইটে সেবা করা হবে। Google Drive-এর ব্যক্তিগত শেয়ারিং অনুমতি পরিবর্তন হবে না।"
                  : dialog?.kind === "delete"
                    ? `“${dialog.file.title}” স্থায়ীভাবে Google Drive ও মেটাডেটা থেকে মুছে যাবে।`
                    : dialog?.kind === "imagekit-delete"
                      ? `“${dialog.asset.name}” ImageKit এবং মিডিয়া মেটাডেটা থেকে মুছে যাবে। এই URL ব্যবহার করা প্রোফাইল বা কনটেন্টে ছবিটি আর দেখা যাবে না।`
                      : "সংযোগ বিচ্ছিন্ন করলে আপলোড ও প্রিভিউ বন্ধ হবে। সংরক্ষিত মেটাডেটা থাকবে।"}
              </AlertDialogDescription>
            )}
          </AlertDialogHeader>

          {dialog?.kind === "edit-title" ? (
            <input
              value={dialogTitle}
              onChange={(event) => setDialogTitle(event.target.value)}
              maxLength={200}
              autoFocus
              className="w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm text-admin-on-surface focus:border-admin-primary focus:ring-1 focus:ring-admin-primary focus:outline-none"
            />
          ) : null}

          <AlertDialogFooter>
            <AlertDialogCancel variant="outline">বাতিল</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (dialog?.kind === "edit-title") void submitTitleEdit()
                else if (dialog?.kind === "publish") void submitPublication(dialog.file, true)
                else if (dialog?.kind === "delete") void submitDelete(dialog.file)
                else if (dialog?.kind === "imagekit-delete") void submitImageKitDelete(dialog.asset)
                else if (dialog?.kind === "disconnect") void submitDisconnect()
              }}
              disabled={busy !== null}
              className={
                dialog?.kind === "delete" || dialog?.kind === "imagekit-delete" || dialog?.kind === "disconnect"
                  ? "bg-admin-error text-white hover:bg-admin-error/90"
                  : ""
              }
            >
              {dialog?.kind === "edit-title"
                ? "সংরক্ষণ করুন"
                : dialog?.kind === "publish"
                  ? "প্রকাশ করুন"
                  : dialog?.kind === "delete"
                    ? "মুছে ফেলুন"
                    : dialog?.kind === "imagekit-delete"
                      ? "ImageKit থেকে মুছুন"
                    : "বিচ্ছিন্ন করুন"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {preview ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${preview.title} প্রিভিউ`}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setPreview(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-admin-surface-container-lowest shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-admin-outline-variant px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-body-sm font-semibold text-admin-on-surface">{preview.title}</p>
                <p className="truncate text-label-sm text-admin-outline">{preview.name}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <a
                  href={`/api/drive/files/${preview.id}/content?download=1`}
                  className="inline-flex items-center gap-1 rounded-lg border border-admin-outline-variant px-2.5 py-1.5 text-label-md font-semibold text-admin-on-surface-variant hover:bg-admin-surface-container-low"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden />
                  ডাউনলোড
                </a>
                <button
                  type="button"
                  aria-label="প্রিভিউ বন্ধ করুন"
                  onClick={() => setPreview(null)}
                  className="rounded-lg p-1.5 text-admin-outline hover:bg-admin-surface-container-low hover:text-admin-on-surface"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
            <div className="min-h-[320px] flex-1 overflow-auto bg-admin-surface-container-low">
              {fileKind(preview.mimeType) === "pdf" ? (
                <iframe
                  key={preview.id}
                  src={`/api/drive/files/${preview.id}/content#toolbar=1`}
                  title={preview.title}
                  className="h-[75vh] w-full"
                />
              ) : fileKind(preview.mimeType) === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/drive/files/${preview.id}/content`}
                  alt={preview.title}
                  className="mx-auto max-h-[75vh] w-auto object-contain p-4"
                />
              ) : (
                <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-2 p-6 text-center">
                  <FileIcon className="h-9 w-9 text-admin-outline" aria-hidden />
                  <p className="text-body-sm font-semibold text-admin-on-surface">
                    এই ফাইল ধরনটি ব্রাউজারে সরাসরি প্রিভিউ করা যায় না।
                  </p>
                  <p className="text-label-md text-admin-outline">
                    ডাউনলোড করে উপযুক্ত অ্যাপে খুলুন। Google Docs/Office ফাইল Google Drive লিংক থেকেও দেখা যাবে।
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {replaceTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ফাইল প্রতিস্থাপন"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setReplaceTarget(null)}
        >
          <form
            onSubmit={handleReplace}
            className="w-full max-w-md rounded-xl bg-admin-surface-container-lowest p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="font-display text-headline-sm text-admin-primary">ফাইল প্রতিস্থাপন</h2>
            <p className="mt-1 text-label-md text-admin-on-surface-variant">
              “{replaceTarget.title}”—এর নতুন সংস্করণ আপলোড করুন। Google Drive ফাইল আইডি ও শেয়ারিং লিংক অপরিবর্তিত থাকবে।
            </p>
            <input
              ref={replaceRef}
              type="file"
              required
              accept={acceptFor(replaceTarget.category)}
              className="mt-3 w-full cursor-pointer rounded-lg border border-dashed border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-xs file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-admin-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-admin-on-primary"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReplaceTarget(null)}
                className="rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-semibold text-admin-on-surface-variant hover:bg-admin-surface-container-low"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={busy !== null}
                className="inline-flex items-center gap-1.5 rounded-lg bg-admin-primary px-3 py-2 text-xs font-semibold text-admin-on-primary hover:bg-admin-primary-container disabled:opacity-50"
              >
                {busy?.startsWith("replace:") ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden />
                )}
                প্রতিস্থাপন করুন
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  )
}
