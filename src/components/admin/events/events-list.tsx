"use client"

import Image from "next/image"
import Link from "next/link"
import { CalendarDays, ExternalLink, Pencil, Trash2 } from "lucide-react"
import { useActionState } from "react"
import { useLanguage } from "@/components/language-provider"
import { deleteEventAction } from "@/app/admin/events/actions"
import type { Event } from "@/lib/events/types"

function EventDate({ value }: { value: string }) {
  const { lang } = useLanguage()
  const date = new Date(value)
  return <time dateTime={value}>{new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { dateStyle: "medium" }).format(date)}</time>
}

function StatusBadge({ status }: { status: Event["status"] }) {
  const label = status === "PUBLISHED" ? "প্রকাশিত" : status === "ARCHIVED" ? "আর্কাইভ" : "খসড়া"
  const colors = status === "PUBLISHED"
    ? "bg-emerald-100 text-emerald-800"
    : status === "ARCHIVED"
      ? "bg-amber-100 text-amber-800"
      : "bg-slate-100 text-slate-700"
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${colors}`}>{label}</span>
}

function DeleteEventButton({ event }: { event: Event }) {
  const action = deleteEventAction.bind(null, event.id)
  const [state, formAction, pending] = useActionState(action, { error: null })
  return (
    <form action={formAction} className="relative" onSubmit={(submitEvent) => {
      if (!window.confirm(`“${event.titleBn}” ইভেন্টটি মুছে ফেলবেন? এই কাজটি ফিরিয়ে নেওয়া যাবে না।`)) {
        submitEvent.preventDefault()
      }
    }}>
      <button type="submit" disabled={pending} className="rounded-md p-2 text-red-700 hover:bg-red-50 disabled:opacity-50" aria-label={`${event.titleBn} মুছুন`}>
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
      {state.error ? <span role="alert" className="absolute z-10 rounded bg-red-50 px-2 py-1 text-xs text-red-800">{state.error}</span> : null}
    </form>
  )
}

function EventActions({ event }: { event: Event }) {
  return (
    <div className="flex items-center gap-1">
      <Link href={`/posts/${encodeURIComponent(event.slug)}?preview=1`} target="_blank" rel="noreferrer" className="rounded-md p-2 text-admin-on-surface-variant hover:bg-admin-surface-container" aria-label={`${event.titleBn} প্রিভিউ`}>
        <ExternalLink className="size-4" aria-hidden="true" />
      </Link>
      <Link href={`/admin/events/${encodeURIComponent(event.id)}`} className="rounded-md p-2 text-admin-on-surface-variant hover:bg-admin-surface-container" aria-label={`${event.titleBn} সম্পাদনা`}>
        <Pencil className="size-4" aria-hidden="true" />
      </Link>
      <DeleteEventButton event={event} />
    </div>
  )
}

function Cover({ event }: { event: Event }) {
  return event.coverImageUrl ? (
    <Image
      src={event.coverImageThumbnailUrl || event.coverImageUrl}
      alt={event.coverImageAltBn || "কভার ইমেজ"}
      width={64}
      height={48}
      unoptimized
      className="size-12 rounded-md object-cover"
    />
  ) : (
    <span className="grid size-12 place-items-center rounded-md bg-admin-surface-container text-admin-outline" aria-label="কভার ইমেজ নেই">
      <CalendarDays className="size-5" aria-hidden="true" />
    </span>
  )
}

export function EventsList({
  events,
  page,
  pageSize,
  total,
  query,
  status,
  sort,
}: {
  events: Event[]
  page: number
  pageSize: number
  total: number
  query: string
  status: string
  sort: string
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const pageHref = (nextPage: number) => {
    const params = new URLSearchParams()
    if (query) params.set("q", query)
    if (status !== "ALL") params.set("status", status)
    if (sort !== "desc") params.set("sort", sort)
    params.set("page", String(nextPage))
    return `/admin/events?${params}`
  }

  return (
    <div className="flex flex-col gap-4">
      <form method="get" className="grid gap-2 rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-3 sm:grid-cols-[minmax(12rem,1fr)_auto_auto_auto]">
        <input name="q" defaultValue={query} placeholder="শিরোনাম বা স্লাগ খুঁজুন" className="min-w-0 rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm" aria-label="শিরোনাম বা স্লাগ অনুসন্ধান" />
        <select name="status" defaultValue={status} className="rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm" aria-label="স্ট্যাটাস ফিল্টার">
          <option value="ALL">সব স্ট্যাটাস</option>
          <option value="PUBLISHED">প্রকাশিত</option>
          <option value="DRAFT">খসড়া</option>
          <option value="ARCHIVED">আর্কাইভ</option>
        </select>
        <select name="sort" defaultValue={sort} className="rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm" aria-label="তারিখ অনুযায়ী সাজান">
          <option value="desc">নতুন তারিখ আগে</option>
          <option value="asc">পুরোনো তারিখ আগে</option>
        </select>
        <button type="submit" className="rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-admin-on-primary">ফিল্টার</button>
      </form>

      {events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-admin-outline-variant bg-admin-surface-container-lowest px-5 py-12 text-center">
          <p className="font-semibold text-admin-on-surface">কোনো ইভেন্ট পাওয়া যায়নি</p>
          <p className="mt-1 text-sm text-admin-on-surface-variant">অনুসন্ধান বা ফিল্টার পরিবর্তন করুন, অথবা একটি নতুন ইভেন্ট তৈরি করুন।</p>
          <Link href="/admin/events/new" className="mt-4 inline-flex rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-admin-on-primary">নতুন ইভেন্ট তৈরি করুন</Link>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest sm:block">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-admin-surface-container-low text-xs text-admin-on-surface-variant">
                <tr>
                  <th className="px-4 py-3 font-semibold">কভার</th>
                  <th className="px-4 py-3 font-semibold">ইভেন্ট</th>
                  <th className="px-4 py-3 font-semibold">তারিখ</th>
                  <th className="px-4 py-3 font-semibold">স্থান</th>
                  <th className="px-4 py-3 font-semibold">স্লাগ</th>
                  <th className="px-4 py-3 font-semibold">স্ট্যাটাস</th>
                  <th className="px-4 py-3 text-right font-semibold">ক্রিয়াকলাপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-admin-outline-variant/60">
                {events.map((event) => (
                  <tr key={event.id} className="align-middle">
                    <td className="px-4 py-3"><Cover event={event} /></td>
                    <td className="max-w-56 px-4 py-3">
                      <p className="truncate font-semibold text-admin-on-surface">{event.titleBn}</p>
                      <p className="truncate text-xs text-admin-on-surface-variant">{event.titleEn}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3"><EventDate value={event.eventDate} /></td>
                    <td className="max-w-40 truncate px-4 py-3">{event.locationBn || event.locationEn || "—"}</td>
                    <td className="max-w-40 truncate px-4 py-3 font-mono text-xs">{event.slug}</td>
                    <td className="px-4 py-3"><StatusBadge status={event.status} /></td>
                    <td className="px-4 py-3"><div className="flex justify-end"><EventActions event={event} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 sm:hidden">
            {events.map((event) => (
              <article key={event.id} className="rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-3">
                <div className="flex gap-3">
                  <Cover event={event} />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold text-admin-on-surface">{event.titleBn}</h2>
                    <p className="truncate text-xs text-admin-on-surface-variant">{event.titleEn}</p>
                  </div>
                  <StatusBadge status={event.status} />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-admin-on-surface-variant">
                  <span><EventDate value={event.eventDate} /></span>
                  <span className="truncate">{event.locationBn || event.locationEn || "—"}</span>
                  <code className="col-span-2 truncate">{event.slug}</code>
                </div>
                <div className="mt-2 flex justify-end border-t border-admin-outline-variant/60 pt-1"><EventActions event={event} /></div>
              </article>
            ))}
          </div>
        </>
      )}

      <div className="flex flex-col gap-2 text-sm text-admin-on-surface-variant sm:flex-row sm:items-center sm:justify-between">
        <span>{total ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} / ${total}` : "০টি ইভেন্ট"}</span>
        <nav aria-label="ইভেন্ট পৃষ্ঠা" className="flex items-center gap-2">
          <Link aria-disabled={page <= 1} className={`rounded-md border border-admin-outline-variant px-3 py-1.5 ${page <= 1 ? "pointer-events-none opacity-50" : "hover:bg-admin-surface-container"}`} href={pageHref(Math.max(1, page - 1))}>আগে</Link>
          <span>{page} / {pageCount}</span>
          <Link aria-disabled={page >= pageCount} className={`rounded-md border border-admin-outline-variant px-3 py-1.5 ${page >= pageCount ? "pointer-events-none opacity-50" : "hover:bg-admin-surface-container"}`} href={pageHref(Math.min(pageCount, page + 1))}>পরে</Link>
        </nav>
      </div>
    </div>
  )
}
