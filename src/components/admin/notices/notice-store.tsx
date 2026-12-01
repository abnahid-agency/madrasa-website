"use client"

import { createContext, useCallback, useContext, useMemo, useState } from "react"
import {
  createNoticeAction,
  removeNoticesAction,
  setNoticesPinnedAction,
  setNoticesStatusAction,
  updateNoticeAction,
} from "@/app/admin/notices/actions"
import type { Notice, NoticeInput, NoticeStatus } from "@/lib/mock-data/types"

/**
 * Client data layer for the notice management page.
 *
 * The provider hydrates from the server-rendered list and then performs all
 * CRUD through authenticated server actions, applying successful mutations to
 * local state so the table updates immediately.
 */

type NoticeStoreValue = {
  notices: Notice[]
  /** True while a service call is in flight (used to disable action buttons). */
  busy: boolean
  create: (input: NoticeInput) => Promise<void>
  update: (id: string, input: NoticeInput) => Promise<void>
  remove: (ids: string[]) => Promise<void>
  setStatus: (ids: string[], status: NoticeStatus) => Promise<void>
  setPinned: (ids: string[], pinned: boolean) => Promise<void>
}

const NoticeStoreContext = createContext<NoticeStoreValue | null>(null)

export function useNoticeStore(): NoticeStoreValue {
  const value = useContext(NoticeStoreContext)
  if (!value) throw new Error("useNoticeStore must be used inside <NoticeStoreProvider>")
  return value
}

export function NoticeStoreProvider({
  initialNotices,
  children,
}: {
  initialNotices: Notice[]
  children: React.ReactNode
}) {
  const [notices, setNotices] = useState<Notice[]>(initialNotices)
  const [busyCount, setBusyCount] = useState(0)

  const run = useCallback(async <T,>(operation: () => Promise<T>): Promise<T> => {
    setBusyCount((count) => count + 1)
    try {
      return await operation()
    } finally {
      setBusyCount((count) => count - 1)
    }
  }, [])

  const create = useCallback(
    async (input: NoticeInput) => {
      const created = await run(() => createNoticeAction(input))
      setNotices((current) => [created, ...current])
    },
    [run]
  )

  const update = useCallback(
    async (id: string, input: NoticeInput) => {
      const updated = await run(() => updateNoticeAction(id, input))
      setNotices((current) => current.map((notice) => (notice.id === id ? updated : notice)))
    },
    [run]
  )

  const remove = useCallback(
    async (ids: string[]) => {
      await run(() => removeNoticesAction(ids))
      setNotices((current) => current.filter((notice) => !ids.includes(notice.id)))
    },
    [run]
  )

  const setStatus = useCallback(
    async (ids: string[], status: NoticeStatus) => {
      await run(() => setNoticesStatusAction(ids, status))
      setNotices((current) =>
        current.map((notice) => {
          if (!ids.includes(notice.id)) return notice
          const publishedAt = status === "published" ? new Date().toISOString() : notice.publishedAt
          return { ...notice, status, publishedAt, updatedAt: new Date().toISOString() }
        })
      )
    },
    [run]
  )

  const setPinned = useCallback(
    async (ids: string[], pinned: boolean) => {
      await run(() => setNoticesPinnedAction(ids, pinned))
      setNotices((current) =>
        current.map((notice) => (ids.includes(notice.id) ? { ...notice, pinned } : notice))
      )
    },
    [run]
  )

  const value = useMemo<NoticeStoreValue>(
    () => ({ notices, busy: busyCount > 0, create, update, remove, setStatus, setPinned }),
    [notices, busyCount, create, update, remove, setStatus, setPinned]
  )

  return <NoticeStoreContext.Provider value={value}>{children}</NoticeStoreContext.Provider>
}
