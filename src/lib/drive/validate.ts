import {
  DRIVE_ALLOWED_MIME,
  DRIVE_CATEGORIES,
  DRIVE_EXTENSION_MIME,
  type DriveCategoryId,
} from "./categories"

/**
 * Pure file validation, shared by the upload and replace paths.
 *
 * The browser's `file.type` is advisory only, so the server also checks the
 * extension and the leading bytes of every upload ("magic numbers"). A PDF
 * renamed to .jpg is rejected, and vice versa.
 */

export type DriveValidationResult =
  | { ok: true; mimeType: string; safeName: string; size: number }
  | { ok: false; message: string }

function extensionOf(name: string): string {
  const index = name.lastIndexOf(".")
  return index >= 0 ? name.slice(index + 1).toLowerCase() : ""
}

export function sanitizeFileName(value: string): string {
  const base = value.split(/[\\/]/).pop() ?? "file"
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/["<>|:*?]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
  const safe = cleaned || "file"
  if (safe.length <= 180) return safe
  const ext = extensionOf(safe)
  const stem = safe.slice(0, 180 - (ext ? ext.length + 1 : 0))
  return ext ? `${stem}.${ext}` : stem
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false
  return signature.every((value, index) => bytes[offset + index] === value)
}

function asciiAt(bytes: Uint8Array, offset: number, text: string): boolean {
  if (bytes.length < offset + text.length) return false
  return [...text].every((char, index) => bytes[offset + index] === char.charCodeAt(0))
}

function magicMatches(mimeType: string, bytes: Uint8Array): boolean {
  switch (mimeType) {
    case "application/pdf":
      return startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]) // %PDF-
    case "image/jpeg":
      return startsWith(bytes, [0xff, 0xd8, 0xff])
    case "image/png":
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    case "image/webp":
      return asciiAt(bytes, 0, "RIFF") && asciiAt(bytes, 8, "WEBP")
    case "image/gif":
      return asciiAt(bytes, 0, "GIF87a") || asciiAt(bytes, 0, "GIF89a")
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
    case "application/vnd.openxmlformats-officedocument.presentationml.presentation":
      return startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) // ZIP container
    case "application/msword":
    case "application/vnd.ms-excel":
    case "application/vnd.ms-powerpoint":
      return startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) // OLE
    case "text/plain":
    case "text/csv":
      // Text must not contain NUL bytes (a common binary-file signal).
      return !bytes.includes(0x00)
    default:
      return false
  }
}

export function validateDriveFile(input: {
  fileName: string
  declaredMime: string
  size: number
  bytes: Uint8Array
  category: DriveCategoryId
  maxBytes: number
}): DriveValidationResult {
  const category = DRIVE_CATEGORIES[input.category]
  if (!category) return { ok: false, message: "Unknown file category." }

  const safeName = sanitizeFileName(input.fileName)
  if (!safeName || safeName === "file") {
    return { ok: false, message: "The file name is missing or invalid." }
  }

  const extension = extensionOf(safeName)
  const extensionMime = DRIVE_EXTENSION_MIME[extension]
  if (!extensionMime) {
    return { ok: false, message: `Files of type .${extension || "unknown"} are not allowed.` }
  }

  const declared = input.declaredMime.split(";")[0].trim().toLowerCase()
  if (declared && declared !== "application/octet-stream" && declared !== extensionMime) {
    return { ok: false, message: "The file type does not match its extension." }
  }

  const allowed = DRIVE_ALLOWED_MIME[category.kind]
  if (!allowed.includes(extensionMime)) {
    return {
      ok: false,
      message:
        category.kind === "image"
          ? "This category only accepts JPG, PNG or WebP images."
          : "This file type is not allowed in this category.",
    }
  }

  if (!Number.isFinite(input.size) || input.size <= 0) {
    return { ok: false, message: "The file is empty." }
  }
  if (input.size > input.maxBytes) {
    const mb = Math.round(input.maxBytes / (1024 * 1024))
    return { ok: false, message: `The file is larger than the ${mb} MB limit.` }
  }
  if (input.bytes.length !== input.size) {
    return { ok: false, message: "The upload was incomplete. Please try again." }
  }

  if (!magicMatches(extensionMime, input.bytes)) {
    return { ok: false, message: "The file content does not match its type." }
  }

  return { ok: true, mimeType: extensionMime, safeName, size: input.size }
}
