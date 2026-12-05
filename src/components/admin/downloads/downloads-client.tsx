"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowDownUp,
  Check,
  Download,
  Eye,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import {
  DriveFileAttachmentPicker,
  type DriveFileSelection,
} from "@/components/admin/drive-file-attachment-picker"
import { formatBnDate, formatBnNumber, toBnDigits } from "@/lib/bn-format"
import { formatFileSize } from "@/lib/drive/categories"
import type {
  DownloadAdminData,
  DownloadCategoryData,
  DownloadCategoryInput,
  DownloadClassData,
  DownloadClassInput,
  DownloadDocumentData,
  DownloadDocumentInput,
  DownloadStatus,
} from "@/lib/downloads/types"
import {
  createDownloadDocumentAction,
  deleteDownloadCategoryAction,
  deleteDownloadClassAction,
  deleteDownloadDocumentAction,
  saveDownloadCategoryAction,
  saveDownloadClassAction,
  setDownloadCategoryActiveAction,
  setDownloadClassActiveAction,
  setDownloadDocumentStatusAction,
  updateDownloadDocumentAction,
} from "@/app/admin/downloads/actions"

type Tab = "documents" | "categories" | "classes"
type Feedback = { kind: "success" | "error"; message: string } | null
type RunMutation = (action: () => Promise<void>, successMessage: string) => Promise<boolean>

const fieldClass =
  "w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-lowest px-3 py-2 text-sm text-admin-on-surface outline-none focus:border-admin-primary focus:ring-1 focus:ring-admin-primary"
const buttonClass =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-admin-outline-variant bg-admin-surface-container-lowest px-3 py-2 text-xs font-semibold text-admin-on-surface-variant transition-colors hover:bg-admin-surface-container-low disabled:cursor-not-allowed disabled:opacity-50"
const primaryButtonClass =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-admin-primary px-3 py-2 text-xs font-semibold text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "অনুরোধটি সম্পন্ন করা যায়নি।"
}

