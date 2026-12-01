"use client"

import { useMemo, useState } from "react"
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Eye,
  MoreVertical,
  PencilLine,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  Undo2,
} from "lucide-react"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { CategoryChip } from "@/components/admin/category-chip"
import { StatusPill } from "@/components/admin/status-pill"
import { AttachmentChip } from "@/components/admin/attachment-chip"
import {
  NOTICE_CATEGORIES,
  NOTICE_STATUS_META,
} from "@/lib/mock-data/notice-meta"
import type {
  Notice,
  NoticeCategoryId,
  NoticeInput,
  NoticeStatus,
} from "@/lib/mock-data/types"
import {
  formatBnDate,
  formatBnMonthLabel,
  formatBnNumber,
  monthKeyOf,
  toBnDigits,
} from "@/lib/bn-format"
import { NoticeStoreProvider, useNoticeStore } from "./notice-store"
import { NoticeFormModal } from "./notice-form-modal"
import { NoticeDetailsModal } from "./notice-details-modal"

/**
 * Notice management page (notice.html reference): filter toolbar, bulk-action
 * bar, notice table and pagination — local filters over database records,
 * with mutations handled by server actions.
 */

type Filters = {
  query: string
  category: NoticeCategoryId | "all"
  status: NoticeStatus | "all"
  month: string | "all"
  attachmentType: "all" | "pdf" | "image"
}

const DEFAULT_FILTERS: Filters = {
  query: "",
  category: "all",
  status: "all",
  month: "all",
  attachmentType: "all",
}

const PER_PAGE_OPTIONS = [10, 25, 50] as const

const selectClass =
  "w-full cursor-pointer rounded-lg border-0 bg-admin-surface-container-low px-3 py-2 text-xs font-medium text-admin-on-surface focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none"

const ghostButtonClass =
  "inline-flex items-center gap-1.5 rounded-lg border border-admin-outline-variant bg-admin-surface-container-lowest px-3 py-2 text-xs font-semibold text-admin-on-surface-variant transition-colors hover:bg-admin-surface-container-low hover:text-admin-on-surface disabled:opacity-50"

export function NoticesClient({ initialNotices }: { initialNotices: Notice[] }) {
  return (
    <NoticeStoreProvider initialNotices={initialNotices}>
      <NoticesView />
    </NoticeStoreProvider>
  )
}

