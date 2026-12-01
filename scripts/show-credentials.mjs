#!/usr/bin/env node
/**
 * Prints the sign-in details for the local environment.
 *
 *   npm run credentials            # masked values (safe to show on screen)
 *   npm run credentials -- --show  # full values
 *
 * The values are read from `.env` in the project root — this script contains no
 * secrets itself. See docs/credentials-and-login.md for how each value is
 * obtained or generated.
 */
import { readFileSync } from "node:fs"
import path from "node:path"

const envPath = path.join(process.cwd(), ".env")
const show = process.argv.includes("--show")

let raw
try {
  raw = readFileSync(envPath, "utf8")
} catch {
  console.error("No .env file found in this folder.")
  console.error("Copy the template first:  Copy-Item .env.example .env")
  process.exitCode = 1
  process.exit()
}

/** Minimal .env parser: KEY=value, comments, optional quotes. */
const env = {}
for (const line of raw.split(/\r?\n/)) {
  const trimmed = line.trim()
  if (!trimmed || trimmed.startsWith("#")) continue
  const eq = trimmed.indexOf("=")
  if (eq < 1) continue
  const key = trimmed.slice(0, eq).trim()
  let value = trimmed.slice(eq + 1)
  const inlineComment = value.search(/\s#/)
  if (inlineComment >= 0) value = value.slice(0, inlineComment)
  value = value.trim()
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1)
  }
  env[key] = value
}

const mask = (value) =>
  show || !value ? value : `${value.slice(0, 3)}${"•".repeat(Math.min(10, Math.max(4, value.length - 3)))}`

const mark = (ok) => (ok ? "✓" : "✗")

console.log("")
console.log("Madrasa website — local credentials")
console.log(`Source: ${envPath}`)
console.log(show ? "Mode: FULL VALUES (--show)" : "Mode: masked (re-run with `-- --show` to reveal)")
console.log("")

console.log("ADMIN  http://localhost:3000/login")
const adminRoles = [
  ["সুপার অ্যাডমিন (all areas)", "ADMIN_SECRET"],
  ["কনটেন্ট এডিটর (content)", "ADMIN_EDITOR_SECRET"],
  ["ফলাফল ম্যানেজার (academic)", "ADMIN_RESULTS_SECRET"],
]
for (const [label, key] of adminRoles) {
  const value = env[key] ?? ""
  console.log(`  ${mark(Boolean(value))} ${label.padEnd(30)} ${key.padEnd(20)} ${mask(value) || "(not set)"}`)
}
console.log("")

console.log("TEACHER  http://localhost:3000/teacher/login")
let accounts = []
try {
  const parsed = JSON.parse(env.TEACHER_ACCOUNTS || "[]")
  if (Array.isArray(parsed)) accounts = parsed
} catch {
  console.log("  ✗ TEACHER_ACCOUNTS is not valid JSON — teachers cannot sign in.")
}
if (accounts.length === 0) {
  console.log("  ✗ No teacher accounts provisioned (TEACHER_ACCOUNTS).")
} else {
  for (const account of accounts) {
    const code = typeof account?.accessCode === "string" ? account.accessCode : ""
    const valid = code.length >= 8
    console.log(
      `  ${mark(valid)} ${String(account?.name ?? "?").padEnd(24)} id=${String(account?.id ?? "?").padEnd(12)} code ${mask(code) || "(missing)"}`
    )
    console.log(`      categories: ${(account?.allowedCategories ?? []).join(", ") || "(none)"}`)
  }
}
console.log("")

console.log("GOOGLE DRIVE  http://localhost:3000/admin/media")
const hasId = Boolean(env.GOOGLE_CLIENT_ID)
const hasSecret = Boolean(env.GOOGLE_CLIENT_SECRET)
const key = env.DRIVE_TOKEN_ENCRYPTION_KEY ?? ""
const keyBytes = key ? Buffer.from(key, "base64").length : 0
console.log(`  ${mark(hasId)} GOOGLE_CLIENT_ID           ${hasId ? "set" : "missing — create an OAuth client in Google Cloud Console"}`)
console.log(`  ${mark(hasSecret)} GOOGLE_CLIENT_SECRET       ${hasSecret ? "set" : "missing — shown once when the OAuth client is created"}`)
console.log(
  `  ${mark(keyBytes === 32)} DRIVE_TOKEN_ENCRYPTION_KEY ${keyBytes === 32 ? "valid (32 bytes)" : `invalid (${keyBytes} bytes, must be 32)`}`
)
console.log(`    redirect URI: ${env.GOOGLE_DRIVE_REDIRECT_URI || "(not set)"}`)
console.log(`    root folder:  ${env.DRIVE_ROOT_FOLDER_NAME || "Madrasa"}   max upload: ${env.DRIVE_MAX_UPLOAD_MB || "20"} MB`)
console.log(
  hasId && hasSecret && keyBytes === 32
    ? "  → Ready to connect: sign in as super admin, open /admin/media, press “Google Drive সংযুক্ত করুন”."
    : "  → Uploads/connect stay disabled until the missing Drive values are added."
)
console.log("")
