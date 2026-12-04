"use client"

import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { useState } from "react"

export function RichTextEditor({
  name,
  label,
  defaultValue,
}: {
  name: string
  label: string
  defaultValue: string
}) {
  const [html, setHtml] = useState(defaultValue)
  const editor = useEditor({
    extensions: [StarterKit],
    content: defaultValue,
    immediatelyRender: false,
    onUpdate: ({ editor: current }) => setHtml(current.getHTML()),
    editorProps: {
      attributes: {
        class: "min-h-40 px-3 py-2 text-sm leading-7 outline-none",
      },
    },
  })

  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-admin-on-surface">{label}</label>
      <div className="overflow-hidden rounded-lg border border-admin-outline-variant bg-admin-surface-container-low focus-within:ring-1 focus-within:ring-admin-primary">
        <div className="flex flex-wrap gap-1 border-b border-admin-outline-variant p-2" aria-label={`${label} formatting`}>
          <button type="button" onClick={() => editor?.chain().focus().toggleBold().run()} className="rounded px-2 py-1 text-xs font-bold hover:bg-admin-surface-container" aria-label="Bold">B</button>
          <button type="button" onClick={() => editor?.chain().focus().toggleItalic().run()} className="rounded px-2 py-1 text-xs italic hover:bg-admin-surface-container" aria-label="Italic">I</button>
          <button type="button" onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} className="rounded px-2 py-1 text-xs hover:bg-admin-surface-container">শিরোনাম</button>
          <button type="button" onClick={() => editor?.chain().focus().toggleBulletList().run()} className="rounded px-2 py-1 text-xs hover:bg-admin-surface-container">বুলেট তালিকা</button>
          <button type="button" onClick={() => editor?.chain().focus().toggleOrderedList().run()} className="rounded px-2 py-1 text-xs hover:bg-admin-surface-container">ক্রমিক তালিকা</button>
        </div>
        <EditorContent editor={editor} />
      </div>
      <input type="hidden" name={name} value={html} />
    </div>
  )
}