function NoticesView() {
  const store = useNoticeStore()
  const { notices, busy } = store

  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState<number>(10)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Notice | null>(null)
  const [viewing, setViewing] = useState<Notice | null>(null)

  /** Available calendar months (for the date filter), newest first. */
  const months = useMemo(() => {
    const keys = new Set(notices.map((notice) => monthKeyOf(notice.publishedAt ?? notice.updatedAt)))
    return [...keys].sort().reverse()
  }, [notices])

  /** Filter + sort: pinned first, then newest activity. */
  const filtered = useMemo(() => {
    const query = filters.query.trim().toLowerCase()
    return notices
      .filter((notice) => {
        if (query && !`${notice.title} ${notice.memoNo}`.toLowerCase().includes(query)) return false
        if (filters.category !== "all" && notice.category !== filters.category) return false
        if (filters.status !== "all" && notice.status !== filters.status) return false
        if (filters.month !== "all" && monthKeyOf(notice.publishedAt ?? notice.updatedAt) !== filters.month)
          return false
        if (
          filters.attachmentType === "pdf" &&
          notice.attachment?.mimeType !== "application/pdf"
        ) return false
        if (
          filters.attachmentType === "image" &&
          !notice.attachment?.mimeType?.startsWith("image/")
        ) return false
        return true
      })
      .sort((a, b) => {
        if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1
        const aDate = new Date(a.publishedAt ?? a.updatedAt).getTime()
        const bDate = new Date(b.publishedAt ?? b.updatedAt).getTime()
        return bDate - aDate
      })
  }, [notices, filters])

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage))
  const safePage = Math.min(page, totalPages)
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage)

  const allPageSelected = pageRows.length > 0 && pageRows.every((notice) => selected.has(notice.id))
  const somePageSelected = pageRows.some((notice) => selected.has(notice.id))

  function updateFilters(patch: Partial<Filters>) {
    setFilters((current) => ({ ...current, ...patch }))
    setPage(1)
    setSelected(new Set())
  }

  function toggleRow(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAllOnPage() {
    setSelected((current) => {
      const next = new Set(current)
      if (allPageSelected) pageRows.forEach((notice) => next.delete(notice.id))
      else pageRows.forEach((notice) => next.add(notice.id))
      return next
    })
  }

  async function handleDelete(ids: string[]) {
    const message =
      ids.length === 1
        ? "নোটিশটি স্থায়ীভাবে মুছে ফেলা হবে। নিশ্চিত?"
        : `${toBnDigits(ids.length)}টি নোটিশ স্থায়ীভাবে মুছে ফেলা হবে। নিশ্চিত?`
    if (!window.confirm(message)) return
    await store.remove(ids)
    setSelected((current) => {
      const next = new Set(current)
      ids.forEach((id) => next.delete(id))
      return next
    })
  }

  async function openEdit(notice: Notice) {
    setEditing(notice)
    setFormOpen(true)
  }

  async function submitForm(input: NoticeInput) {
    if (editing) await store.update(editing.id, input)
    else await store.create(input)
  }

  const hasActiveFilter =
    filters.query !== "" ||
    filters.category !== "all" ||
    filters.status !== "all" ||
    filters.month !== "all" ||
    filters.attachmentType !== "all"

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="নোটিশ ব্যবস্থাপনা"
        description="মাদ্রাসার প্রশাসনিক ও একাডেমিক নোটিশসমূহ তৈরি, সম্পাদনা ও প্রকাশনা পরিচালনা করুন।"
        breadcrumb={[{ label: "ড্যাশবোর্ড", href: "/admin" }, { label: "নোটিশ ব্যবস্থাপনা" }]}
        actions={
          <>
            <button
              type="button"
              onClick={() => updateFilters({ status: filters.status === "archived" ? "all" : "archived" })}
              aria-pressed={filters.status === "archived"}
              className={ghostButtonClass}
            >
              <Archive className="h-4 w-4" aria-hidden />
              আর্কাইভ
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-admin-primary px-4 py-2 text-xs font-semibold text-admin-on-primary shadow-sm transition-colors hover:bg-admin-primary-container"
            >
              <Plus className="h-4 w-4" aria-hidden />
              + নতুন নোটিশ তৈরি করুন
            </button>
          </>
        }
      />

      {/* Unified filter toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-3.5 shadow-xs">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="প্রকাশনার অবস্থা">
          <button
            type="button"
            onClick={() => updateFilters({ status: "all" })}
            aria-pressed={filters.status === "all"}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              filters.status === "all"
                ? "bg-admin-primary text-admin-on-primary"
                : "bg-admin-surface-container-low text-admin-on-surface-variant hover:bg-admin-surface-container"
            }`}
          >
            সব নোটিশ
          </button>
          {(Object.keys(NOTICE_STATUS_META) as NoticeStatus[]).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => updateFilters({ status })}
              aria-pressed={filters.status === status}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                filters.status === status
                  ? "bg-admin-primary text-admin-on-primary"
                  : "bg-admin-surface-container-low text-admin-on-surface-variant hover:bg-admin-surface-container"
              }`}
            >
              {NOTICE_STATUS_META[status].label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 items-center gap-2.5 md:grid-cols-12">
          <div className="relative flex items-center md:col-span-5">
            <Search className="absolute left-3 h-4 w-4 text-admin-outline" aria-hidden />
            <input
              type="text"
              value={filters.query}
              onChange={(event) => updateFilters({ query: event.target.value })}
              placeholder="নোটিশের শিরোনাম বা মেমো নম্বর দিয়ে খুঁজুন…"
              className="w-full rounded-lg border-0 bg-admin-surface-container-low py-2 pr-3 pl-9 text-xs text-admin-on-surface placeholder:text-admin-outline focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none md:col-span-5"
              aria-label="শিরোনাম দিয়ে নোটিশ খুঁজুন"
            />
          </div>
          <select
            value={filters.category}
            onChange={(event) => updateFilters({ category: event.target.value as Filters["category"] })}
            className={`md:col-span-3 ${selectClass}`}
            aria-label="বিভাগ ফিল্টার"
          >
            <option value="all">সকল বিভাগ</option>
            {NOTICE_CATEGORIES.map((category) => (
              <option key={category.id} value={category.id}>
                {category.label}
              </option>
            ))}
          </select>
          <select
            value={filters.month}
            onChange={(event) => updateFilters({ month: event.target.value as Filters["month"] })}
            className={`md:col-span-2 ${selectClass}`}
            aria-label="মাস ফিল্টার"
          >
            <option value="all">সকল মাস</option>
            {months.map((month) => (
              <option key={month} value={month}>
                {formatBnMonthLabel(month)}
              </option>
            ))}
          </select>
          <select
            value={filters.attachmentType}
            onChange={(event) =>
              updateFilters({ attachmentType: event.target.value as Filters["attachmentType"] })
            }
            className={`md:col-span-2 ${selectClass}`}
            aria-label="সংযুক্তির ধরন"
          >
            <option value="all">সব সংযুক্তি</option>
            <option value="pdf">PDF</option>
            <option value="image">ছবি</option>
          </select>
        </div>
        {hasActiveFilter ? (
          <div className="flex items-center justify-between gap-2">
            <p className="text-label-md text-admin-outline">
              {formatBnNumber(filtered.length)}টি নোটিশ পাওয়া গেছে
            </p>
            <button type="button" onClick={() => updateFilters(DEFAULT_FILTERS)} className={ghostButtonClass}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              ফিল্টার রিসেট
            </button>
          </div>
        ) : null}
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-admin-secondary/40 bg-admin-secondary-container/60 px-3.5 py-2.5">
          <p className="text-xs font-semibold text-admin-on-secondary-container">
            {toBnDigits(selected.size)}টি নোটিশ নির্বাচিত
          </p>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                store.setPinned([...selected], true)
                setSelected(new Set())
              }}
              className={ghostButtonClass}
            >
              <Pin className="h-3.5 w-3.5" aria-hidden />
              পিন করুন
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                store.setStatus([...selected], "published")
                setSelected(new Set())
              }}
              className={ghostButtonClass}
            >
              <Send className="h-3.5 w-3.5" aria-hidden />
              প্রকাশ করুন
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                store.setStatus([...selected], "archived")
                setSelected(new Set())
              }}
              className={ghostButtonClass}
            >
              <Archive className="h-3.5 w-3.5" aria-hidden />
              আর্কাইভ করুন
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDelete([...selected])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              মুছে ফেলুন
            </button>
            <button type="button" onClick={() => setSelected(new Set())} className={ghostButtonClass}>
              বাতিল
            </button>
          </div>
        </div>
      ) : null}

      {/* Notice table */}
      <div className="rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left">
            <thead>
              <tr className="border-b border-admin-outline-variant/70 bg-admin-surface-container-low/60">
                <th className="w-10 px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    ref={(node) => {
                      if (node) node.indeterminate = !allPageSelected && somePageSelected
                    }}
                    onChange={toggleAllOnPage}
                    aria-label="এই পৃষ্ঠার সব নির্বাচন করুন"
                    className="h-4 w-4 accent-[#004132]"
                  />
                </th>
                <th className="px-3 py-2.5 text-label-md font-semibold text-admin-on-surface-variant">নোটিশ</th>
                <th className="px-3 py-2.5 text-label-md font-semibold text-admin-on-surface-variant">বিভাগ</th>
                <th className="px-3 py-2.5 text-label-md font-semibold text-admin-on-surface-variant">
                  প্রকাশের তারিখ
                </th>
                <th className="px-3 py-2.5 text-label-md font-semibold text-admin-on-surface-variant">স্ট্যাটাস</th>
                <th className="px-3 py-2.5 text-right text-label-md font-semibold text-admin-on-surface-variant">
                  অ্যাকশন
                </th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((notice) => (
                <tr
                  key={notice.id}
                  className="border-b border-admin-outline-variant/40 transition-colors last:border-0 hover:bg-admin-surface-container-low/50"
                >
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={selected.has(notice.id)}
                      onChange={() => toggleRow(notice.id)}
                      aria-label={`${notice.title} নির্বাচন করুন`}
                      className="h-4 w-4 accent-[#004132]"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex max-w-md flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-label-md tabular-nums text-admin-outline">{notice.memoNo}</span>
                        {notice.pinned ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-admin-tertiary-fixed px-2 py-0.5 text-label-sm text-admin-on-tertiary-fixed">
                            <Pin className="h-3 w-3" aria-hidden />
                            পিনড
                          </span>
                        ) : null}
                      </div>
                      <p className="text-body-sm font-semibold leading-snug text-admin-on-surface">
                        {notice.title}
                      </p>
                      {notice.attachment ? <AttachmentChip attachment={notice.attachment} /> : null}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <CategoryChip category={notice.category} />
                  </td>
                  <td className="px-3 py-3 text-body-sm tabular-nums text-admin-on-surface-variant">
                    {notice.publishedAt ? formatBnDate(notice.publishedAt) : "—"}
                  </td>
                  <td className="px-3 py-3">
                    <StatusPill status={notice.status} />
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setViewing(notice)}
                        aria-label="বিস্তারিত দেখুন"
                        className="rounded-lg p-1.5 text-admin-outline transition-colors hover:bg-admin-surface-container hover:text-admin-on-surface"
                      >
                        <Eye className="h-4 w-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(notice)}
                        aria-label="সম্পাদনা করুন"
                        className="rounded-lg p-1.5 text-admin-outline transition-colors hover:bg-admin-surface-container hover:text-admin-on-surface"
                      >
                        <PencilLine className="h-4 w-4" aria-hidden />
                      </button>
                      <RowMenu
                        notice={notice}
                        busy={busy}
                        onTogglePin={() => {
                          store.setPinned([notice.id], !notice.pinned)
                        }}
                        onTogglePublish={() => {
                          store.setStatus([notice.id], notice.status === "published" ? "draft" : "published")
                        }}
                        onArchive={() => {
                          store.setStatus([notice.id], "archived")
                        }}
                        onRestore={() => {
                          store.setStatus([notice.id], "draft")
                        }}
                        onDelete={() => handleDelete([notice.id])}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pageRows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <p className="text-body-md font-medium text-admin-on-surface-variant">কোনো নোটিশ পাওয়া যায়নি</p>
            <p className="text-label-md text-admin-outline">
              অনুসন্ধান বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।
            </p>
            {hasActiveFilter ? (
              <button type="button" onClick={() => updateFilters(DEFAULT_FILTERS)} className={`${ghostButtonClass} mt-1`}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                ফিল্টার রিসেট
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Pagination footer */}
        {filtered.length > 0 ? (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-admin-outline-variant/60 px-3.5 py-3 sm:flex-row">
            <p className="text-label-md text-admin-outline tabular-nums">
              মোট {formatBnNumber(filtered.length)}টি নোটিশের মধ্যে{" "}
              {formatBnNumber((safePage - 1) * perPage + 1)}-
              {formatBnNumber((safePage - 1) * perPage + pageRows.length)} প্রদর্শিত হচ্ছে
            </p>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-label-md text-admin-outline">
                প্রতি পৃষ্ঠায়
                <select
                  value={perPage}
                  onChange={(event) => {
                    setPerPage(Number(event.target.value))
                    setPage(1)
                  }}
                  className={`${selectClass} w-auto py-1.5`}
                >
                  {PER_PAGE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {toBnDigits(option)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage(safePage - 1)}
                  aria-label="পূর্ববর্তী পৃষ্ঠা"
                  className={ghostButtonClass}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden />
                </button>
                {paginationPages(safePage, totalPages).map((item, index) =>
                  item === "…" ? (
                    <span key={`ellipsis-${index}`} className="px-1 text-label-md text-admin-outline">
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPage(item)}
                      aria-current={item === safePage ? "page" : undefined}
                      className={`min-w-8 rounded-lg px-2 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                        item === safePage
                          ? "bg-admin-primary text-admin-on-primary"
                          : "text-admin-on-surface-variant hover:bg-admin-surface-container-low"
                      }`}
                    >
                      {toBnDigits(item)}
                    </button>
                  )
                )}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage(safePage + 1)}
                  aria-label="পরবর্তী পৃষ্ঠা"
                  className={ghostButtonClass}
                >
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Modals */}
      {formOpen ? (
        <NoticeFormModal editing={editing} onClose={() => setFormOpen(false)} onSubmit={submitForm} />
      ) : null}
      {viewing ? <NoticeDetailsModal notice={viewing} onClose={() => setViewing(null)} /> : null}
    </div>
  )
}

