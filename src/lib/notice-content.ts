import "server-only"

import sanitizeHtml from "sanitize-html"

const textAlignment = /^(left|center|right|justify)$/
const alignedTags = ["p", "h1", "h2", "h3", "li", "blockquote"]

export function sanitizeNoticeBody(body: string): string {
  const sanitized = sanitizeHtml(body, {
    allowedTags: [
      "p",
      "h1",
      "h2",
      "h3",
      "ul",
      "ol",
      "li",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "blockquote",
      "br",
      "hr",
      "pre",
      "code",
    ],
    allowedAttributes: Object.fromEntries(alignedTags.map((tag) => [tag, ["style"]])),
    allowedStyles: Object.fromEntries(
      alignedTags.map((tag) => [tag, { "text-align": [textAlignment] }])
    ),
  })

  if (!sanitized || /<(p|h1|h2|h3|ul|ol|blockquote)(\s|>)/i.test(sanitized)) {
    return sanitized
  }

  return `<p>${sanitized.replace(/\r?\n/g, "<br />")}</p>`
}
