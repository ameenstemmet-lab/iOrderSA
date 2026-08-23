'use client'

import { useRef, useState } from 'react'

export function ImageDropzone({
  currentImageUrl,
  onFileSelected,
  uploading,
}: {
  currentImageUrl?: string | null
  onFileSelected: (file: File) => void
  uploading: boolean
}) {
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0]
    if (file && file.type.startsWith('image/')) onFileSelected(file)
  }

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault()
        setIsDraggingOver(true)
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setIsDraggingOver(false)
        handleFiles(e.dataTransfer.files)
      }}
      className={`flex h-20 w-20 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border-2 border-dashed text-center text-xs font-bold transition-colors ${
        isDraggingOver ? 'border-brand-red bg-brand-red/10 text-brand-red' : 'border-charcoal/20 text-charcoal/40 hover:border-charcoal/40'
      }`}
    >
      {uploading ? (
        <span>Uploading…</span>
      ) : currentImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- arbitrary uploaded URLs (mock static paths or Supabase Storage), not build-time known
        <img src={currentImageUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="px-1">Drop photo or click</span>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  )
}
