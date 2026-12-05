"use client"

import { useEffect, useState } from "react"
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Eye,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Pencil,
  Quote,
  X,
} from "lucide-react"
import { formatFileSize } from "@/lib/drive/categories"
import { EditorContent, useEditor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import TextAlign from "@tiptap/extension-text-align"
import {
  DriveFileAttachmentPicker,
  type DriveFileSelection,
} from "@/components/admin/drive-file-attachment-picker"
import { NOTICE_ATTACHMENT_MIME_TYPES } from "@/lib/drive/categories"
import { NOTICE_CATEGORIES } from "@/lib/mock-data/notice-meta"
import type {
  Notice,
  NoticeInput,
  NoticeLanguage,
  NoticeStatus,
} from "@/lib/mock-data/types"

const STATUS_OPTIONS: { value: NoticeStatus; label: string }[] = [
  { value: "draft", label: "খসড়া" },
  { value: "scheduled", label: "নির্ধারিত" },
  { value: "published", label: "প্রকাশিত" },
  { value: "archived", label: "আর্কাইভ" },
]

const LANGUAGES: { value: NoticeLanguage; label: string }[] = [
  { value: "bn", label: "বাংলা" },
  { value: "en", label: "English" },
  { value: "both", label: "বাংলা ও English" },
]

function toLocalInputValue(iso?: string): string {
  if (!iso) return ""
  const date = new Date(iso)
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`
}

function toInput(notice?: Notice | null): NoticeInput {
  if (!notice) {
    return {
      title: "",
      titleEn: "",
      memoNo: "",
      language: "bn",
      summary: "",
      category: "academic",
      status: "draft",
      pinned: false,
      publishedAt: "",
      body: "",
      attachmentFileId: null,
      attachmentName: "",
      attachmentSize: "",
    }
  }
  return {
    title: notice.title,
    titleEn: notice.titleEn ?? "",
    memoNo: notice.memoNo,
    language: notice.language,
    summary: notice.summary ?? "",
    category: notice.category,
    status: notice.status,
    pinned: notice.pinned ?? false,
    publishedAt: toLocalInputValue(notice.publishedAt),
    body: notice.body,
    attachmentFileId: notice.attachment?.fileId ?? null,
    attachmentName: notice.attachment?.name ?? "",
    attachmentSize: notice.attachment?.sizeLabel ?? "",
  }
}

const inputClass =
  "mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2.5 text-sm text-admin-on-surface placeholder:text-admin-outline focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none"

const toolbarButtonClass =
  "rounded-md p-2 text-admin-on-surface-variant transition-colors hover:bg-admin-surface-container disabled:opacity-40"

function asAttachmentChoice(notice?: Notice | null): DriveFileSelection | null {
  const attachment = notice?.attachment
  if (!attachment?.fileId) return null
  return {
    id: attachment.fileId,
    name: attachment.name,
    title: attachment.name,
    mimeType: attachment.mimeType ?? "application/pdf",
    size: null,
  }
}

export function NoticeFormModal({
  editing,
  onClose,
  onSubmit,
}: {
  editing?: Notice | null
  onClose: () => void
  onSubmit: (input: NoticeInput) => Promise<void>
}) {
  const [form, setForm] = useState<NoticeInput>(() => toInput(editing))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [attachment, setAttachment] = useState<DriveFileSelection | null>(() =>
    asAttachmentChoice(editing)
  )
  const [showPreview, setShowPreview] = useState(false)

  const editor = useEditor({
    extensions: [
      StarterKit,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content: form.body || "<p></p>",
    immediatelyRender: false,
    onUpdate: ({ editor: currentEditor }) => {
      setForm((current) => ({ ...current, body: currentEditor.getHTML() }))
    },
  })

  useEffect(() => {
    editor?.setEditable(!showPreview)
  }, [editor, showPreview])

  function set<K extends keyof NoticeInput>(key: K, value: NoticeInput[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function selectAttachment(file: DriveFileSelection | null) {
    setAttachment(file)
    set("attachmentFileId", file?.id ?? null)
    set("attachmentName", file?.name ?? "")
    set("attachmentSize", file ? formatFileSize(file.size) : "")
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.title.trim() || !form.memoNo.trim()) {
      setError("শিরোনাম ও মেমো নম্বর অবশ্যই দিতে হবে।")
      return
    }
    if (form.status === "scheduled" && !form.publishedAt) {
      setError("নির্ধারিত নোটিশের প্রকাশের তারিখ ও সময় দিন।")
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSubmit({
        ...form,
        title: form.title.trim(),
        memoNo: form.memoNo.trim(),
        publishedAt: form.publishedAt
          ? new Date(form.publishedAt).toISOString()
          : "",
      })
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "নোটিশ সংরক্ষণ করা যায়নি।")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={editing ? "নোটিশ সম্পাদনা" : "নতুন নোটিশ"}
    >
      <button
        type="button"
        aria-label="বন্ধ করুন"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />
      <div className="relative max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-t-2xl bg-admin-surface-container-lowest shadow-xl sm:rounded-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-admin-outline-variant/60 bg-admin-surface-container-lowest px-5 py-4">
          <div>
            <h2 className="font-display text-headline-sm text-admin-primary">
              {editing ? "নোটিশ সম্পাদনা করুন" : "নতুন নোটিশ তৈরি করুন"}
            </h2>
            <p className="mt-1 text-xs text-admin-outline">তথ্য, বিষয়বস্তু ও প্রকাশনা সেটিংস</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="rounded-lg p-2 text-admin-outline hover:bg-admin-surface-container-low hover:text-admin-on-surface"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 px-5 py-5">
          <section aria-labelledby="notice-basic-heading">
            <h3 id="notice-basic-heading" className="text-sm font-bold text-admin-on-surface">
              মৌলিক তথ্য
            </h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-admin-on-surface sm:col-span-2">
                নোটিশের শিরোনাম *
                <input
                  value={form.title}
                  onChange={(event) => set("title", event.target.value)}
                  className={inputClass}
                  placeholder="নোটিশের পূর্ণ শিরোনাম লিখুন"
                  required
                />
              </label>
              <label className="block text-xs font-medium text-admin-on-surface">
                মেমো নম্বর *
                <input
                  value={form.memoNo}
                  onChange={(event) => set("memoNo", event.target.value)}
                  className={inputClass}
                  placeholder="নং: ঘদা/দাখিল/২৬-০০০"
                  required
                />
              </label>
              <label className="block text-xs font-medium text-admin-on-surface">
                বিভাগ
                <select
                  value={form.category}
                  onChange={(event) =>
                    set("category", event.target.value as NoticeInput["category"])
                  }
                  className={`${inputClass} cursor-pointer`}
                >
                  {NOTICE_CATEGORIES.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-admin-on-surface">
                ভাষা
                <select
                  value={form.language}
                  onChange={(event) => set("language", event.target.value as NoticeLanguage)}
                  className={`${inputClass} cursor-pointer`}
                >
                  {LANGUAGES.map((language) => (
                    <option key={language.value} value={language.value}>
                      {language.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-admin-on-surface sm:col-span-2">
                সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)
                <textarea
                  value={form.summary ?? ""}
                  onChange={(event) => set("summary", event.target.value)}
                  rows={2}
                  className={inputClass}
                  placeholder="তালিকা বা প্রিভিউতে দেখানোর সংক্ষিপ্ত পরিচিতি"
                />
              </label>
              <label className="block text-xs font-medium text-admin-on-surface sm:col-span-2">
                English title (ঐচ্ছিক)
                <input
                  value={form.titleEn ?? ""}
                  onChange={(event) => set("titleEn", event.target.value)}
                  className={inputClass}
                  placeholder="Optional English title"
                />
              </label>
            </div>
          </section>

          <section aria-labelledby="notice-content-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 id="notice-content-heading" className="text-sm font-bold text-admin-on-surface">
                  নোটিশের বিষয়বস্তু
                </h3>
                <p className="mt-1 text-xs text-admin-outline">
                  দীর্ঘ নির্দেশনা লিখুন এবং প্রকাশের আগে বিন্যাস দেখে নিন।
                </p>
              </div>
              <div className="flex rounded-lg border border-admin-outline-variant p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowPreview(false)
                    editor?.commands.focus()
                  }}
                  className={`${toolbarButtonClass} inline-flex items-center gap-1 px-2 text-xs`}
                  aria-pressed={!showPreview}
                  title="সম্পাদনা"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                  লিখুন
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreview(true)}
                  className={`${toolbarButtonClass} inline-flex items-center gap-1 px-2 text-xs`}
                  aria-pressed={showPreview}
                  title="প্রিভিউ"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden />
                  প্রিভিউ
                </button>
              </div>
            </div>

            <div className="mt-3 overflow-hidden rounded-xl border border-admin-outline-variant">
              {editor && !showPreview ? (
                <div className="flex flex-wrap gap-0.5 border-b border-admin-outline-variant bg-admin-surface-container-low p-1.5">
                  <button type="button" className={toolbarButtonClass} onClick={() => editor.chain().focus().toggleBold().run()} aria-label="গাঢ়" aria-pressed={editor.isActive("bold")}><Bold className="h-4 w-4" aria-hidden /></button>
                  <button type="button" className={toolbarButtonClass} onClick={() => editor.chain().focus().toggleItalic().run()} aria-label="ইটালিক" aria-pressed={editor.isActive("italic")}><Italic className="h-4 w-4" aria-hidden /></button>
                  <span className="mx-1 my-1 w-px bg-admin-outline-variant" />
                  <button type="button" className={toolbarButtonClass} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} aria-label="শিরোনাম ১" aria-pressed={editor.isActive("heading", { level: 1 })}><Heading1 className="h-4 w-4" aria-hidden /></button>
                  <button type="button" className={toolbarButtonClass} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} aria-label="শিরোনাম ২" aria-pressed={editor.isActive("heading", { level: 2 })}><Heading2 className="h-4 w-4" aria-hidden /></button>
                  <button type="button" className={toolbarButtonClass} onClick={() => editor.chain().focus().toggleBulletList().run()} aria-label="বুলেট তালিকা" aria-pressed={editor.isActive("bulletList")}><List className="h-4 w-4" aria-hidden /></button>
                  <button type="button" className={toolbarButtonClass} onClick={() => editor.chain().focus().toggleOrderedList().run()} aria-label="ক্রমিক তালিকা" aria-pressed={editor.isActive("orderedList")}><ListOrdered className="h-4 w-4" aria-hidden /></button>
                  <button type="button" className={toolbarButtonClass} onClick={() => editor.chain().focus().toggleBlockquote().run()} aria-label="উদ্ধৃতি" aria-pressed={editor.isActive("blockquote")}><Quote className="h-4 w-4" aria-hidden /></button>
                  <span className="mx-1 my-1 w-px bg-admin-outline-variant" />
                  <button type="button" className={toolbarButtonClass} onClick={() => editor.chain().focus().setTextAlign("left").run()} aria-label="বামদিকে সাজান"><AlignLeft className="h-4 w-4" aria-hidden /></button>
                  <button type="button" className={toolbarButtonClass} onClick={() => editor.chain().focus().setTextAlign("center").run()} aria-label="মাঝখানে সাজান"><AlignCenter className="h-4 w-4" aria-hidden /></button>
                  <button type="button" className={toolbarButtonClass} onClick={() => editor.chain().focus().setTextAlign("right").run()} aria-label="ডানদিকে সাজান"><AlignRight className="h-4 w-4" aria-hidden /></button>
                </div>
              ) : null}
              <div className="notice-rich-content min-h-72 px-4 py-3 text-sm text-admin-on-surface [&_.ProseMirror]:min-h-64 [&_.ProseMirror]:outline-none [&_.ProseMirror_blockquote]:border-l-2 [&_.ProseMirror_blockquote]:border-admin-outline-variant [&_.ProseMirror_blockquote]:pl-3 [&_.ProseMirror_h1]:my-3 [&_.ProseMirror_h1]:text-xl [&_.ProseMirror_h1]:font-bold [&_.ProseMirror_h2]:my-3 [&_.ProseMirror_h2]:text-lg [&_.ProseMirror_h2]:font-semibold [&_.ProseMirror_h3]:my-2 [&_.ProseMirror_h3]:font-semibold [&_.ProseMirror_li]:ml-5 [&_.ProseMirror_ol]:my-2 [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_p]:mb-3 [&_.ProseMirror_ul]:my-2 [&_.ProseMirror_ul]:list-disc">
                {editor ? <EditorContent editor={editor} /> : null}
              </div>
              <p className="border-t border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-[11px] text-admin-outline">
                দীর্ঘ বিষয়বস্তুর জন্য নির্দিষ্ট অক্ষরসীমা নেই।
              </p>
            </div>
          </section>

          <div>
            <DriveFileAttachmentPicker
              category="notices"
              value={attachment}
              onChange={selectAttachment}
              onUploadingChange={setUploading}
              allowedMimeTypes={NOTICE_ATTACHMENT_MIME_TYPES}
            />
            {!attachment && form.attachmentName ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-admin-surface-container-lowest px-3 py-2 text-xs text-admin-outline">
                  <span>
                    পুরোনো সংযুক্তির নাম: {form.attachmentName} — এটি মিডিয়া লাইব্রেরির ফাইল নয়।
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      set("attachmentName", "")
                      set("attachmentSize", "")
                      set("attachmentFileId", null)
                    }}
                    className="font-semibold text-red-700 underline"
                  >
                    সরান
                  </button>
                </div>
            ) : null}
          </div>

          <section aria-labelledby="notice-publication-heading">
            <h3 id="notice-publication-heading" className="text-sm font-bold text-admin-on-surface">
              প্রকাশনা সেটিংস
            </h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-admin-on-surface">
                প্রকাশনার অবস্থা
                <select
                  value={form.status}
                  onChange={(event) => set("status", event.target.value as NoticeStatus)}
                  className={`${inputClass} cursor-pointer`}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-admin-on-surface">
                প্রকাশের তারিখ ও সময়
                <input
                  type="datetime-local"
                  value={form.publishedAt}
                  onChange={(event) => set("publishedAt", event.target.value)}
                  className={`${inputClass} cursor-pointer`}
                />
              </label>
              <label className="flex items-center gap-2 self-center text-xs font-medium text-admin-on-surface sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.pinned}
                  onChange={(event) => set("pinned", event.target.checked)}
                  className="h-4 w-4 accent-[#004132]"
                />
                গুরুত্বপূর্ণ নোটিশ হিসেবে পিন করুন
              </label>
            </div>
          </section>

          {error ? (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}

          <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-admin-outline-variant/60 bg-admin-surface-container-lowest py-3">
            <span className="text-xs text-admin-outline">
              {form.status === "draft" ? "খসড়া হিসেবে সংরক্ষণ করুন" : "নোটিশের অবস্থা সংরক্ষণ করুন"}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-semibold text-admin-on-surface-variant hover:bg-admin-surface-container-low"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="rounded-lg bg-admin-primary px-4 py-2 text-xs font-semibold text-admin-on-primary shadow-sm hover:bg-admin-primary-container disabled:opacity-60"
              >
                {saving ? "সংরক্ষণ হচ্ছে…" : editing ? "পরিবর্তন সংরক্ষণ করুন" : "নোটিশ সংরক্ষণ করুন"}
              </button>
            </div>
          </div>
        </form>

      </div>
    </div>
  )
}
