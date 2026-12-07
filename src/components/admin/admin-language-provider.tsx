"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import type { Language } from "@/lib/i18n"

const STORAGE_KEY = "ghdm-admin-lang"
const listeners = new Set<() => void>()

function subscribe(callback: () => void) {
  listeners.add(callback)
  window.addEventListener("storage", callback)
  return () => {
    listeners.delete(callback)
    window.removeEventListener("storage", callback)
  }
}

function getSnapshot(): Language {
  return window.localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "bn"
}

function getServerSnapshot(): Language {
  return "bn"
}

type AdminLanguageContextValue = {
  lang: Language
  setLang: (lang: Language) => void
}

const AdminLanguageContext = createContext<AdminLanguageContextValue>({
  lang: "bn",
  setLang: () => {},
})

export function AdminLanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((next: Language) => {
    window.localStorage.setItem(STORAGE_KEY, next)
    listeners.forEach((listener) => listener())
  }, [])

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang])
  return <AdminLanguageContext.Provider value={value}>{children}</AdminLanguageContext.Provider>
}

export function useAdminLanguage() {
  return useContext(AdminLanguageContext)
}
