import "server-only"

import { randomUUID } from "node:crypto"
import {
  decryptSecret,
  encryptSecret,
} from "./crypto"
import { getDriveConfig } from "./config"
import {
  getStoredConnection,
  setStoredConnection,
  updateStoredConnection,
  type StoredConnection,
} from "./store"

/**
 * Minimal, server-only Google OAuth 2.0 + Drive v3 REST client.
 *
 * Implemented with `fetch` instead of the `googleapis` package so the
 * integration adds no runtime dependency and no client bundle weight. Every
 * call is server-side; tokens never cross the React server/client boundary.
 */

export const GOOGLE_DRIVE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/drive.file",
] as const

export class DriveIntegrationError extends Error {
  readonly code: string
  readonly status: number
  readonly userMessage: string

  constructor(code: string, userMessage: string, status = 400, detail?: string) {
    super(detail ?? userMessage)
    this.name = "DriveIntegrationError"
    this.code = code
    this.status = status
    this.userMessage = userMessage
  }
}

export class DriveNotConfiguredError extends DriveIntegrationError {
  constructor(missing: string[]) {
    super(
      "DRIVE_NOT_CONFIGURED",
      `Google Drive is not configured. Missing: ${missing.join(", ")}.`,
      503
    )
  }
}

export class DriveNotConnectedError extends DriveIntegrationError {
  constructor(message = "Google Drive is not connected. Ask a super admin to connect it.") {
    super("DRIVE_NOT_CONNECTED", message, 409)
  }
}

export type OAuthTokenResponse = {
  access_token: string
  expires_in: number
  refresh_token?: string
  scope: string
  token_type: string
  id_token?: string
}

type GoogleErrorBody = {
  error?: {
    code?: number
    message?: string
    errors?: { reason?: string; message?: string }[]
    error_description?: string
  } | string
  error_description?: string
}

function googleError(response: Response, body: GoogleErrorBody | null): DriveIntegrationError {
  const reason =
    typeof body?.error === "object" ? body.error.errors?.[0]?.reason : undefined
  const oauthError = typeof body?.error === "string" ? body.error : undefined
  const message =
    (typeof body?.error === "object" ? body.error.message : undefined) ||
    oauthError ||
    body?.error_description ||
    (typeof body?.error === "object" ? body.error.error_description : undefined) ||
    `Google API request failed (HTTP ${response.status}).`

  if (oauthError === "invalid_grant") {
    return new DriveIntegrationError(
      "DRIVE_REFRESH_TOKEN_REJECTED",
      "Google Drive authorization is no longer valid. Reconnect Google Drive.",
      401,
      message
    )
  }
  if (response.status === 401) {
    return new DriveIntegrationError(
      "DRIVE_AUTH_EXPIRED",
      "Google Drive authorization expired or was revoked. Reconnect Google Drive.",
      401,
      message
    )
  }
  if (response.status === 403 && (reason === "storageQuotaExceeded" || /quota/i.test(message))) {
    return new DriveIntegrationError(
      "DRIVE_QUOTA_EXCEEDED",
      "The Google Drive storage quota is full. Free space or use another account.",
      507,
      message
    )
  }
  if (response.status === 403 || response.status === 404) {
    return new DriveIntegrationError(
      "DRIVE_PERMISSION_DENIED",
      "Google Drive denied access to this file or folder.",
      response.status,
      message
    )
  }
  if (response.status === 429) {
    return new DriveIntegrationError(
      "DRIVE_RATE_LIMITED",
      "Google Drive rate limit reached. Wait a moment and try again.",
      429,
      message
    )
  }
  return new DriveIntegrationError(
    "DRIVE_API_ERROR",
    "Google Drive could not complete the request.",
    response.status >= 400 ? response.status : 502,
    message
  )
}

async function parseGoogleResponse<T>(response: Response): Promise<T> {
  const text = await response.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = null
  }
  if (!response.ok) throw googleError(response, body as GoogleErrorBody | null)
  return body as T
}

