import "server-only"

import { cookies } from "next/headers"
import { safeEqual } from "./crypto"

/**
 * OAuth state + PKCE verifier cookie.
 *
 * The verifier is never sent to Google's authorization endpoint (only its
 * SHA-256 challenge is). It stays in an HttpOnly cookie scoped to the OAuth
 * callback path and is deleted after a single use.
 */

export const DRIVE_OAUTH_COOKIE = "ghdm-drive-oauth"
export const DRIVE_OAUTH_MAX_AGE = 10 * 60

export type OAuthCookiePayload = {
  state: string
  verifier: string
  redirectUri: string
  issuedAt: number
}

export function encodeOAuthPayload(payload: OAuthCookiePayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url")
}

export function decodeOAuthPayload(value: string | undefined): OAuthCookiePayload | null {
  if (!value) return null
  try {
    const data = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Partial<OAuthCookiePayload>
    if (
      typeof data.state !== "string" ||
      typeof data.verifier !== "string" ||
      typeof data.redirectUri !== "string" ||
      typeof data.issuedAt !== "number"
    ) {
      return null
    }
    if (Date.now() - data.issuedAt > DRIVE_OAUTH_MAX_AGE * 1000) return null
    return {
      state: data.state,
      verifier: data.verifier,
      redirectUri: data.redirectUri,
      issuedAt: data.issuedAt,
    }
  } catch {
    return null
  }
}

export function oauthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/api/drive/oauth",
    maxAge: DRIVE_OAUTH_MAX_AGE,
  }
}

export async function readOAuthCookie(): Promise<OAuthCookiePayload | null> {
  const jar = await cookies()
  return decodeOAuthPayload(jar.get(DRIVE_OAUTH_COOKIE)?.value)
}

export async function clearOAuthCookie(): Promise<void> {
  const jar = await cookies()
  jar.delete(DRIVE_OAUTH_COOKIE)
}

export function stateMatches(expected: string, received: string | null): boolean {
  return Boolean(received) && safeEqual(expected, received!)
}
