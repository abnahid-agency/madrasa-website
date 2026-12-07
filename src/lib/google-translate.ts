import "server-only"

export class GoogleTranslationError extends Error {
  constructor() {
    super("Google Translate থেকে ইংরেজি অনুবাদ আনা যায়নি। পরে আবার চেষ্টা করুন।")
    this.name = "GoogleTranslationError"
  }
}

const protectedValuePattern =
  /https?:\/\/[^\s]+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?:\+?\d[\d\s()./-]{5,}\d)|\b(?=[A-Z0-9-]*[A-Z])(?=[A-Z0-9-]*\d)[A-Z0-9]+(?:-[A-Z0-9]+)*\b/g

function splitForTranslation(source: string): string[] {
  const parts = source.match(/GHDMTRANSLATETOKEN\d+X|[\s\S]/gu) ?? []
  const chunks: string[] = []
  let chunk = ""
  for (const part of parts) {
    if (chunk.length + part.length > 4500 && chunk) {
      const breakAt = Math.max(chunk.lastIndexOf(" "), chunk.lastIndexOf("\n"))
      if (breakAt > 0) {
        chunks.push(chunk.slice(0, breakAt + 1))
        chunk = chunk.slice(breakAt + 1)
      } else {
        chunks.push(chunk)
        chunk = ""
      }
    }
    chunk += part
  }
  if (chunk) chunks.push(chunk)
  return chunks
}

async function translateChunk(source: string, apiKey: string): Promise<string> {
  let response: Response
  try {
    response = await fetch(
      `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: source, source: "bn", target: "en", format: "text" }),
        cache: "no-store",
      }
    )
  } catch {
    throw new GoogleTranslationError()
  }
  if (!response.ok) throw new GoogleTranslationError()

  let result: { data?: { translations?: { translatedText?: string }[] } }
  try {
    result = await response.json() as { data?: { translations?: { translatedText?: string }[] } }
  } catch {
    throw new GoogleTranslationError()
  }
  const translated = result.data?.translations?.[0]?.translatedText
  if (typeof translated !== "string" || !translated.trim()) throw new GoogleTranslationError()
  return translated
}

export async function translateBengaliToEnglish(value: string): Promise<string | null> {
  const text = value.trim()
  const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY?.trim()
  if (!text || !apiKey) return null

  const protectedValues: string[] = []
  const source = text.replace(protectedValuePattern, (match) => {
    const marker = `GHDMTRANSLATETOKEN${protectedValues.length}X`
    protectedValues.push(match)
    return marker
  })

  const translated = (await Promise.all(
    splitForTranslation(source).map((chunk) => translateChunk(chunk, apiKey))
  )).join("")

  const restoredTokens = new Set<number>()
  const restored = translated.replace(/GHDMTRANSLATETOKEN(\d+)X/g, (marker, index: string) => {
    const protectedValue = protectedValues[Number(index)]
    if (protectedValue === undefined) throw new GoogleTranslationError()
    restoredTokens.add(Number(index))
    return protectedValue
  })
  if (restoredTokens.size !== protectedValues.length) throw new GoogleTranslationError()
  return restored
}
