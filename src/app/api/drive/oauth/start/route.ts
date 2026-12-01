import { NextResponse, type NextRequest } from "next/server"
import { assertCanConnect, getDriveActor } from "@/lib/drive/auth"
import { DriveIntegrationError, DriveNotConfiguredError } from "@/lib/drive/client"
import { createAuthorizationRequest } from "@/lib/drive/service"
import {
  DRIVE_OAUTH_COOKIE,
  encodeOAuthPayload,
  oauthCookieOptions,
} from "@/lib/drive/oauth-state"
import { getStoredConnection } from "@/lib/drive/store"


/**
 * Starts Google OAuth. Admin session + super-admin permission are checked
 * before any redirect. The client secret never leaves this server.
 */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin
  const mediaUrl = new URL("/admin/media", origin)

  try {
    const actor = await getDriveActor()
    if (!actor) {
      return NextResponse.redirect(
        new URL(`/login?next=${encodeURIComponent("/admin/media")}`, origin)
      )
    }
    assertCanConnect(actor)

    const connection = await getStoredConnection()
    const { url, state, codeVerifier } = createAuthorizationRequest(
      origin,
      connection?.accountEmail ?? undefined
    )
    const redirectUri = new URL(url).searchParams.get("redirect_uri") ?? ""

    const response = NextResponse.redirect(url)
    response.cookies.set(
      DRIVE_OAUTH_COOKIE,
      encodeOAuthPayload({
        state,
        verifier: codeVerifier,
        redirectUri,
        issuedAt: Date.now(),
      }),
      oauthCookieOptions()
    )
    return response
  } catch (error) {
    const message =
      error instanceof DriveNotConfiguredError
        ? error.userMessage
        : error instanceof DriveIntegrationError
          ? error.userMessage
          : "Google Drive connection could not be started."
    mediaUrl.searchParams.set("driveError", message)
    return NextResponse.redirect(mediaUrl)
  }
}
