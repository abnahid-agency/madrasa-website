"use client"

import { useMemo, useState } from "react"
import {
  Eye,
  FileText,
  Library,
  LoaderCircle,
  Trash2,
  Upload,
  X,
} from "lucide-react"
import {
  DRIVE_ALLOWED_MIME,
  DRIVE_CATEGORIES,
  DRIVE_EXTENSION_MIME,
  fileKind,
  formatFileSize,
  type DriveCategoryId,
  type PublicDriveFile,
} from "@/lib/drive/categories"

export type DriveFileSelection = Pick<
  PublicDriveFile,
  "id" | "name" | "title" | "mimeType" | "size"
>

type Props = {
  category: DriveCategoryId
  value: DriveFileSelection | null
  onChange: (file: DriveFileSelection | null) => void
  onUploadingChange?: (uploading: boolean) => void
  allowedMimeTypes?: readonly string[]
}

type MediaResponse = {
  files?: PublicDriveFile[]
  maxUploadMb?: number
  error?: string
}

const PAGE_SIZE = 10

function contentUrl(file: DriveFileSelection): string {
  return `/api/drive/files/${encodeURIComponent(file.id)}/content`
}

function selectionOf(file: PublicDriveFile): DriveFileSelection {
  return {
    id: file.id,
    name: file.name,
    title: file.title,
    mimeType: file.mimeType,
    size: file.size,
  }
}