export function DownloadsClient({ initial }: { initial: DownloadAdminData }) {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>("documents")
  const [query, setQuery] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [classFilter, setClassFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState<DownloadStatus | "all">("all")
  const [sortBy, setSortBy] = useState<"order" | "date" | "title">("order")
  const [page, setPage] = useState(1)
  const [documentForm, setDocumentForm] = useState<DownloadDocumentData | null | undefined>(undefined)
  const [viewing, setViewing] = useState<DownloadDocumentData | null>(null)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [busy, setBusy] = useState(false)

  const runMutation: RunMutation = async (action, successMessage) => {
    setBusy(true)
    setFeedback(null)
    try {
      await action()
      setFeedback({ kind: "success", message: successMessage })
      router.refresh()
      return true
    } catch (error) {
      setFeedback({ kind: "error", message: messageOf(error) })
      return false
    } finally {
      setBusy(false)
    }
  }

  const filteredDocuments = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    const rows = initial.documents.filter((document) => {
      if (needle) {
        const searchable = [
          document.titleBn,
          document.titleEn,
          document.descriptionBn,
          document.descriptionEn,
          document.file.name,
          document.file.title,
        ]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase()
        if (!searchable.includes(needle)) return false
      }
      if (categoryFilter !== "all" && document.categoryId !== categoryFilter) return false
      if (classFilter !== "all" && document.classId !== classFilter) return false
      if (statusFilter !== "all" && document.status !== statusFilter) return false
      return true
    })
    return rows.sort((a, b) => {
      if (sortBy === "title") return a.titleBn.localeCompare(b.titleBn, "bn")
      if (sortBy === "date") {
        return (b.publishedAt ?? b.updatedAt).localeCompare(a.publishedAt ?? a.updatedAt)
      }
      return (
        Number(b.isFeatured) - Number(a.isFeatured) ||
        a.displayOrder - b.displayOrder ||
        b.updatedAt.localeCompare(a.updatedAt)
      )
    })
  }, [initial.documents, query, categoryFilter, classFilter, statusFilter, sortBy])

  const pageSize = 10
  const pageCount = Math.max(1, Math.ceil(filteredDocuments.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visibleDocuments = filteredDocuments.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  )

  function updateFilter<T>(setter: (value: T) => void, value: T) {
    setter(value)
    setPage(1)
  }

  async function saveDocument(input: DownloadDocumentInput): Promise<boolean> {
    const isEditing = Boolean(documentForm)
    const success = await runMutation(
      () =>
        documentForm
          ? updateDownloadDocumentAction(documentForm.id, input)
          : createDownloadDocumentAction(input),
      isEditing ? "ডাউনলোড নথি হালনাগাদ হয়েছে।" : "নতুন ডাউনলোড নথি যোগ হয়েছে।"
    )
    if (success) setDocumentForm(undefined)
    return success
  }

  async function changeDocumentStatus(document: DownloadDocumentData) {
    const nextStatus: DownloadStatus =
      document.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"
    await runMutation(
      () => setDownloadDocumentStatusAction(document.id, nextStatus),
      nextStatus === "PUBLISHED" ? "নথিটি প্রকাশিত হয়েছে।" : "নথিটি খসড়ায় নেওয়া হয়েছে।"
    )
  }

  async function deleteDocument(document: DownloadDocumentData) {
    if (!window.confirm(`“${document.titleBn}” নথিটি মুছে ফেলবেন? মিডিয়া লাইব্রেরির ফাইলটি মুছবে না।`)) {
      return
    }
    await runMutation(
      () => deleteDownloadDocumentAction(document.id),
      "ডাউনলোড নথি মুছে ফেলা হয়েছে। মিডিয়া ফাইল অপরিবর্তিত আছে।"
    )
  }

  const publishedCount = initial.documents.filter(
    (document) => document.status === "PUBLISHED"
  ).length
  const draftCount = initial.documents.length - publishedCount

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="ডাউনলোড ব্যবস্থাপনা"
        description="মিডিয়া লাইব্রেরির ফাইল ব্যবহার করে ডাউনলোড নথি, ক্যাটাগরি ও ক্লাস পরিচালনা করুন।"
        breadcrumb={[
          { label: "ড্যাশবোর্ড", href: "/admin" },
          { label: "ডাউনলোড ব্যবস্থাপনা" },
        ]}
        actions={
          <>
            <Link href="/admin/media?category=downloads" className={buttonClass}>
              <FileText className="size-4" aria-hidden="true" />
              মিডিয়া লাইব্রেরি
            </Link>
            {tab === "documents" ? (
              <button
                type="button"
                onClick={() => setDocumentForm(null)}
                className={primaryButtonClass}
              >
                <Plus className="size-4" aria-hidden="true" />
                নতুন নথি
              </button>
            ) : null}
          </>
        }
      />

      {feedback ? (
        <p
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`rounded-lg border px-3 py-2 text-sm ${
            feedback.kind === "error"
              ? "border-admin-error/30 bg-admin-error/5 text-admin-error"
              : "border-emerald-300 bg-emerald-50 text-emerald-800"
          }`}
        >
          {feedback.message}
        </p>
      ) : null}

      <section aria-label="ডাউনলোড সারসংক্ষেপ" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <SummaryCard label="মোট ডাউনলোড" value={initial.documents.length} />
        <SummaryCard label="প্রকাশিত" value={publishedCount} />
        <SummaryCard label="খসড়া" value={draftCount} />
        <SummaryCard label="ক্যাটাগরি" value={initial.categories.length} />
        <SummaryCard label="ক্লাস" value={initial.classes.length} />
      </section>

      <div className="flex flex-wrap gap-2 border-b border-admin-outline-variant/50">
        {([
          ["documents", "নথি"],
          ["categories", "ক্যাটাগরি"],
          ["classes", "ক্লাস"],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={`border-b-2 px-3 py-2 text-sm font-semibold transition-colors ${
              tab === id
                ? "border-admin-primary text-admin-primary"
                : "border-transparent text-admin-outline hover:text-admin-on-surface"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "documents" ? (
        <section className="flex flex-col gap-4">
          <div className="grid gap-2 rounded-xl bg-admin-surface-container-low p-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="relative lg:col-span-2">
              <span className="sr-only">নথি খুঁজুন</span>
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-admin-outline" aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => updateFilter(setQuery, event.target.value)}
                placeholder="শিরোনাম বা ফাইলের নাম খুঁজুন"
                className={`${fieldClass} pl-9`}
                type="search"
              />
            </label>
            <select
              aria-label="ক্যাটাগরি ফিল্টার"
              value={categoryFilter}
              onChange={(event) => updateFilter(setCategoryFilter, event.target.value)}
              className={fieldClass}
            >
              <option value="all">সব ক্যাটাগরি</option>
              {initial.categories.map((item) => (
                <option key={item.id} value={item.id}>{item.nameBn}</option>
              ))}
            </select>
            <select
              aria-label="ক্লাস ফিল্টার"
              value={classFilter}
              onChange={(event) => updateFilter(setClassFilter, event.target.value)}
              className={fieldClass}
            >
              <option value="all">সব ক্লাস</option>
              {initial.classes.map((item) => (
                <option key={item.id} value={item.id}>{item.nameBn}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                aria-label="প্রকাশনার অবস্থা ফিল্টার"
                value={statusFilter}
                onChange={(event) =>
                  updateFilter(setStatusFilter, event.target.value as DownloadStatus | "all")
                }
                className={fieldClass}
              >
                <option value="all">সব অবস্থা</option>
                <option value="PUBLISHED">প্রকাশিত</option>
                <option value="DRAFT">খসড়া</option>
              </select>
              <label className="sr-only" htmlFor="download-sort">সাজান</label>
              <select
                id="download-sort"
                aria-label="নথি সাজান"
                value={sortBy}
                onChange={(event) =>
                  setSortBy(event.target.value as "order" | "date" | "title")
                }
                className={fieldClass}
              >
                <option value="order">ক্রম</option>
                <option value="date">তারিখ</option>
                <option value="title">শিরোনাম</option>
              </select>
            </div>
          </div>

          <p className="text-xs text-admin-outline">
            {formatBnNumber(filteredDocuments.length)}টি নথি
          </p>

          <div className="overflow-x-auto rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest">
            <table className="w-full min-w-[980px] text-left text-xs">
              <thead className="bg-admin-surface-container-low text-admin-outline">
                <tr>
                  <th className="px-3 py-3 font-semibold">নথি</th>
                  <th className="px-3 py-3 font-semibold">ক্লাস / ক্যাটাগরি</th>
                  <th className="px-3 py-3 font-semibold">ফাইল</th>
                  <th className="px-3 py-3 font-semibold">প্রকাশের তারিখ</th>
                  <th className="px-3 py-3 font-semibold">অবস্থা</th>
                  <th className="px-3 py-3 text-right font-semibold">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-admin-outline-variant/30">
                {visibleDocuments.map((document) => (
                  <tr key={document.id} className="align-top hover:bg-admin-surface-container-low/50">
                    <td className="max-w-xs px-3 py-3">
                      <p className="font-semibold text-admin-on-surface">{document.titleBn}</p>
                      {document.titleEn ? <p className="mt-1 text-admin-outline">{document.titleEn}</p> : null}
                      {document.isFeatured ? (
                        <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[10px] text-amber-800">গুরুত্বপূর্ণ</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 text-admin-on-surface-variant">
                      <p>{document.schoolClass?.nameBn ?? "সব ক্লাস"}</p>
                      <p className="mt-1 text-admin-outline">{document.category.nameBn}</p>
                    </td>
                    <td className="px-3 py-3 text-admin-on-surface-variant">
                      <p className="max-w-48 truncate">{document.file.name}</p>
                      <p className="mt-1 text-admin-outline">
                        {document.file.mimeType} · {formatFileSize(document.file.size)}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-admin-on-surface-variant">
                      {document.publishedAt ? formatBnDate(document.publishedAt) : "—"}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                        document.status === "PUBLISHED"
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-amber-50 text-amber-800"
                      }`}>
                        {document.status === "PUBLISHED" ? "প্রকাশিত" : "খসড়া"}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-1.5">
                        <ActionButton label="দেখুন" onClick={() => setViewing(document)}>
                          <Eye className="size-3.5" aria-hidden="true" />
                        </ActionButton>
                        <ActionButton label="সম্পাদনা" onClick={() => setDocumentForm(document)}>
                          <Pencil className="size-3.5" aria-hidden="true" />
                        </ActionButton>
                        <ActionButton
                          label={document.status === "PUBLISHED" ? "অপ্রকাশিত করুন" : "প্রকাশ করুন"}
                          onClick={() => void changeDocumentStatus(document)}
                          disabled={busy}
                        >
                          {document.status === "PUBLISHED" ? (
                            <X className="size-3.5" aria-hidden="true" />
                          ) : (
                            <Check className="size-3.5" aria-hidden="true" />
                          )}
                        </ActionButton>
                        <ActionButton label="মুছুন" onClick={() => void deleteDocument(document)} disabled={busy}>
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </ActionButton>
                      </div>
                    </td>
                  </tr>
                ))}
                {visibleDocuments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-admin-outline">
                      কোনো নথি পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          {pageCount > 1 ? (
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                className={buttonClass}
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
              >
                আগের
              </button>
              <span className="text-xs text-admin-outline">
                পৃষ্ঠা {toBnDigits(currentPage)} / {toBnDigits(pageCount)}
              </span>
              <button
                type="button"
                className={buttonClass}
                disabled={currentPage >= pageCount}
                onClick={() => setPage(currentPage + 1)}
              >
                পরের
              </button>
            </div>
          ) : null}
        </section>
      ) : tab === "categories" ? (
        <CategoryManager
          categories={initial.categories}
          documentCounts={countBy(initial.documents, "categoryId")}
          busy={busy}
          runMutation={runMutation}
        />
      ) : (
        <ClassManager
          classes={initial.classes}
          documentCounts={countBy(initial.documents, "classId")}
          busy={busy}
          runMutation={runMutation}
        />
      )}

      {documentForm !== undefined ? (
        <DocumentForm
          key={documentForm?.id ?? "new-download"}
          document={documentForm}
          data={initial}
          busy={busy}
          onClose={() => setDocumentForm(undefined)}
          onSave={saveDocument}
        />
      ) : null}

      {viewing ? (
        <DocumentDetails document={viewing} onClose={() => setViewing(null)} />
      ) : null}
    </div>
  )
}

