"use client"

import { useMemo, useState } from "react"
import {
  Copy,
  Download,
  ExternalLink,
  Eye,
  File as FileIcon,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Image as ImageIcon,
  Link2,
  Lock,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react"
import {
  DRIVE_CATEGORIES,
  fileKind,
  formatFileSize,
  type DriveCategory,
  type DriveCategoryId,
  type DriveVisibility,
  type PublicDriveFile,
} from "@/lib/drive/categories"
import type { ImageKitAsset } from "@/lib/imagekit/categories"
import { formatBnDate, toBnDigits } from "@/lib/bn-format"

type MediaRowBase = {
  id: string
  name: string
  title: string
  mimeType: string
  size: number | null
  category: DriveCategoryId
  uploadedAt: string
  ownerName: string
  ownerId: string
  visibility: DriveVisibility
  publicationStatus: "draft" | "published"
}

type MediaRow =
  | (MediaRowBase & {
      provider: "drive"
      source: PublicDriveFile
    })
  | (MediaRowBase & {
      provider: "imagekit"
      source: ImageKitAsset
    })

type Props = {
  mode: "admin" | "teacher"
  files: PublicDriveFile[]
  imageKitFiles: ImageKitAsset[]
  categories: DriveCategory[]
  actorId: string
  isSuperAdmin: boolean
  canPublish: boolean
  busy: string | null
  onPreview: (file: PublicDriveFile) => void
  onCopyDriveLink: (file: PublicDriveFile) => void
  onCopyImageKitLink: (asset: ImageKitAsset) => void
  onPublish: (file: PublicDriveFile) => void
  onEditTitle: (file: PublicDriveFile) => void
  onReplace: (file: PublicDriveFile) => void
  onDeleteDrive: (file: PublicDriveFile) => void
  onDeleteImageKit: (asset: ImageKitAsset) => void
}

const PAGE_SIZE = 20
const FILTER_CLASS =
  "min-w-0 rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-xs text-admin-on-surface focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none"

function FileGlyph({ mimeType }: { mimeType: string }) {
  const kind = fileKind(mimeType)
  const Icon = kind === "image" ? ImageIcon : kind === "pdf" ? FileText : kind === "document" ? FileSpreadsheet : FileIcon
  return <Icon className="mt-0.5 h-4 w-4 shrink-0 text-admin-secondary" aria-hidden />
}

function ActionButton({
  label,
  children,
  onClick,
  href,
  external,
  disabled,
  danger,
}: {
  label: string
  children: React.ReactNode
  onClick?: () => void
  href?: string
  external?: boolean
  disabled?: boolean
  danger?: boolean
}) {
  const className = `inline-flex h-7 w-7 items-center justify-center rounded-md border border-admin-outline-variant bg-admin-surface-container-lowest transition-colors hover:bg-admin-surface-container-low disabled:opacity-50 ${
    danger ? "text-admin-error" : "text-admin-on-surface-variant"
  }`

  if (href) {
    return (
      <a
        href={href}
        title={label}
        aria-label={label}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
        className={className}
      >
        {children}
      </a>
    )
  }

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={className}
    >
      {children}
    </button>
  )
}

