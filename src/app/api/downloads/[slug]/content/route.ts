import { getPublishedDownloadContent } from "@/lib/downloads/service"
import { DriveIntegrationError } from "@/lib/drive/client"
import { errorResponse } from "@/lib/drive/http"
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const ip = getClientIp(request.headers)
    const rate = await checkDistributedRateLimit(`download-content:${ip}`, {
      limit: 60,
      windowMs: 60 * 1000,
    })
    if (!rate.allowed) {
      throw new DriveIntegrationError(
        "DOWNLOAD_RATE_LIMITED",
        "Too many download requests. Please wait a moment and try again.",
        429
      )
    }
    const { slug } = await params
    const url = new URL(request.url)
    const download = url.searchParams.get("download") === "1"
    const { fileName, mimeType, response } = await getPublishedDownloadContent(
      slug,
      request.headers.get("range")
    )
    const headers = new Headers({
      "Content-Type": mimeType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "Accept-Ranges": response.headers.get("accept-ranges") ?? "bytes",
    })
    for (const name of ["content-length", "content-range", "last-modified", "etag"]) {
      const value = response.headers.get(name)
      if (value) headers.set(name, value)
    }

    const asciiName = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_")
    headers.set(
      "Content-Disposition",
      `${download ? "attachment" : "inline"}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
    )
    return new Response(response.body, { status: response.status, headers })
  } catch (error) {
    return errorResponse(error)
  }
}