export function requireDriveConfig(origin?: string) {
  const config = getDriveConfig(origin)
  if (!config.configured) throw new DriveNotConfiguredError(config.missing)
  return config
}

/* ------------------------------------------------------------------ */
/* OAuth                                                               */
/* ------------------------------------------------------------------ */

export function buildAuthorizationUrl(input: {
  clientId: string
  redirectUri: string
  state: string
  codeChallenge: string
  loginHint?: string
}): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth")
  url.searchParams.set("client_id", input.clientId)
  url.searchParams.set("redirect_uri", input.redirectUri)
  url.searchParams.set("response_type", "code")
  url.searchParams.set("scope", GOOGLE_DRIVE_SCOPES.join(" "))
  url.searchParams.set("access_type", "offline")
  url.searchParams.set("prompt", "consent")
  url.searchParams.set("include_granted_scopes", "true")
  url.searchParams.set("state", input.state)
  url.searchParams.set("code_challenge", input.codeChallenge)
  url.searchParams.set("code_challenge_method", "S256")
  if (input.loginHint) url.searchParams.set("login_hint", input.loginHint)
  return url.toString()
}

async function tokenRequest(params: URLSearchParams): Promise<OAuthTokenResponse> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
    cache: "no-store",
  })
  return parseGoogleResponse<OAuthTokenResponse>(response)
}

export async function exchangeAuthorizationCode(input: {
  code: string
  codeVerifier: string
  redirectUri: string
  clientId: string
  clientSecret: string
}): Promise<OAuthTokenResponse> {
  return tokenRequest(
    new URLSearchParams({
      code: input.code,
      client_id: input.clientId,
      client_secret: input.clientSecret,
      redirect_uri: input.redirectUri,
      grant_type: "authorization_code",
      code_verifier: input.codeVerifier,
    })
  )
}

export async function refreshAccessToken(input: {
  refreshToken: string
  clientId: string
  clientSecret: string
}): Promise<OAuthTokenResponse> {
  return tokenRequest(
    new URLSearchParams({
      refresh_token: input.refreshToken,
      client_id: input.clientId,
      client_secret: input.clientSecret,
      grant_type: "refresh_token",
    })
  )
}

export async function revokeGoogleToken(token: string): Promise<void> {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    cache: "no-store",
  }).catch(() => undefined)
}

export async function fetchGoogleAccount(accessToken: string): Promise<{
  email: string | null
  name: string | null
}> {
  const response = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  })
  const body = await parseGoogleResponse<{ email?: string; name?: string }>(response)
  return { email: body.email ?? null, name: body.name ?? null }
}

/* ------------------------------------------------------------------ */
/* Access token lifecycle                                              */
/* ------------------------------------------------------------------ */

let refreshInFlight: Promise<string> | null = null

