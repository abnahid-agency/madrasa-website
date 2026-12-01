import { createHmac, timingSafeEqual } from "node:crypto"
import { isDriveCategoryId, type DriveCategoryId } from "./drive/categories"

/**
 * Teacher accounts for the scoped teacher dashboard.
 *
 * The project has no database-backed user table yet, so teacher identities are
 * provisioned through the `TEACHER_ACCOUNTS` environment variable. Each
 * account carries its own access code and the exact Drive categories it may
 * use. This is intentionally NOT "all teachers can see everything".
 *
 * This module is imported by the request proxy, so it must not use
 * `server-only` or Next.js request APIs. It is still only executed on the
 * server; the values never enter a client bundle.
 */

export const TEACHER_COOKIE = "ghdm-teacher"
export const TEACHER_SESSION_HOURS = 8

export type TeacherAccount = {
  id: string
  name: string
  accessCode: string
  allowedCategories: DriveCategoryId[]
}

export type PublicTeacherAccount = Omit<TeacherAccount, "accessCode">

/** Categories a teacher may ever be granted. Institutional-wide folders such
 * as Notices, Administration, Events and Gallery are deliberately excluded. */
export const TEACHER_GRANTABLE_CATEGORIES: readonly DriveCategoryId[] = [
  "teachers.profiles",
  "teachers.documents",
  "academic.syllabus",
  "academic.class-routines",
  "academic.exam-routines",
  "results",
  "downloads",
]

function parseAccounts(): TeacherAccount[] {
  const raw = process.env.TEACHER_ACCOUNTS?.trim()
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((entry) => {
        if (!entry || typeof entry !== "object") return null
        const value = entry as Record<string, unknown>
        const id = typeof value.id === "string" ? value.id.trim() : ""
        const name = typeof value.name === "string" ? value.name.trim() : ""
        const accessCode = typeof value.accessCode === "string" ? value.accessCode : ""
        const categories = Array.isArray(value.allowedCategories)
          ? value.allowedCategories.filter(
              (category): category is DriveCategoryId =>
                typeof category === "string" &&
                isDriveCategoryId(category) &&
                TEACHER_GRANTABLE_CATEGORIES.includes(category)
            )
          : []
        if (!id || !name || accessCode.length < 8 || categories.length === 0) return null
        return { id, name, accessCode, allowedCategories: [...new Set(categories)] }
      })
      .filter((account): account is TeacherAccount => account !== null)
  } catch {
    return []
  }
}

export function getTeacherAccounts(): TeacherAccount[] {
  return parseAccounts()
}

export function getPublicTeacherAccounts(): PublicTeacherAccount[] {
  return parseAccounts().map((account) => ({
    id: account.id,
    name: account.name,
    allowedCategories: account.allowedCategories,
  }))
}

export function findTeacherById(id: string): TeacherAccount | null {
  return parseAccounts().find((account) => account.id === id) ?? null
}

export function verifyTeacherAccessCode(code: string): TeacherAccount | null {
  const candidate = Buffer.from(code)
  for (const account of parseAccounts()) {
    const expected = Buffer.from(account.accessCode)
    if (candidate.length === expected.length && timingSafeEqual(candidate, expected)) {
      return account
    }
  }
  return null
}

function signingSecret(): string | null {
  return (
    process.env.TEACHER_COOKIE_SECRET?.trim() ||
    process.env.DRIVE_TOKEN_ENCRYPTION_KEY?.trim() ||
    null
  )
}

/** Create an HMAC-signed, expiring teacher session token. */
export function createTeacherToken(teacherId: string): string {
  const secret = signingSecret()
  if (!secret) throw new Error("Teacher session secret is not configured")
  const payload = Buffer.from(
    JSON.stringify({
      sub: teacherId,
      exp: Date.now() + TEACHER_SESSION_HOURS * 60 * 60 * 1000,
    })
  ).toString("base64url")
  const signature = createHmac("sha256", secret).update(payload).digest("base64url")
  return `${payload}.${signature}`
}

/** Validate a teacher token and return the matching account (or null). */
export function verifyTeacherToken(token: string): TeacherAccount | null {
  const secret = signingSecret()
  if (!secret) return null
  const [payload, signature] = token.split(".")
  if (!payload || !signature) return null

  const expected = createHmac("sha256", secret).update(payload).digest("base64url")
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      sub?: unknown
      exp?: unknown
    }
    if (typeof data.sub !== "string" || typeof data.exp !== "number") return null
    if (data.exp < Date.now()) return null
    return findTeacherById(data.sub)
  } catch {
    return null
  }
}

export function getTeacherAuthSummary() {
  const accounts = parseAccounts()
  const missing: string[] = []
  if (!process.env.TEACHER_ACCOUNTS?.trim()) missing.push("TEACHER_ACCOUNTS")
  if (accounts.length === 0 && process.env.TEACHER_ACCOUNTS?.trim()) {
    missing.push("TEACHER_ACCOUNTS (no valid accounts found)")
  }
  if (!signingSecret()) missing.push("TEACHER_COOKIE_SECRET (or DRIVE_TOKEN_ENCRYPTION_KEY)")
  return { configured: missing.length === 0, accountCount: accounts.length, missing }
}
