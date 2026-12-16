/**
 * Redirect sanitizers for the two sign-in flows.
 *
 * Pure module (no server-only imports) so both the login pages and the server
 * actions apply exactly the same rule: only local `/admin…` or `/teacher…`
 * paths are accepted, and protocol-relative URLs (`//evil.example`) are
 * rejected before they can be used as an open redirect.
 */

function sanitizeLocalRedirect(requested: string, basePath: string, fallback: string): string {
  const trimmed = requested.trim()
  if (!trimmed || !trimmed.startsWith(basePath)) return fallback
  if (trimmed.includes("\\") || trimmed.includes("//")) return fallback
  // Reject control characters and protocol-relative/absolute URLs.
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return fallback
  if (trimmed === basePath) return basePath
  if (!trimmed.startsWith(`${basePath}/`)) return fallback
  return trimmed
}

export function sanitizeAdminRedirect(requested: string): string {
  return sanitizeLocalRedirect(requested, "/admin", "/admin")
}

export function sanitizeTeacherRedirect(requested: string): string {
  return sanitizeLocalRedirect(requested, "/teacher", "/teacher")
}