async function refreshConnectionToken(
  connection: StoredConnection,
  config: ReturnType<typeof requireDriveConfig>
): Promise<string> {
  let refreshToken: string
  try {
    refreshToken = decryptSecret(connection.encryptedRefreshToken, config.encryptionKey)
  } catch {
    await updateStoredConnection({
      status: "reauthorization_required",
      encryptedAccessToken: null,
      accessTokenExpiresAt: null,
      lastCheckedAt: new Date().toISOString(),
      lastError: "Reconnection required: the stored token could not be decrypted.",
    })
    throw new DriveIntegrationError(
      "DRIVE_RECONNECT_REQUIRED",
      "Google Drive authorization cannot be decrypted. Reconnect Google Drive.",
      401
    )
  }
  let tokens: OAuthTokenResponse
  try {
    tokens = await refreshAccessToken({
      refreshToken,
      clientId: config.clientId,
      clientSecret: config.clientSecret,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Token refresh failed"
    const refreshTokenRejected =
      error instanceof DriveIntegrationError &&
      (error.status === 401 ||
        (error.status === 400 && /invalid_grant|expired|revoked/i.test(message)))
    if (!refreshTokenRejected) {
      throw new DriveIntegrationError(
        "DRIVE_TOKEN_REFRESH_FAILED",
        "Google Drive could not refresh its authorization. Try again shortly.",
        502,
        message
      )
    }
    await updateStoredConnection({
      status: "reauthorization_required",
      encryptedAccessToken: null,
      accessTokenExpiresAt: null,
      lastCheckedAt: new Date().toISOString(),
      lastError: `Reconnection required: ${message}`,
    })
    throw new DriveIntegrationError(
      "DRIVE_RECONNECT_REQUIRED",
      "Google Drive authorization is no longer valid. Reconnect Google Drive.",
      401,
      message
    )
  }

  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString()
  await updateStoredConnection({
    status: "connected",
    encryptedAccessToken: encryptSecret(tokens.access_token, config.encryptionKey),
    // Google can omit refresh_token on a refresh response.
    encryptedRefreshToken: tokens.refresh_token
      ? encryptSecret(tokens.refresh_token, config.encryptionKey)
      : connection.encryptedRefreshToken,
    accessTokenExpiresAt: expiresAt,
    lastCheckedAt: new Date().toISOString(),
    lastError: null,
    scopes: tokens.scope ? tokens.scope.split(" ") : connection.scopes,
  })
  return tokens.access_token
}

/** Return a valid access token, refreshing (and re-encrypting) when needed. */
export async function getAccessToken(): Promise<string> {
  const config = requireDriveConfig()
  let connection = await getStoredConnection()
  if (!connection && config.refreshToken) {
    connection = {
      status: "connected",
      encryptedRefreshToken: encryptSecret(config.refreshToken, config.encryptionKey),
      encryptedAccessToken: null,
      accessTokenExpiresAt: null,
      scopes: [...GOOGLE_DRIVE_SCOPES],
      accountEmail: config.accountEmail || null,
      accountName: config.accountName || null,
      connectedAt: new Date().toISOString(),
      lastCheckedAt: null,
      lastError: null,
      rootFolderId: config.rootFolderId || null,
    }
    await setStoredConnection(connection)
  }
  if (!connection) throw new DriveNotConnectedError()
  if (connection.status === "reauthorization_required" || connection.status === "revoked") {
    throw new DriveIntegrationError(
      "DRIVE_RECONNECT_REQUIRED",
      "Google Drive authorization is no longer valid. Reconnect Google Drive.",
      401,
      connection.lastError ?? undefined
    )
  }

  const expiresAt = connection.accessTokenExpiresAt
    ? new Date(connection.accessTokenExpiresAt).getTime()
    : 0
  if (connection.encryptedAccessToken && expiresAt > Date.now() + 60_000) {
    try {
      return decryptSecret(connection.encryptedAccessToken, config.encryptionKey)
    } catch {
      // Fall through to a refresh; the stored ciphertext may be from a rotated key.
    }
  }

  if (!refreshInFlight) {
    refreshInFlight = refreshConnectionToken(connection, config).finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight
}

/** Build a fresh encrypted connection record from an OAuth token response. */
export function buildConnectionRecord(input: {
  tokens: OAuthTokenResponse
  accountEmail: string | null
  accountName: string | null
  encryptionKey: string
  scopes: string[]
}): StoredConnection {
  if (!input.tokens.refresh_token) {
    throw new DriveIntegrationError(
      "DRIVE_NO_REFRESH_TOKEN",
      "Google did not return a refresh token. Remove the app from your Google account permissions and connect again.",
      400
    )
  }
  return {
    status: "connected",
    encryptedRefreshToken: encryptSecret(input.tokens.refresh_token, input.encryptionKey),
    encryptedAccessToken: encryptSecret(input.tokens.access_token, input.encryptionKey),
    accessTokenExpiresAt: new Date(Date.now() + input.tokens.expires_in * 1000).toISOString(),
    scopes: input.scopes,
    accountEmail: input.accountEmail,
    accountName: input.accountName,
    connectedAt: new Date().toISOString(),
    lastCheckedAt: new Date().toISOString(),
    lastError: null,
  }
}

/* ------------------------------------------------------------------ */
/* Drive REST                                                          */
/* ------------------------------------------------------------------ */

async function authorizedFetch(
  url: string,
  init: RequestInit = {},
  retry = true
): Promise<Response> {
  const accessToken = await getAccessToken()
  const headers = new Headers(init.headers)
  headers.set("Authorization", `Bearer ${accessToken}`)
  const response = await fetch(url, { ...init, headers, cache: "no-store" })
  if (response.status === 401 && retry) {
    // Force a refresh on the next call, then retry once.
    const config = requireDriveConfig()
    const connection = await getStoredConnection()
    if (connection) {
      refreshInFlight = null
      await refreshConnectionToken(connection, config).catch(() => undefined)
    }
    return authorizedFetch(url, init, false)
  }
  return response
}

export async function driveJson<T>(pathOrUrl: string, init: RequestInit = {}): Promise<T> {
  const url = pathOrUrl.startsWith("http")
    ? pathOrUrl
    : `https://www.googleapis.com/drive/v3${pathOrUrl}`
  const response = await authorizedFetch(url, init)
  return parseGoogleResponse<T>(response)
}

const FILE_FIELDS =
  "id,name,mimeType,size,createdTime,modifiedTime,webViewLink,webContentLink,thumbnailLink,parents,trashed,ownedByMe,capabilities(canDelete,canDownload)"

export type DriveFileMetadata = {
  id: string
  name: string
  mimeType: string
  size?: string
  createdTime?: string
  modifiedTime?: string
  webViewLink?: string
  webContentLink?: string
  thumbnailLink?: string
  parents?: string[]
  trashed?: boolean
  ownedByMe?: boolean
  capabilities?: { canDelete?: boolean; canDownload?: boolean }
}

export async function getDriveFileMetadata(fileId: string): Promise<DriveFileMetadata> {
  return driveJson<DriveFileMetadata>(
    `/files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(FILE_FIELDS)}&supportsAllDrives=true`
  )
}

export async function findFolder(name: string, parentId: string): Promise<string | null> {
  const escaped = name.replace(/\\/g, "\\\\").replace(/'/g, "\\'")
  const query = `name = '${escaped}' and '${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  const body = await driveJson<{ files?: { id: string }[] }>(
    `/files?q=${encodeURIComponent(query)}&spaces=drive&pageSize=10&fields=${encodeURIComponent(
      "files(id,name)"
    )}&supportsAllDrives=true&includeItemsFromAllDrives=true`
  )
  return body.files?.[0]?.id ?? null
}

export async function createFolder(name: string, parentId: string | null): Promise<string> {
  const body = await driveJson<{ id: string }>(
    `/files?fields=${encodeURIComponent("id,name")}&supportsAllDrives=true`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        mimeType: "application/vnd.google-apps.folder",
        ...(parentId ? { parents: [parentId] } : {}),
      }),
    }
  )
  return body.id
}

export async function getFolderMetadata(folderId: string): Promise<DriveFileMetadata> {
  return getDriveFileMetadata(folderId)
}

export async function uploadDriveFile(input: {
  name: string
  mimeType: string
  bytes: Uint8Array
  folderId: string
  appProperties?: Record<string, string>
}): Promise<DriveFileMetadata> {
  const boundary = `ghdm_${randomUUID()}`
  const metadata = JSON.stringify({
    name: input.name,
    mimeType: input.mimeType,
    parents: [input.folderId],
    appProperties: input.appProperties,
  })
  const encoder = new TextEncoder()
  const head = encoder.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${input.mimeType}\r\n\r\n`
  )
  const tail = encoder.encode(`\r\n--${boundary}--`)
  const body = new Uint8Array(head.length + input.bytes.length + tail.length)
  body.set(head, 0)
  body.set(input.bytes, head.length)
  body.set(tail, head.length + input.bytes.length)

  const response = await authorizedFetch(
    `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=${encodeURIComponent(
      FILE_FIELDS
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
      body,
    }
  )
  return parseGoogleResponse<DriveFileMetadata>(response)
}

export async function replaceDriveFileContent(input: {
  fileId: string
  name: string
  mimeType: string
  bytes: Uint8Array
}): Promise<DriveFileMetadata> {
  // 1) Replace the bytes (preserves the Drive file id and sharing URL).
  const mediaResponse = await authorizedFetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
      input.fileId
    )}?uploadType=media&supportsAllDrives=true`,
    {
      method: "PATCH",
      headers: { "Content-Type": input.mimeType },
      body: new Blob([input.bytes as unknown as BlobPart], { type: input.mimeType }),
    }
  )
  await parseGoogleResponse<unknown>(mediaResponse)

  // 2) Update the display name / MIME type and return fresh metadata.
  const response = await authorizedFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      input.fileId
    )}?fields=${encodeURIComponent(FILE_FIELDS)}&supportsAllDrives=true`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: input.name, mimeType: input.mimeType }),
    }
  )
  return parseGoogleResponse<DriveFileMetadata>(response)
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  const response = await authorizedFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    { method: "DELETE" }
  )
  if (!response.ok && response.status !== 404) {
    await parseGoogleResponse<unknown>(response)
  }
}

export async function createAnyonePermission(fileId: string): Promise<string> {
  const body = await driveJson<{ id: string }>(
    `/files/${encodeURIComponent(fileId)}/permissions?fields=id&supportsAllDrives=true`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "reader",
        type: "anyone",
        allowFileDiscovery: false,
      }),
    }
  )
  return body.id
}

export async function updatePermission(
  fileId: string,
  permissionId: string,
  permission: { role: "reader"; allowFileDiscovery: false }
): Promise<void> {
  const response = await authorizedFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}/permissions/${encodeURIComponent(permissionId)}?supportsAllDrives=true`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(permission),
    }
  )
  await parseGoogleResponse<unknown>(response)
}