/** Row overflow menu: pin/unpin, publish/unpublish, archive/restore, delete. */
function RowMenu({
  notice,
  busy,
  onTogglePin,
  onTogglePublish,
  onArchive,
  onRestore,
  onDelete,
}: {
  notice: Notice
  busy: boolean
  onTogglePin: () => void
  onTogglePublish: () => void
  onArchive: () => void
  onRestore: () => void
  onDelete: () => void
}) {
  const [open, setOpen] = useState(false)

  function run(action: () => void) {
    setOpen(false)
    action()
  }

  const menuButtonClass =
    "flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-admin-on-surface-variant transition-colors hover:bg-admin-surface-container-low hover:text-admin-on-surface"

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label="আরও অ্যাকশন"
        aria-expanded={open}
        className="rounded-lg p-1.5 text-admin-outline transition-colors hover:bg-admin-surface-container hover:text-admin-on-surface"
      >
        <MoreVertical className="h-4 w-4" aria-hidden />
      </button>
      {open ? (
        <>
          <button type="button" aria-label="মেনু বন্ধ" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-1 w-44 overflow-hidden rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest py-1 shadow-lg">
            <button type="button" disabled={busy} className={menuButtonClass} onClick={() => run(onTogglePin)}>
              {notice.pinned ? <PinOff className="h-3.5 w-3.5" aria-hidden /> : <Pin className="h-3.5 w-3.5" aria-hidden />}
              {notice.pinned ? "আনপিন করুন" : "পিন করুন"}
            </button>
            <button type="button" disabled={busy} className={menuButtonClass} onClick={() => run(onTogglePublish)}>
              {notice.status === "published" ? (
                <>
                  <Undo2 className="h-3.5 w-3.5" aria-hidden />
                  আনপাবলিশ (খসড়া)
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" aria-hidden />
                  প্রকাশ করুন
                </>
              )}
            </button>
            {notice.status !== "archived" ? (
              <button type="button" disabled={busy} className={menuButtonClass} onClick={() => run(onArchive)}>
                <Archive className="h-3.5 w-3.5" aria-hidden />
                আর্কাইভ করুন
              </button>
            ) : (
              <button type="button" disabled={busy} className={menuButtonClass} onClick={() => run(onRestore)}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                আর্কাইভ থেকে ফেরত
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
              onClick={() => run(onDelete)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              মুছে ফেলুন
            </button>
          </div>
        </>
      ) : null}
    </div>
  )
}

/** Compact pagination window: 1 … around-current … total. */
function paginationPages(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const pages: (number | "…")[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push("…")
  for (let page = start; page <= end; page += 1) pages.push(page)
  if (end < total - 1) pages.push("…")
  pages.push(total)
  return pages
}