export function DriveFileAttachmentPicker({
  category,
  value,
  onChange,
  onUploadingChange,
  allowedMimeTypes: allowedMimeTypesOverride,
}: Props) {
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [pickerLoading, setPickerLoading] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerFiles, setPickerFiles] = useState<PublicDriveFile[]>([])
  const [pickerQuery, setPickerQuery] = useState("")
  const [pickerType, setPickerType] = useState<"all" | "pdf" | "image" | "document">("all")
  const [page, setPage] = useState(1)
  const [maxUploadMb, setMaxUploadMb] = useState(20)
  const [previewFile, setPreviewFile] = useState<DriveFileSelection | null>(null)

  const allowedMimeTypes =
    allowedMimeTypesOverride ?? DRIVE_ALLOWED_MIME[DRIVE_CATEGORIES[category].kind]
  const acceptedExtensions = Object.entries(DRIVE_EXTENSION_MIME)
    .filter(([, mimeType]) => allowedMimeTypes.includes(mimeType))
    .map(([extension]) => `.${extension}`)
    .join(",")
  const accept = `${acceptedExtensions},${allowedMimeTypes.join(",")}`
  const hasDocumentTypes = allowedMimeTypes.some(
    (mimeType) => mimeType !== "application/pdf" && !mimeType.startsWith("image/")
  )

  async function openMediaPicker() {
    setPickerLoading(true)
    setError(null)
    try {
      const response = await fetch(
        `/api/drive/files?category=${encodeURIComponent(category)}`,
        { cache: "no-store" }
      )
      const result = (await response.json()) as MediaResponse
      if (!response.ok) throw new Error(result.error || "মিডিয়া লাইব্রেরি লোড করা যায়নি।")
      setPickerFiles(result.files ?? [])
      setMaxUploadMb(result.maxUploadMb ?? 20)
      setPickerQuery("")
      setPickerType("all")
      setPage(1)
      setPickerOpen(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "মিডিয়া লাইব্রেরি লোড করা যায়নি।")
    } finally {
      setPickerLoading(false)
    }
  }

  async function uploadFile(file: File | undefined) {
    if (!file) return
    const extension = file.name.split(".").pop()?.toLowerCase() ?? ""
    const expectedMime = DRIVE_EXTENSION_MIME[extension]
    if (
      !expectedMime ||
      !allowedMimeTypes.includes(expectedMime) ||
      (file.type && file.type !== "application/octet-stream" && file.type !== expectedMime)
    ) {
      setError("এই ক্যাটাগরিতে ফাইলের ধরনটি সমর্থিত নয়।")
      return
    }
    if (file.size > maxUploadMb * 1024 * 1024) {
      setError(`ফাইলটি ${maxUploadMb} MB সীমার চেয়ে বড়।`)
      return
    }

    setUploading(true)
    onUploadingChange?.(true)
    setError(null)
    try {
      const data = new FormData()
      data.set("file", file)
      data.set("category", category)
      data.set("visibility", "institutional")
      const response = await fetch("/api/drive/files", { method: "POST", body: data })
      const result = (await response.json()) as { file?: PublicDriveFile; error?: string }
      if (!response.ok || !result.file) {
        throw new Error(result.error || "ফাইল আপলোড করা যায়নি।")
      }
      onChange(selectionOf(result.file))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ফাইল আপলোড করা যায়নি।")
    } finally {
      setUploading(false)
      onUploadingChange?.(false)
    }
  }

  const filteredFiles = useMemo(() => {
    const needle = pickerQuery.trim().toLocaleLowerCase()
    return pickerFiles.filter((file) => {
      if (
        needle &&
        !`${file.title} ${file.name} ${file.mimeType}`.toLocaleLowerCase().includes(needle)
      ) {
        return false
      }
      return pickerType === "all" || fileKind(file.mimeType) === pickerType
    })
  }, [pickerFiles, pickerQuery, pickerType])

  const pageCount = Math.max(1, Math.ceil(filteredFiles.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const visibleFiles = filteredFiles.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )

  function chooseFile(file: PublicDriveFile | null) {
    onChange(file ? selectionOf(file) : null)
    setPickerOpen(false)
    setPreviewFile(null)
  }

  const valueKind = value ? fileKind(value.mimeType) : "other"
  const valueUrl = value ? contentUrl(value) : null
  const previewKind = previewFile ? fileKind(previewFile.mimeType) : "other"

  return (
    <section aria-label="ফাইল সংযুক্তি">
      <div>
        <h3 className="text-sm font-bold text-admin-on-surface">সংযুক্তি</h3>
        <p className="mt-1 text-xs text-admin-outline">
          {DRIVE_CATEGORIES[category].label.bn} ক্যাটাগরির সমর্থিত ফাইল · সর্বোচ্চ {maxUploadMb} MB
        </p>
      </div>
      <div className="mt-3 rounded-xl border border-dashed border-admin-outline-variant bg-admin-surface-container-low/50 p-4">
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-admin-primary px-3 py-2 text-xs font-semibold text-admin-on-primary hover:bg-admin-primary-container">
            {uploading ? (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Upload className="h-4 w-4" aria-hidden />
            )}
            {uploading ? "আপলোড হচ্ছে…" : value ? "নতুন ফাইল দিয়ে বদলান" : "ফাইল আপলোড"}
            <input
              type="file"
              accept={accept}
              className="sr-only"
              disabled={uploading}
              onChange={(event) => {
                void uploadFile(event.currentTarget.files?.[0])
                event.currentTarget.value = ""
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => void openMediaPicker()}
            disabled={pickerLoading || uploading}
            className="inline-flex items-center gap-2 rounded-lg border border-admin-outline-variant bg-admin-surface-container-lowest px-3 py-2 text-xs font-semibold text-admin-on-surface hover:bg-admin-surface-container disabled:opacity-60"
          >
            {pickerLoading ? (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Library className="h-4 w-4" aria-hidden />
            )}
            মিডিয়া লাইব্রেরি থেকে বাছাই
          </button>
        </div>

        {value ? (
          <div className="mt-4 grid gap-4 rounded-lg border border-admin-outline-variant bg-admin-surface-container-lowest p-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="flex min-w-0 items-center gap-3">
              {valueKind === "image" && valueUrl ? (
                <img
                  src={valueUrl}
                  alt={value.name}
                  className="h-16 w-20 shrink-0 rounded-md border border-admin-outline-variant object-cover"
                />
              ) : (
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-md bg-admin-surface-container text-admin-secondary">
                  <FileText className="h-7 w-7" aria-hidden />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-admin-on-surface">{value.name}</p>
                <p className="mt-1 text-xs text-admin-outline">
                  {value.mimeType} · {formatFileSize(value.size)}
                </p>
                {valueUrl ? (
                  <a
                    href={valueUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-xs font-medium text-admin-primary underline"
                  >
                    ফাইল খুলুন
                  </a>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => chooseFile(null)}
              className="inline-flex items-center justify-center gap-1.5 self-start rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              সরান
            </button>
            {valueKind === "pdf" && valueUrl ? (
              <iframe
                title={`PDF preview: ${value.name}`}
                src={valueUrl}
                className="h-80 w-full rounded-md border border-admin-outline-variant sm:col-span-2"
              />
            ) : null}
          </div>
        ) : (
          <p className="mt-3 text-xs text-admin-outline">কোনো ফাইল নির্বাচন করা হয়নি।</p>
        )}

        {error ? (
          <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        ) : null}
      </div>

      {pickerOpen ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="মিডিয়া লাইব্রেরি"
            className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-t-2xl bg-admin-surface-container-lowest shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-admin-outline-variant px-4 py-3">
              <div>
                <h3 className="font-semibold text-admin-on-surface">মিডিয়া লাইব্রেরি</h3>
                <p className="mt-0.5 text-xs text-admin-outline">
                  {DRIVE_CATEGORIES[category].label.bn} ক্যাটাগরির আপলোড করা ফাইল
                </p>
              </div>
              <button
                type="button"
                aria-label="বন্ধ করুন"
                onClick={() => setPickerOpen(false)}
                className="rounded-md p-2 hover:bg-admin-surface-container-low"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div className="grid gap-2 border-b border-admin-outline-variant p-3 sm:grid-cols-[1fr_150px]">
              <input
                value={pickerQuery}
                onChange={(event) => {
                  setPickerQuery(event.target.value)
                  setPage(1)
                }}
                placeholder="ফাইলের নাম দিয়ে খুঁজুন"
                className="rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm"
                aria-label="মিডিয়া খুঁজুন"
              />
              <select
                value={pickerType}
                onChange={(event) => {
                  setPickerType(event.target.value as typeof pickerType)
                  setPage(1)
                }}
                className="rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm"
                aria-label="ফাইলের ধরন"
              >
                <option value="all">সব ফাইল</option>
                <option value="pdf">PDF</option>
                <option value="image">ছবি</option>
                {hasDocumentTypes ? <option value="document">ডকুমেন্ট</option> : null}
              </select>
            </div>
            <div className="min-h-40 flex-1 overflow-y-auto p-3">
              {visibleFiles.length ? (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {visibleFiles.map((file) => {
                    const kind = fileKind(file.mimeType)
                    const fileUrl = contentUrl(file)
                    return (
                      <li
                        key={file.id}
                        className="flex items-center gap-2 rounded-lg border border-admin-outline-variant p-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => chooseFile(file)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left hover:text-admin-primary"
                        >
                          {kind === "image" ? (
                            <img src={fileUrl} alt="" className="h-14 w-16 shrink-0 rounded object-cover" />
                          ) : (
                            <span className="grid h-14 w-16 shrink-0 place-items-center rounded bg-admin-surface-container text-admin-secondary">
                              <FileText className="h-6 w-6" aria-hidden />
                            </span>
                          )}
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">{file.name}</span>
                            <span className="mt-1 block truncate text-xs text-admin-outline">
                              {file.mimeType} · {formatFileSize(file.size)}
                            </span>
                          </span>
                        </button>
                        {kind === "pdf" || kind === "image" ? (
                          <button
                            type="button"
                            onClick={() => setPreviewFile(selectionOf(file))}
                            aria-label={`প্রিভিউ ${file.name}`}
                            title="প্রিভিউ"
                            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-admin-outline-variant text-admin-on-surface-variant hover:bg-admin-surface-container-low"
                          >
                            <Eye className="size-4" aria-hidden />
                          </button>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <div className="flex min-h-40 flex-col items-center justify-center text-center">
                  <FileText className="h-8 w-8 text-admin-outline" aria-hidden />
                  <p className="mt-2 text-sm font-medium text-admin-on-surface">কোনো ফাইল পাওয়া যায়নি</p>
                  <p className="mt-1 text-xs text-admin-outline">অন্য অনুসন্ধান বা ফাইলের ধরন বেছে নিন।</p>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-admin-outline-variant p-3">
              <span className="text-xs text-admin-outline">
                {filteredFiles.length}টি ফাইল · পৃষ্ঠা {currentPage}/{pageCount}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={currentPage === 1}
                  className="rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  আগের
                </button>
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                  disabled={currentPage === pageCount}
                  className="rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  পরের
                </button>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-semibold"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {previewFile ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-3 sm:p-6">
          <button
            type="button"
            onClick={() => setPreviewFile(null)}
            aria-label="প্রিভিউ বন্ধ করুন"
            className="absolute inset-0 cursor-default"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`ফাইল প্রিভিউ: ${previewFile.name}`}
            className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl bg-admin-surface-container-lowest p-3 shadow-2xl sm:p-4"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-admin-on-surface">{previewFile.name}</p>
                <p className="text-xs text-admin-outline">{previewFile.mimeType} · {formatFileSize(previewFile.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                aria-label="বন্ধ করুন"
                className="rounded-md p-1.5 text-admin-outline hover:bg-admin-surface-container-low"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            {previewKind === "pdf" ? (
              <iframe title={previewFile.name} src={contentUrl(previewFile)} className="min-h-0 flex-1 rounded-md border border-admin-outline-variant" />
            ) : previewKind === "image" ? (
              <img src={contentUrl(previewFile)} alt={previewFile.name} className="max-h-[72vh] w-full rounded-md object-contain" />
            ) : (
              <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-md bg-admin-surface-container-low p-5 text-center">
                <FileText className="size-10 text-admin-secondary" aria-hidden />
                <p className="text-sm text-admin-outline">এই ফাইলের ধরনটি ব্রাউজারে প্রিভিউ করা যায় না।</p>
              </div>
            )}
            <a
              href={`${contentUrl(previewFile)}?download=1`}
              className="mt-3 inline-flex min-h-9 self-start items-center rounded-lg bg-admin-primary px-3 py-2 text-xs font-semibold text-admin-on-primary"
            >
              ফাইল ডাউনলোড
            </a>
          </div>
        </div>
      ) : null}
    </section>
  )
}
