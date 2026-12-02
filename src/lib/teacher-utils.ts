export const DEFAULT_AVATARS = {
  male: "/images/avatars/male-teacher.webp",
  female: "/images/avatars/female-teacher.webp",
} as const

export function defaultAvatar(gender: string): string {
  return gender.toLowerCase() === "female" ? DEFAULT_AVATARS.female : DEFAULT_AVATARS.male
}

export function transliterateBnToEn(value: string): string {
  const vowels: Record<string, string> = {
    "অ": "o", "আ": "a", "ই": "i", "ঈ": "i", "উ": "u", "ঊ": "u", "ঋ": "ri", "এ": "e", "ঐ": "oi", "ও": "o", "ঔ": "ou",
  }
  const signs: Record<string, string> = {
    "া": "a", "ি": "i", "ী": "i", "ু": "u", "ূ": "u", "ৃ": "ri", "ে": "e", "ৈ": "oi", "ো": "o", "ৌ": "ou",
  }
  const consonants: Record<string, string> = {
    "ক": "k", "খ": "kh", "গ": "g", "ঘ": "gh", "ঙ": "ng", "চ": "ch", "ছ": "chh", "জ": "j", "ঝ": "jh", "ঞ": "n",
    "ট": "t", "ঠ": "th", "ড": "d", "ঢ": "dh", "ণ": "n", "ত": "t", "থ": "th", "দ": "d", "ধ": "dh", "ন": "n",
    "প": "p", "ফ": "f", "ব": "b", "ভ": "bh", "ম": "m", "য": "j", "র": "r", "ল": "l", "শ": "sh", "ষ": "sh",
    "স": "s", "হ": "h", "ড়": "r", "ঢ়": "rh", "য়": "y", "ৎ": "t", "ং": "ng", "ঃ": "h", "ঁ": "n",
  }
  const chars = Array.from(value.normalize("NFC"))
  let result = ""

  for (let index = 0; index < chars.length; index += 1) {
    const char = chars[index]
    if (vowels[char]) {
      result += vowels[char]
      continue
    }
    if (consonants[char]) {
      result += consonants[char]
      const next = chars[index + 1]
      if (signs[next]) {
        result += signs[next]
        index += 1
      } else if (next === "্") {
        index += 1
      } else if (next && !/[\s.,!?;:'"()-]/.test(next)) {
        result += "a"
      }
      continue
    }
    if (signs[char] || char === "্") continue
    result += char
  }

  return result
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(^|[\s'-])([a-z])/g, (_match, boundary: string, letter: string) => boundary + letter.toUpperCase())
}

export function transliterateEnToBn(value: string): string {
  const vowels: Record<string, { independent: string; sign: string }> = {
    a: { independent: "আ", sign: "া" },
    e: { independent: "এ", sign: "ে" },
    i: { independent: "ই", sign: "ি" },
    o: { independent: "ও", sign: "ো" },
    u: { independent: "উ", sign: "ু" },
    aa: { independent: "আ", sign: "া" },
    ee: { independent: "ঈ", sign: "ী" },
    ii: { independent: "ঈ", sign: "ী" },
    oo: { independent: "ঊ", sign: "ূ" },
    uu: { independent: "ঊ", sign: "ূ" },
    ai: { independent: "ঐ", sign: "ৈ" },
    ay: { independent: "এ", sign: "ে" },
    au: { independent: "ঔ", sign: "ৌ" },
    oi: { independent: "ঐ", sign: "ৈ" },
    ou: { independent: "ঔ", sign: "ৌ" },
  }
  const digraphs: Record<string, string> = {
    chh: "ছ", kh: "খ", gh: "ঘ", sh: "শ", th: "থ", dh: "ধ", ph: "ফ", bh: "ভ",
    ng: "ঙ", ny: "ঞ", zh: "ঝ", ch: "চ",
  }
  const consonants: Record<string, string> = {
    b: "ব", c: "ক", d: "দ", f: "ফ", g: "গ", h: "হ", j: "জ", k: "ক", l: "ল",
    m: "ম", n: "ন", p: "প", q: "ক", r: "র", s: "স", t: "ত", v: "ভ", w: "ওয়",
    x: "ক্স", y: "য", z: "জ",
  }
  const tokens = [...Object.keys(vowels), ...Object.keys(digraphs)].sort(
    (left, right) => right.length - left.length
  )

  function transliterateWord(word: string): string {
    const parts: { text: string; hasVowel: boolean }[] = []
    let lastConsonant = -1

    for (let index = 0; index < word.length;) {
      const remaining = word.slice(index)
      const token = tokens.find((candidate) => remaining.startsWith(candidate))

      if (token && vowels[token]) {
        const vowel = vowels[token]
        if (lastConsonant >= 0 && !parts[lastConsonant].hasVowel) {
          parts[lastConsonant].text += vowel.sign
          parts[lastConsonant].hasVowel = true
        } else {
          parts.push({ text: vowel.independent, hasVowel: true })
        }
        lastConsonant = -1
        index += token.length
        continue
      }

      const consonantToken = tokens.find((candidate) => remaining.startsWith(candidate) && digraphs[candidate])
      const currentChar = word[index]
      const nextChar = word[index + 1]
      const letter = consonantToken ?? currentChar
      let output = digraphs[letter] ?? consonants[letter]
      if (letter === "c") output = /[eiy]/.test(nextChar ?? "") ? "স" : "ক"
      if (!output) {
        parts.push({ text: currentChar, hasVowel: true })
        lastConsonant = -1
        index += 1
        continue
      }
      if (lastConsonant >= 0 && !parts[lastConsonant].hasVowel) {
        parts[lastConsonant].text += "্"
      }
      parts.push({ text: output, hasVowel: false })
      lastConsonant = parts.length - 1
      index += letter.length
    }

    return parts.map((part) => part.text).join("")
  }

  return value
    .split(/([^a-zA-Z]+)/)
    .map((part) => /^[a-zA-Z]+$/.test(part) ? transliterateWord(part.toLowerCase()) : part)
    .join("")
}
