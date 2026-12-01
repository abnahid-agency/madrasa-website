import { NextResponse } from "next/server"
import { assertCanConnect, requireDriveActor } from "@/lib/drive/auth"
import { assertSameOrigin, errorResponse } from "@/lib/drive/http"
import { disconnectDrive } from "@/lib/drive/service"


export async function POST(request: Request) {
  try {
    const actor = await requireDriveActor()
    assertSameOrigin(request)
    assertCanConnect(actor)
    await disconnectDrive(actor)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return errorResponse(error)
  }
}
