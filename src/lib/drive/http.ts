import "server-only"

import { DriveIntegrationError } from "./client"
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit"

/**
 * Route-handler helpers: origin checks and consistent, secret-free errors.
 */

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin")
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  if (!origin) {
    // Mutating requests from our own UI always include Origin. Rejecting a
    // missing Origin prevents form-based cross-site posts.
    throw new DriveIntegrationError(
      "CSRF_ORIGIN_MISSING",
      "The request origin could not be verified. Refresh the page and try again.",
      403
    )
  }
  try {
    const originHost = new URL(origin).host
    if (!host || originHost !== host) {
      throw new DriveIntegrationError(
        "CSRF_ORIGIN_MISMATCH",
        "The request origin does not match this site.",
        403
      )
    }
  } catch (error) {
    if (error instanceof DriveIntegrationError) throw error
    throw new DriveIntegrationError("CSRF_ORIGIN_INVALID", "Invalid request origin.", 403)
  }
}

export function errorResponse(error: unknown): Response {
  if (error instanceof DriveIntegrationError) {
    if (error.status >= 500) {
      console.error(`[drive] ${error.code}: ${error.message}`)
    }
    return Response.json(
      { ok: false, code: error.code, error: error.userMessage },
      { status: error.status }
    )
  }
  console.error(`[drive] unexpected error: ${error instanceof Error ? error.message : "unknown"}`)
  return Response.json(
    { ok: false, code: "DRIVE_UNEXPECTED", error: "An unexpected server error occurred." },
    { status: 500 }
  )
}

export function assertUploadSize(request: Request, maxBytes: number): void {
  const raw = request.headers.get("content-length")
  if (!raw) return
  const length = Number(raw)
  // Multipart overhead plus one file. Reject early so the server never buffers
  // an oversized body.
  if (Number.isFinite(length) && length > maxBytes + 1024 * 1024) {
    throw new DriveIntegrationError(
      "FILE_TOO_LARGE",
      `The upload is larger than the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
      413
    )
  }
}

export async function assertUploadRateLimit(request: Request, limit = 20): Promise<void> {
  const rate = await checkDistributedRateLimit(`drive-upload:${getClientIp(request.headers)}`, {
    limit,
    windowMs: 60_000,
  })
  if (!rate.allowed) {
    throw new DriveIntegrationError(
      "UPLOAD_RATE_LIMITED",
      "Too many uploads in a short period. Wait a moment and try again.",
      429
    )
  }
}
