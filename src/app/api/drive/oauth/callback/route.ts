import { NextResponse, type NextRequest } from "next/server"
import { assertCanConnect, getDriveActor } from "@/lib/drive/auth"
import { DriveIntegrationError } from "@/lib/drive/client"
import {
  DRIVE_OAUTH_COOKIE,
  decodeOAuthPayload,
  oauthCookieOptions,
  stateMatches,
} from "@/lib/drive/oauth-state"
import { completeDriveConnection } from "@/lib/drive/service"


/**
 * Google OAuth callback. Validates the signed-in super admin, the one-time
 * state cookie, then exchanges the code server-side. Tokens are encrypted
 * before storage and are never placed in a cookie or rendered response.
 */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin
  const mediaUrl = new URL("/admin/media", origin)

  const fail = (message: string) => {
    mediaUrl.searchParams.set("driveError", message)
    const response = NextResponse.redirect(mediaUrl)
    response.cookies.set(DRIVE_OAUTH_COOKIE, "", { ...oauthCookieOptions(), maxAge: 0 })
    return response
  }

  try {
    const actor = await getDriveActor()
    if (!actor) {
      return NextResponse.redirect(
        new URL(`/login?next=${encodeURIComponent("/admin/media")}`, origin)
      )
    }
    assertCanConnect(actor)

    const googleError = request.nextUrl.searchParams.get("error")
    if (googleError) {
      return fail(
        googleError === "access_denied"
          ? "Google Drive access was not granted."
          : "Google returned an error during authorization."
      )
    }

    const code = request.nextUrl.searchParams.get("code")
    const state = request.nextUrl.searchParams.get("state")
    if (!code || !state) return fail("Google did not return an authorization code.")

    const cookieValue = request.cookies.get(DRIVE_OAUTH_COOKIE)?.value
    const payload = decodeOAuthPayload(cookieValue)
    if (!payload || !stateMatches(payload.state, state)) {
      return fail("The Google Drive connection request expired or was tampered with. Try again.")
    }

    const result = await completeDriveConnection({
      code,
      codeVerifier: payload.verifier,
      redirectUri: payload.redirectUri,
      actor,
    })

    mediaUrl.searchParams.set("connected", "1")
    if (result.accountEmail) mediaUrl.searchParams.set("account", result.accountEmail)
    const response = NextResponse.redirect(mediaUrl)
    response.cookies.set(DRIVE_OAUTH_COOKIE, "", { ...oauthCookieOptions(), maxAge: 0 })
    return response
  } catch (error) {
    const message =
      error instanceof DriveIntegrationError
        ? error.userMessage
        : "Google Drive could not be connected."
    if (!(error instanceof DriveIntegrationError)) {
      console.error(`[drive] oauth callback: ${error instanceof Error ? error.message : "unknown"}`)
    }
    return fail(message)
  }
}