export async function listFilePermissions(
  fileId: string
): Promise<{ id: string; type: string; role: string; allowFileDiscovery?: boolean }[]> {
  const body = await driveJson<{
    permissions?: {
      id: string
      type: string
      role: string
      allowFileDiscovery?: boolean
    }[]
  }>(
    `/files/${encodeURIComponent(fileId)}/permissions?fields=${encodeURIComponent(
      "permissions(id,type,role,allowFileDiscovery)"
    )}&supportsAllDrives=true`
  )
  return body.permissions ?? []
}

export async function deletePermission(fileId: string, permissionId: string): Promise<void> {
  const response = await authorizedFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}/permissions/${encodeURIComponent(permissionId)}?supportsAllDrives=true`,
    { method: "DELETE" }
  )
  if (!response.ok && response.status !== 404) {
    await parseGoogleResponse<unknown>(response)
  }
}

export async function getDriveStorageQuota(): Promise<{
  limit?: string
  usage?: string
  usageInDrive?: string
} | null> {
  try {
    const body = await driveJson<{
      storageQuota?: { limit?: string; usage?: string; usageInDrive?: string }
    }>("/about?fields=storageQuota", { signal: AbortSignal.timeout(8000) })
    return body.storageQuota ?? null
  } catch {
    // Storage details are best-effort: `drive.file` may not expose them.
    return null
  }
}

export async function downloadDriveFile(
  fileId: string,
  range?: string | null
): Promise<Response> {
  const headers = new Headers()
  if (range) headers.set("Range", range)
  return authorizedFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?alt=media&supportsAllDrives=true`,
    { headers }
  )
}

export function drivePreviewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`
}

export function driveViewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`
}
