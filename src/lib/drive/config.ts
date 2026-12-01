import "server-only"

/**
 * Server-side Google Drive configuration.
 *
 * Secrets are read only here and never imported by a client component. The
 * `summary` type is the only shape the UI receives, and it contains names of
 * missing variables — never their values.
 */

export type DriveConfig = {
  clientId: string
  clientSecret: string
  redirectUri: string | null
  encryptionKey: string
  refreshToken: string
  rootFolderId: string
  accountEmail: string
  accountName: string
  rootFolderName: string
  maxUploadBytes: number
  configured: boolean
  missing: string[]
}

function intFromEnv(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback
}

/** Redirect URI: explicit env wins; otherwise derived from the request origin. */
export function resolveRedirectUri(origin: string): string {
  const configured =
    process.env.GOOGLE_DRIVE_REDIRECT_URI?.trim() ||
    process.env.GOOGLE_REDIRECT_URI?.trim()
  if (configured) return configured
  return `${origin.replace(/\/$/, "")}/api/drive/oauth/callback`
}

export function getDriveConfig(origin?: string): DriveConfig {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? ""
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? ""
  const encryptionKey = process.env.DRIVE_TOKEN_ENCRYPTION_KEY?.trim() ?? ""
  const redirectUri = origin
    ? resolveRedirectUri(origin)
    : (
        process.env.GOOGLE_DRIVE_REDIRECT_URI?.trim() ||
        process.env.GOOGLE_REDIRECT_URI?.trim() ||
        null
      )
  const refreshToken =
    process.env.GOOGLE_REFRESH_TOKEN?.trim() ||
    process.env.DRIVE_REFRESH_TOKEN?.trim() ||
    ""

  const missing: string[] = []
  if (!clientId) missing.push("GOOGLE_CLIENT_ID")
  if (!clientSecret) missing.push("GOOGLE_CLIENT_SECRET")
  if (!encryptionKey) missing.push("DRIVE_TOKEN_ENCRYPTION_KEY")

  // AES-256-GCM requires exactly 32 bytes. Report a malformed key as missing
  // so the UI never claims the integration is ready when token storage would
  // fail at runtime.
  if (encryptionKey) {
    const bytes = Buffer.from(encryptionKey, "base64")
    if (bytes.length !== 32) missing.push("DRIVE_TOKEN_ENCRYPTION_KEY (must be 32 base64-encoded bytes)")
  }

  return {
    clientId,
    clientSecret,
    redirectUri,
    encryptionKey,
    refreshToken,
    rootFolderId: process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim() || "",
    accountEmail: process.env.GOOGLE_DRIVE_ACCOUNT_EMAIL?.trim() || "",
    accountName: process.env.GOOGLE_DRIVE_ACCOUNT_NAME?.trim() || "",
    rootFolderName: process.env.DRIVE_ROOT_FOLDER_NAME?.trim() || "Ghuradumbur Madrasa",
    maxUploadBytes:
      intFromEnv(process.env.DRIVE_MAX_UPLOAD_MB, 20) * 1024 * 1024,
    configured: missing.length === 0,
    missing,
  }
}

export function getDriveConfigurationSummary(origin?: string) {
  const config = getDriveConfig(origin)
  return {
    configured: config.configured,
    missing: config.missing,
    redirectUri: config.redirectUri,
    rootFolderName: config.rootFolderName,
    maxUploadMb: Math.round(config.maxUploadBytes / (1024 * 1024)),
  }
}