export function MediaTable({
  mode,
  files,
  imageKitFiles,
  categories,
  actorId,
  isSuperAdmin,
  canPublish,
  busy,
  onPreview,
  onCopyDriveLink,
  onCopyImageKitLink,
  onPublish,
  onEditTitle,
  onReplace,
  onDeleteDrive,
  onDeleteImageKit,
}: Props) {
  const [query, setQuery] = useState("")
  const [providerFilter, setProviderFilter] = useState<"all" | "drive" | "imagekit">("all")
  const [typeFilter, setTypeFilter] = useState<"all" | "image" | "pdf" | "document" | "other">("all")
  const [categoryFilter, setCategoryFilter] = useState<DriveCategoryId | "all">("all")
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [page, setPage] = useState(1)

  const rows = useMemo<MediaRow[]>(
    () => [
      ...files.map((file): MediaRow => ({
        provider: "drive",
        source: file,
        id: file.id,
        name: file.name,
        title: file.title,
        mimeType: file.mimeType,
        size: file.size,
        category: file.category,
        uploadedAt: file.uploadedAt,
        ownerName: file.ownerName,
        ownerId: file.ownerId,
        visibility: file.visibility,
        publicationStatus: file.publicationStatus,
      })),
      ...imageKitFiles.map((asset): MediaRow => ({
        provider: "imagekit",
        source: asset,
        id: asset.id,
        name: asset.name,
        title: asset.name,
        mimeType: asset.mimeType,
        size: asset.size,
        category: asset.category,
        uploadedAt: asset.uploadedAt,
        ownerName: asset.ownerName,
        ownerId: asset.ownerId,
        visibility: "public",
        publicationStatus: "published",
      })),
    ].sort((left, right) => right.uploadedAt.localeCompare(left.uploadedAt)),
    [files, imageKitFiles]
  )

  const filteredRows = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return rows.filter((row) => {
      if (needle && !`${row.title} ${row.name} ${row.mimeType} ${row.ownerName}`.toLocaleLowerCase().includes(needle)) {
        return false
      }
      if (providerFilter !== "all" && row.provider !== providerFilter) return false
      if (typeFilter !== "all" && fileKind(row.mimeType) !== typeFilter) return false
      if (categoryFilter !== "all" && row.category !== categoryFilter) return false
      if (statusFilter !== "all" && row.publicationStatus !== statusFilter) return false
      const uploadDay = row.uploadedAt.slice(0, 10)
      if (fromDate && uploadDay < fromDate) return false
      if (toDate && uploadDay > toDate) return false
      return true
    })
  }, [categoryFilter, fromDate, providerFilter, query, rows, statusFilter, toDate, typeFilter])

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageRows = filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function resetPage() {
    setPage(1)
  }

  function clearFilters() {
    setQuery("")
    setProviderFilter("all")
    setTypeFilter("all")
    setCategoryFilter("all")
    setStatusFilter("all")
    setFromDate("")
    setToDate("")
    setPage(1)
  }

  return (
    <section className="rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest shadow-xs">
      <div className="flex flex-col gap-3 border-b border-admin-outline-variant/60 p-space-md">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-headline-sm text-admin-primary">
              {mode === "admin" ? "ম্যানেজড মিডিয়া" : "আমার মিডিয়া"}
            </h2>
            <p className="text-label-md text-admin-outline">
              {toBnDigits(filteredRows.length)}টি ফাইল
              {mode === "teacher" ? " · শুধু আপনার নিজের আপলোড" : ""}
              {rows.length !== filteredRows.length ? ` · মোট ${toBnDigits(rows.length)}টি` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-semibold text-admin-on-surface-variant hover:bg-admin-surface-container-low"
          >
            ফিল্টার মুছুন
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-admin-outline" aria-hidden />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                resetPage()
              }}
              placeholder="নাম, ধরন বা আপলোডকারী খুঁজুন"
              aria-label="মিডিয়া খুঁজুন"
              className={`${FILTER_CLASS} w-full pl-8`}
            />
          </label>
          <select
            value={providerFilter}
            onChange={(event) => {
              setProviderFilter(event.target.value as typeof providerFilter)
              resetPage()
            }}
            aria-label="মিডিয়া উৎস"
            className={FILTER_CLASS}
          >
            <option value="all">সব উৎস</option>
            <option value="drive">Google Drive</option>
            <option value="imagekit">ImageKit</option>
          </select>
          <select
            value={typeFilter}
            onChange={(event) => {
              setTypeFilter(event.target.value as typeof typeFilter)
              resetPage()
            }}
            aria-label="ফাইলের ধরন"
            className={FILTER_CLASS}
          >
            <option value="all">সব ধরন</option>
            <option value="image">ছবি</option>
            <option value="pdf">PDF</option>
            <option value="document">নথি</option>
            <option value="other">অন্যান্য</option>
          </select>
          <select
            value={categoryFilter}
            onChange={(event) => {
              setCategoryFilter(event.target.value as DriveCategoryId | "all")
              resetPage()
            }}
            aria-label="ক্যাটাগরি"
            className={FILTER_CLASS}
          >
            <option value="all">সব ক্যাটাগরি</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.label.bn}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as typeof statusFilter)
              resetPage()
            }}
            aria-label="প্রকাশনার অবস্থা"
            className={FILTER_CLASS}
          >
            <option value="all">সব অবস্থা</option>
            <option value="published">প্রকাশিত</option>
            <option value="draft">খসড়া</option>
          </select>
          <label className="grid grid-cols-[auto_1fr] items-center gap-2 text-xs text-admin-outline">
            থেকে
            <input
              type="date"
              value={fromDate}
              onChange={(event) => {
                setFromDate(event.target.value)
                resetPage()
              }}
              aria-label="শুরুর তারিখ"
              className={FILTER_CLASS}
            />
          </label>
          <label className="grid grid-cols-[auto_1fr] items-center gap-2 text-xs text-admin-outline">
            পর্যন্ত
            <input
              type="date"
              value={toDate}
              onChange={(event) => {
                setToDate(event.target.value)
                resetPage()
              }}
              aria-label="শেষ তারিখ"
              className={FILTER_CLASS}
            />
          </label>
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <div className="flex flex-col items-center gap-1 px-4 py-12 text-center">
          <HardDrive className="h-8 w-8 text-admin-outline/60" aria-hidden />
          <p className="text-body-sm font-semibold text-admin-on-surface">কোনো ফাইল পাওয়া যায়নি</p>
          <p className="text-label-md text-admin-outline">
            {rows.length === 0 ? "প্রথম ফাইল আপলোড করলে এখানে দেখা যাবে।" : "ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।"}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] border-collapse text-left">
              <thead>
                <tr className="bg-admin-surface-container-low text-label-sm tracking-wide text-admin-outline uppercase">
                  <th className="px-3 py-2 font-semibold">ফাইল</th>
                  <th className="px-3 py-2 font-semibold">প্রোভাইডার</th>
                  <th className="px-3 py-2 font-semibold">ক্যাটাগরি</th>
                  <th className="px-3 py-2 font-semibold">আকার</th>
                  <th className="px-3 py-2 font-semibold">আপলোড</th>
                  <th className="px-3 py-2 font-semibold">অবস্থা</th>
                  <th className="px-3 py-2 text-right font-semibold">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-admin-outline-variant/40">
                {pageRows.map((row) => {
                  const canMutate = isSuperAdmin || row.ownerId === actorId
                  const category = DRIVE_CATEGORIES[row.category]

                  return (
                    <tr key={`${row.provider}:${row.id}`} className="align-top hover:bg-admin-surface-container-low/40">
                      <td className="max-w-[360px] px-3 py-2.5">
                        <div className="flex items-start gap-2">
                          <FileGlyph mimeType={row.mimeType} />
                          <div className="min-w-0">
                            <p className="truncate text-body-sm font-semibold text-admin-on-surface" title={row.title}>
                              {row.title}
                            </p>
                            <p className="truncate text-label-sm text-admin-outline" title={`${row.name} · ${row.mimeType}`}>
                              {row.name} · {row.mimeType}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-[185px] px-3 py-2.5">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-label-sm font-semibold ${
                          row.provider === "drive"
                            ? "bg-admin-secondary-container text-admin-on-secondary-container"
                            : "bg-admin-tertiary-fixed text-admin-on-tertiary-fixed"
                        }`}>
                          {row.provider === "drive" ? "Google Drive" : "ImageKit"}
                        </span>
                        <p
                          className="mt-1 break-all text-[10px] leading-4 text-admin-outline"
                          title={row.provider === "drive" ? row.source.driveFileId : row.source.imageKitFileId}
                        >
                          ID: {row.provider === "drive" ? row.source.driveFileId : row.source.imageKitFileId}
                        </p>
                        {row.provider === "imagekit" ? (
                          <p className="break-all text-[10px] leading-4 text-admin-outline" title={row.source.filePath}>
                            {row.source.filePath}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5 text-label-md text-admin-on-surface-variant">
                        {category.label.bn}
                      </td>
                      <td className="px-3 py-2.5 text-label-md tabular-nums text-admin-on-surface-variant">
                        {formatFileSize(row.size)}
                      </td>
                      <td className="px-3 py-2.5 text-label-md text-admin-on-surface-variant">
                        {formatBnDate(row.uploadedAt)}
                        <span className="block text-label-sm text-admin-outline">{row.ownerName}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-col items-start gap-1">
                          <span className={`rounded-full px-2 py-0.5 text-label-sm font-semibold ${
                            row.publicationStatus === "published"
                              ? "bg-admin-secondary-container text-admin-on-secondary-container"
                              : "bg-admin-surface-container text-admin-outline"
                          }`}>
                            {row.publicationStatus === "published" ? "প্রকাশিত" : "খসড়া"}
                          </span>
                          <span className="inline-flex items-center gap-1 text-label-sm text-admin-outline">
                            {row.visibility === "public" ? <Eye className="h-3 w-3" aria-hidden /> : <Lock className="h-3 w-3" aria-hidden />}
                            {row.visibility === "public"
                              ? "পাবলিক"
                              : row.visibility === "private"
                                ? "ব্যক্তিগত"
                                : "প্রাতিষ্ঠানিক"}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          {row.provider === "drive" ? (
                            <>
                              <ActionButton label="প্রিভিউ" onClick={() => onPreview(row.source)}>
                                <Eye className="h-3.5 w-3.5" aria-hidden />
                              </ActionButton>
                              <ActionButton label="ডাউনলোড" href={`/api/drive/files/${row.source.id}/content?download=1`}>
                                <Download className="h-3.5 w-3.5" aria-hidden />
                              </ActionButton>
                              {row.source.category !== "downloads" ? (
                                <ActionButton
                                  label="শেয়ারিং লিংক কপি"
                                  onClick={() => onCopyDriveLink(row.source)}
                                  disabled={row.source.visibility !== "public" || row.source.publicationStatus !== "published"}
                                >
                                  <Copy className="h-3.5 w-3.5" aria-hidden />
                                </ActionButton>
                              ) : null}
                              {row.source.category !== "downloads" &&
                              row.source.visibility === "public" &&
                              row.source.publicationStatus === "published" &&
                              row.source.sharingUrl ? (
                                <ActionButton label="Google Drive-এ খুলুন" href={row.source.sharingUrl} external>
                                  <Link2 className="h-3.5 w-3.5" aria-hidden />
                                </ActionButton>
                              ) : null}
                              {canPublish &&
                              (row.source.category !== "downloads" ||
                                row.source.publicationStatus === "published") ? (
                                <ActionButton
                                  label={row.source.publicationStatus === "published" ? "প্রকাশ বাতিল" : "প্রকাশ করুন"}
                                  onClick={() => onPublish(row.source)}
                                  disabled={busy !== null}
                                >
                                  {busy === `publish:${row.id}` ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                                  ) : row.source.publicationStatus === "published" ? (
                                    <Lock className="h-3.5 w-3.5" aria-hidden />
                                  ) : (
                                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                                  )}
                                </ActionButton>
                              ) : null}
                              {canMutate ? (
                                <>
                                  <ActionButton label="শিরোনাম পরিবর্তন" onClick={() => onEditTitle(row.source)} disabled={busy !== null}>
                                    {busy === `title:${row.id}` ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                                    ) : (
                                      <Pencil className="h-3.5 w-3.5" aria-hidden />
                                    )}
                                  </ActionButton>
                                  <ActionButton label="ফাইল প্রতিস্থাপন" onClick={() => onReplace(row.source)} disabled={busy !== null}>
                                    {busy === `replace:${row.id}` ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                                    ) : (
                                      <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                                    )}
                                  </ActionButton>
                                  <ActionButton label="ফাইল মুছুন" onClick={() => onDeleteDrive(row.source)} disabled={busy !== null} danger>
                                    {busy === `delete:${row.id}` ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                                    ) : (
                                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                                    )}
                                  </ActionButton>
                                </>
                              ) : null}
                            </>
                          ) : (
                            <>
                              <ActionButton label="পাবলিক ImageKit URL খুলুন" href={row.source.url} external>
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                              </ActionButton>
                              <ActionButton label="ImageKit URL কপি" onClick={() => onCopyImageKitLink(row.source)}>
                                <Copy className="h-3.5 w-3.5" aria-hidden />
                              </ActionButton>
                              {canMutate ? (
                                <ActionButton label="ImageKit ছবি মুছুন" onClick={() => onDeleteImageKit(row.source)} disabled={busy !== null} danger>
                                  {busy === `imagekit-delete:${row.id}` ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                                  ) : (
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                                  )}
                                </ActionButton>
                              ) : null}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-admin-outline-variant/60 px-3 py-2.5">
            <p className="text-label-md text-admin-outline">
              {toBnDigits((currentPage - 1) * PAGE_SIZE + 1)}–{toBnDigits(Math.min(currentPage * PAGE_SIZE, filteredRows.length))}
              {" / "}
              {toBnDigits(filteredRows.length)}টি ফাইল
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={currentPage <= 1}
                className="rounded-lg border border-admin-outline-variant px-3 py-1.5 text-xs font-semibold text-admin-on-surface-variant disabled:opacity-40"
              >
                আগের
              </button>
              <span className="text-xs tabular-nums text-admin-outline">
                {toBnDigits(currentPage)} / {toBnDigits(pageCount)}
              </span>
              <button
                type="button"
                onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
                disabled={currentPage >= pageCount}
                className="rounded-lg border border-admin-outline-variant px-3 py-1.5 text-xs font-semibold text-admin-on-surface-variant disabled:opacity-40"
              >
                পরের
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
