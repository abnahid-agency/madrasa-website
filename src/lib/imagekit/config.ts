import "server-only"

export type ImageKitConfig = {
  publicKey: string
  privateKey: string
  urlEndpoint: string
  configured: boolean
  missing: string[]
}

export function getImageKitConfig(): ImageKitConfig {
  const publicKey = process.env.IMAGEKIT_PUBLIC_KEY?.trim() ?? ""
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY?.trim() ?? ""
  const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT?.trim().replace(/\/+$/, "") ?? ""
  const missing: string[] = []

  if (!publicKey) missing.push("IMAGEKIT_PUBLIC_KEY")
  if (!privateKey) missing.push("IMAGEKIT_PRIVATE_KEY")
  if (!urlEndpoint) {
    missing.push("IMAGEKIT_URL_ENDPOINT")
  } else {
    try {
      if (new URL(urlEndpoint).protocol !== "https:") {
        missing.push("IMAGEKIT_URL_ENDPOINT (must use HTTPS)")
      }
    } catch {
      missing.push("IMAGEKIT_URL_ENDPOINT (must be a valid HTTPS URL)")
    }
  }

  return { publicKey, privateKey, urlEndpoint, configured: missing.length === 0, missing }
}

export function getImageKitConfigurationSummary() {
  const { configured, missing } = getImageKitConfig()
  return { configured, missing }
}
