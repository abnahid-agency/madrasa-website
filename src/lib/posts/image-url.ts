export function postImageUrl(url: string | null, assetId: string | null, width: number) {
  if (!url || !assetId) return url
  try {
    const imageUrl = new URL(url)
    imageUrl.searchParams.set("tr", `w-${width},q-82,f-webp`)
    return imageUrl.toString()
  } catch {
    return url
  }
}