function countBy(
  documents: DownloadDocumentData[],
  key: "categoryId" | "classId"
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const document of documents) {
    const value = document[key]
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return counts
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-admin-outline-variant/40 bg-admin-surface-container-lowest p-3">
      <p className="text-[11px] text-admin-outline">{label}</p>
      <p className="mt-1 text-xl font-bold text-admin-primary">{formatBnNumber(value)}</p>
    </div>
  )
}

function ActionButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex size-8 items-center justify-center rounded-md border border-admin-outline-variant/70 text-admin-on-surface-variant hover:bg-admin-surface-container-low disabled:opacity-50"
    >
      {children}
    </button>
  )
}

function DocumentForm({
  document,
  data,
  busy,
  onClose,
  onSave,
}: {
  document: DownloadDocumentData | null
  data: DownloadAdminData
  busy: boolean
  onClose: () => void
  onSave: (input: DownloadDocumentInput) => Promise<boolean>
}) {
  const [error, setError] = useState("")
  const [uploading, setUploading] = useState(false)
  const [file, setFile] = useState<DriveFileSelection | null>(() =>
    document
      ? {
          id: document.mediaFileId,
          name: document.file.name,
          title: document.file.title,
          mimeType: document.file.mimeType,
          size: document.file.size,
        }
      : null
  )

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    if (!file) {
      setError("মিডিয়া লাইব্রেরি থেকে একটি ফাইল নির্বাচন করুন।")
      return
    }
    const form = new FormData(event.currentTarget)
    const input: DownloadDocumentInput = {
      titleBn: String(form.get("titleBn") ?? ""),
      titleEn: String(form.get("titleEn") ?? ""),
      descriptionBn: String(form.get("descriptionBn") ?? ""),
      descriptionEn: String(form.get("descriptionEn") ?? ""),
      categoryId: String(form.get("categoryId") ?? ""),
      classId: String(form.get("classId") ?? ""),
      mediaFileId: file.id,
      publishedAt: String(form.get("publishedAt") ?? ""),
      status: form.get("status") === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
      isFeatured: form.get("isFeatured") === "on",
      displayOrder: Number(form.get("displayOrder") ?? 0),
    }
    try {
      const saved = await onSave(input)
      if (!saved) setError("তথ্য সংরক্ষণ করা যায়নি। উপরের বার্তাটি দেখুন।")
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  return (
    <Modal title={document ? "ডাউনলোড নথি সম্পাদনা" : "নতুন ডাউনলোড নথি"} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <TextField name="titleBn" label="শিরোনাম (বাংলা)" defaultValue={document?.titleBn} required />
        <TextField name="titleEn" label="Title (English)" defaultValue={document?.titleEn ?? ""} />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextAreaField name="descriptionBn" label="বিবরণ (বাংলা)" defaultValue={document?.descriptionBn ?? ""} />
          <TextAreaField name="descriptionEn" label="Description (English)" defaultValue={document?.descriptionEn ?? ""} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField name="categoryId" label="ক্যাটাগরি" defaultValue={document?.categoryId ?? ""} required>
            <option value="">ক্যাটাগরি নির্বাচন করুন</option>
            {data.categories.map((category) => (
              <option key={category.id} value={category.id} disabled={!category.isActive && category.id !== document?.categoryId}>
                {category.nameBn}{category.isActive ? "" : " (নিষ্ক্রিয়)"}
              </option>
            ))}
          </SelectField>
          <SelectField name="classId" label="ক্লাস (ঐচ্ছিক)" defaultValue={document?.classId ?? ""}>
            <option value="">সব ক্লাস</option>
            {data.classes.map((schoolClass) => (
              <option key={schoolClass.id} value={schoolClass.id} disabled={!schoolClass.isActive && schoolClass.id !== document?.classId}>
                {schoolClass.nameBn}{schoolClass.isActive ? "" : " (নিষ্ক্রিয়)"}
              </option>
            ))}
          </SelectField>
        </div>
        <DriveFileAttachmentPicker
          category="downloads"
          value={file}
          onChange={setFile}
          onUploadingChange={setUploading}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField
            name="publishedAt"
            label="প্রকাশের তারিখ"
            type="date"
            defaultValue={document?.publishedAt?.slice(0, 10) ?? new Date().toISOString().slice(0, 10)}
          />
          <SelectField name="status" label="প্রকাশনা" defaultValue={document?.status ?? "DRAFT"}>
            <option value="DRAFT">খসড়া</option>
            <option value="PUBLISHED">প্রকাশিত / নির্ধারিত</option>
          </SelectField>
          <TextField name="displayOrder" label="প্রদর্শন ক্রম" type="number" min="0" defaultValue={String(document?.displayOrder ?? 0)} />
        </div>
        <label className="flex items-center gap-2 text-sm text-admin-on-surface">
          <input type="checkbox" name="isFeatured" defaultChecked={document?.isFeatured ?? false} className="size-4 accent-admin-primary" />
          গুরুত্বপূর্ণ নথি
        </label>
        {error ? <p role="alert" className="text-sm text-admin-error">{error}</p> : null}
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose} disabled={busy}>বাতিল</button>
          <button type="submit" className={primaryButtonClass} disabled={busy || uploading || data.categories.length === 0 || !file}>
            {uploading ? "ফাইল আপলোড হচ্ছে…" : busy ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ"}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function CategoryManager({
  categories,
  documentCounts,
  busy,
  runMutation,
}: {
  categories: DownloadCategoryData[]
  documentCounts: Map<string, number>
  busy: boolean
  runMutation: RunMutation
}) {
  const [editing, setEditing] = useState<string | null | undefined>(undefined)
  const current = editing ? categories.find((item) => item.id === editing) ?? null : null
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-admin-on-surface">ডাউনলোড ক্যাটাগরি</h2>
          <p className="mt-1 text-xs text-admin-outline">প্রকাশিত ও খসড়া নথির ক্যাটাগরি পরিচালনা করুন।</p>
        </div>
        {editing === undefined ? (
          <button type="button" className={primaryButtonClass} onClick={() => setEditing(null)}>
            <Plus className="size-4" aria-hidden="true" /> নতুন ক্যাটাগরি
          </button>
        ) : null}
      </div>
      {editing !== undefined ? (
        <CategoryForm
          key={editing ?? "new-category"}
          category={current}
          busy={busy}
          onCancel={() => setEditing(undefined)}
          onSave={async (input) => {
            const success = await runMutation(
              () => saveDownloadCategoryAction(input, editing ?? undefined),
              current ? "ক্যাটাগরি হালনাগাদ হয়েছে।" : "ক্যাটাগরি যোগ হয়েছে।"
            )
            if (success) setEditing(undefined)
          }}
        />
      ) : null}
      <div className="overflow-x-auto rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="bg-admin-surface-container-low text-admin-outline">
            <tr>
              <th className="px-3 py-3">ক্যাটাগরি</th><th className="px-3 py-3">নথি</th><th className="px-3 py-3">ক্রম</th><th className="px-3 py-3">অবস্থা</th><th className="px-3 py-3 text-right">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-admin-outline-variant/30">
            {categories.map((category) => (
              <tr key={category.id}>
                <td className="px-3 py-3"><p className="font-semibold">{category.nameBn}</p><p className="mt-1 text-admin-outline">{category.nameEn || category.slug}</p></td>
                <td className="px-3 py-3">{formatBnNumber(documentCounts.get(category.id) ?? 0)}</td>
                <td className="px-3 py-3">{formatBnNumber(category.displayOrder)}</td>
                <td className="px-3 py-3">{category.isActive ? "সক্রিয়" : "নিষ্ক্রিয়"}</td>
                <td className="px-3 py-3"><div className="flex justify-end gap-1.5">
                  <ActionButton label="সম্পাদনা" onClick={() => setEditing(category.id)}><Pencil className="size-3.5" aria-hidden="true" /></ActionButton>
                  <ActionButton label={category.isActive ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন"} disabled={busy} onClick={() => void runMutation(() => setDownloadCategoryActiveAction(category.id, !category.isActive), "ক্যাটাগরির অবস্থা হালনাগাদ হয়েছে।")}><ArrowDownUp className="size-3.5" aria-hidden="true" /></ActionButton>
                  <ActionButton label="মুছুন" disabled={busy} onClick={() => {
                    if (window.confirm("এই ক্যাটাগরি মুছবেন? এতে কোনো নথি থাকা যাবে না।")) {
                      void runMutation(() => deleteDownloadCategoryAction(category.id), "ক্যাটাগরি মুছে ফেলা হয়েছে।")
                    }
                  }}><Trash2 className="size-3.5" aria-hidden="true" /></ActionButton>
                </div></td>
              </tr>
            ))}
            {categories.length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-admin-outline">কোনো ক্যাটাগরি নেই।</td></tr> : null}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function ClassManager({
  classes,
  documentCounts,
  busy,
  runMutation,
}: {
  classes: DownloadClassData[]
  documentCounts: Map<string, number>
  busy: boolean
  runMutation: RunMutation
}) {
  const [editing, setEditing] = useState<string | null | undefined>(undefined)
  const current = editing ? classes.find((item) => item.id === editing) ?? null : null
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-admin-on-surface">ক্লাস ব্যবস্থাপনা</h2>
          <p className="mt-1 text-xs text-admin-outline">এখানে যোগ করা ক্লাস স্বয়ংক্রিয়ভাবে ফর্ম ও পাবলিক ফিল্টারে দেখাবে।</p>
        </div>
        {editing === undefined ? (
          <button type="button" className={primaryButtonClass} onClick={() => setEditing(null)}>
            <Plus className="size-4" aria-hidden="true" /> নতুন ক্লাস
          </button>
        ) : null}
      </div>
      {editing !== undefined ? (
        <ClassForm
          key={editing ?? "new-class"}
          schoolClass={current}
          busy={busy}
          onCancel={() => setEditing(undefined)}
          onSave={async (input) => {
            const success = await runMutation(
              () => saveDownloadClassAction(input, editing ?? undefined),
              current ? "ক্লাস হালনাগাদ হয়েছে।" : "ক্লাস যোগ হয়েছে।"
            )
            if (success) setEditing(undefined)
          }}
        />
      ) : null}
      <div className="overflow-x-auto rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest">
        <table className="w-full min-w-[650px] text-left text-xs">
          <thead className="bg-admin-surface-container-low text-admin-outline">
            <tr>
              <th className="px-3 py-3">ক্লাস</th><th className="px-3 py-3">নথি</th><th className="px-3 py-3">ক্রম</th><th className="px-3 py-3">অবস্থা</th><th className="px-3 py-3 text-right">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-admin-outline-variant/30">
            {classes.map((schoolClass) => (
              <tr key={schoolClass.id}>
                <td className="px-3 py-3"><p className="font-semibold">{schoolClass.nameBn}</p><p className="mt-1 text-admin-outline">{schoolClass.nameEn || schoolClass.slug}</p></td>
                <td className="px-3 py-3">{formatBnNumber(documentCounts.get(schoolClass.id) ?? 0)}</td>
                <td className="px-3 py-3">{formatBnNumber(schoolClass.displayOrder)}</td>
                <td className="px-3 py-3">{schoolClass.isActive ? "সক্রিয়" : "নিষ্ক্রিয়"}</td>
                <td className="px-3 py-3"><div className="flex justify-end gap-1.5">
                  <ActionButton label="সম্পাদনা" onClick={() => setEditing(schoolClass.id)}><Pencil className="size-3.5" aria-hidden="true" /></ActionButton>
                  <ActionButton label={schoolClass.isActive ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন"} disabled={busy} onClick={() => void runMutation(() => setDownloadClassActiveAction(schoolClass.id, !schoolClass.isActive), "ক্লাসের অবস্থা হালনাগাদ হয়েছে।")}><ArrowDownUp className="size-3.5" aria-hidden="true" /></ActionButton>
                  <ActionButton label="মুছুন" disabled={busy} onClick={() => {
                    if (window.confirm("এই ক্লাস মুছবেন? এতে কোনো নথি সংযুক্ত থাকা যাবে না।")) {
                      void runMutation(() => deleteDownloadClassAction(schoolClass.id), "ক্লাস মুছে ফেলা হয়েছে।")
                    }
                  }}><Trash2 className="size-3.5" aria-hidden="true" /></ActionButton>
                </div></td>
              </tr>
            ))}
            {classes.length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-admin-outline">এখনো কোনো ক্লাস যোগ করা হয়নি।</td></tr> : null}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function CategoryForm({
  category,
  busy,
  onCancel,
  onSave,
}: {
  category: DownloadCategoryData | null
  busy: boolean
  onCancel: () => void
  onSave: (input: DownloadCategoryInput) => Promise<void>
}) {
  const [error, setError] = useState("")
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const input: DownloadCategoryInput = {
      nameBn: String(form.get("nameBn") ?? ""),
      nameEn: String(form.get("nameEn") ?? ""),
      descriptionBn: String(form.get("descriptionBn") ?? ""),
      descriptionEn: String(form.get("descriptionEn") ?? ""),
      displayOrder: Number(form.get("displayOrder") ?? 0),
      isActive: form.get("isActive") === "on",
    }
    try {
      await onSave(input)
      setError("")
    } catch (cause) {
      setError(messageOf(cause))
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-3 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-low p-3 sm:grid-cols-2">
      <TextField name="nameBn" label="নাম (বাংলা)" defaultValue={category?.nameBn} required />
      <TextField name="nameEn" label="Name (English)" defaultValue={category?.nameEn ?? ""} />
      <TextAreaField name="descriptionBn" label="বিবরণ (বাংলা)" defaultValue={category?.descriptionBn ?? ""} />
      <TextAreaField name="descriptionEn" label="Description (English)" defaultValue={category?.descriptionEn ?? ""} />
      <TextField name="displayOrder" label="প্রদর্শন ক্রম" type="number" min="0" defaultValue={String(category?.displayOrder ?? 0)} />
      <label className="flex items-center gap-2 self-end pb-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={category?.isActive ?? true} className="size-4 accent-admin-primary" /> সক্রিয়
      </label>
      {error ? <p role="alert" className="text-sm text-admin-error sm:col-span-2">{error}</p> : null}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" className={buttonClass} onClick={onCancel} disabled={busy}>বাতিল</button>
        <button type="submit" className={primaryButtonClass} disabled={busy}>{busy ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ"}</button>
      </div>
    </form>
  )
}

function ClassForm({
  schoolClass,
  busy,
  onCancel,
  onSave,
}: {
  schoolClass: DownloadClassData | null
  busy: boolean
  onCancel: () => void
  onSave: (input: DownloadClassInput) => Promise<void>
}) {
  const [error, setError] = useState("")
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const input: DownloadClassInput = {
      nameBn: String(form.get("nameBn") ?? ""),
      nameEn: String(form.get("nameEn") ?? ""),
      displayOrder: Number(form.get("displayOrder") ?? 0),
      isActive: form.get("isActive") === "on",
    }
    try {
      await onSave(input)
      setError("")
    } catch (cause) {
      setError(messageOf(cause))
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-3 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-low p-3 sm:grid-cols-2">
      <TextField name="nameBn" label="নাম (বাংলা)" defaultValue={schoolClass?.nameBn} required />
      <TextField name="nameEn" label="Name (English)" defaultValue={schoolClass?.nameEn ?? ""} />
      <TextField name="displayOrder" label="প্রদর্শন ক্রম" type="number" min="0" defaultValue={String(schoolClass?.displayOrder ?? 0)} />
      <label className="flex items-center gap-2 self-end pb-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={schoolClass?.isActive ?? true} className="size-4 accent-admin-primary" /> সক্রিয়
      </label>
      {error ? <p role="alert" className="text-sm text-admin-error sm:col-span-2">{error}</p> : null}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" className={buttonClass} onClick={onCancel} disabled={busy}>বাতিল</button>
        <button type="submit" className={primaryButtonClass} disabled={busy}>{busy ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ"}</button>
      </div>
    </form>
  )
}

function TextField({
  name,
  label,
  defaultValue,
  required,
  type = "text",
  min,
}: {
  name: string
  label: string
  defaultValue?: string
  required?: boolean
  type?: string
  min?: string
}) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-medium text-admin-on-surface-variant">
      {label}
      <input
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        required={required}
        min={min}
        className={fieldClass}
      />
    </label>
  )
}

function TextAreaField({
  name,
  label,
  defaultValue,
}: {
  name: string
  label: string
  defaultValue: string
}) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-medium text-admin-on-surface-variant">
      {label}
      <textarea name={name} defaultValue={defaultValue} rows={3} className={fieldClass} />
    </label>
  )
}

function SelectField({
  name,
  label,
  defaultValue,
  required,
  children,
}: {
  name: string
  label: string
  defaultValue: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-medium text-admin-on-surface-variant">
      {label}
      <select name={name} defaultValue={defaultValue} required={required} className={fieldClass}>
        {children}
      </select>
    </label>
  )
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <button type="button" onClick={onClose} aria-label="ডায়ালগ বন্ধ করুন" className="absolute inset-0 cursor-default" />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative z-10 max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-admin-surface-container-lowest p-4 shadow-xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-admin-primary">{title}</h2>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="rounded-md p-1.5 text-admin-outline hover:bg-admin-surface-container-low">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function DocumentDetails({
  document,
  onClose,
}: {
  document: DownloadDocumentData
  onClose: () => void
}) {
  return (
    <Modal title={document.titleBn} onClose={onClose}>
      <div className="flex flex-col gap-3 text-sm text-admin-on-surface">
        {document.titleEn ? <p className="text-admin-outline">{document.titleEn}</p> : null}
        <dl className="grid gap-2 rounded-lg bg-admin-surface-container-low p-3 sm:grid-cols-2">
          <div><dt className="text-xs text-admin-outline">ক্যাটাগরি</dt><dd>{document.category.nameBn}</dd></div>
          <div><dt className="text-xs text-admin-outline">ক্লাস</dt><dd>{document.schoolClass?.nameBn ?? "সব ক্লাস"}</dd></div>
          <div><dt className="text-xs text-admin-outline">ফাইল</dt><dd className="break-all">{document.file.name}</dd></div>
          <div><dt className="text-xs text-admin-outline">ধরন / আকার</dt><dd>{document.file.mimeType} · {formatFileSize(document.file.size)}</dd></div>
          <div><dt className="text-xs text-admin-outline">প্রকাশনার অবস্থা</dt><dd>{document.status === "PUBLISHED" ? "প্রকাশিত" : "খসড়া"}</dd></div>
          <div><dt className="text-xs text-admin-outline">প্রকাশের তারিখ</dt><dd>{document.publishedAt ? formatBnDate(document.publishedAt) : "—"}</dd></div>
        </dl>
        {document.descriptionBn ? <p className="whitespace-pre-line leading-6">{document.descriptionBn}</p> : null}
        {document.descriptionEn ? <p className="whitespace-pre-line leading-6 text-admin-outline">{document.descriptionEn}</p> : null}
        <iframe
          title={`${document.titleBn} ফাইল প্রিভিউ`}
          src={`/api/drive/files/${encodeURIComponent(document.mediaFileId)}/content`}
          className="h-[min(65vh,680px)] w-full rounded-lg border border-admin-outline-variant/50"
        />
        <a
          href={`/api/drive/files/${encodeURIComponent(document.mediaFileId)}/content?download=1`}
          className={`${primaryButtonClass} self-start`}
        >
          <Download className="size-4" aria-hidden="true" /> ফাইল ডাউনলোড
        </a>
      </div>
    </Modal>
  )
}
