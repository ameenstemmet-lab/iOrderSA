'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { ImageDropzone } from './ImageDropzone'

export function NewItemForm({ categoryId }: { categoryId: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [advanceOrderDays, setAdvanceOrderDays] = useState('0')
  const [pendingImage, setPendingImage] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [justAdded, setJustAdded] = useState(false)

  const previewUrl = useMemo(() => (pendingImage ? URL.createObjectURL(pendingImage) : null), [pendingImage])
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const canSave = name.trim().length > 0 && Number(price) > 0

  const uploadImage = async (itemId: string, file: File) => {
    if (MOCK_MODE) {
      const formData = new FormData()
      formData.append('file', file)
      await fetch(`/api/admin/menu/items/${itemId}/upload-image`, { method: 'POST', body: formData })
      return
    }
    const supabase = createBrowserSupabaseClient()
    const path = `${itemId}/${Date.now()}-${file.name}`
    const { error: uploadError } = await supabase.storage.from('menu-images').upload(path, file, { upsert: true })
    if (!uploadError) {
      const { data: publicUrl } = supabase.storage.from('menu-images').getPublicUrl(path)
      await fetch(`/api/admin/menu/items/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: publicUrl.publicUrl }),
      })
    }
  }

  const handleAdd = async () => {
    if (!canSave) return
    setSaving(true)
    const res = await fetch('/api/admin/menu/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryId,
        name,
        description,
        price: Number(price),
        advanceOrderDays: Number(advanceOrderDays) || 0,
      }),
    })
    const created = await res.json()
    if (pendingImage && created.id) {
      await uploadImage(created.id, pendingImage)
    }
    setName('')
    setDescription('')
    setPrice('')
    setAdvanceOrderDays('0')
    setPendingImage(null)
    setSaving(false)
    setJustAdded(true)
    setTimeout(() => setJustAdded(false), 2000)
    router.refresh()
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="rounded-lg border-2 border-dashed border-charcoal/20 p-4 text-sm font-bold text-charcoal/60 hover:border-brand-red hover:text-brand-red">
        + Add Item
      </button>
    )
  }

  return (
    <div className="flex gap-3 rounded-lg bg-white p-4 shadow-sm">
      <ImageDropzone currentImageUrl={previewUrl} uploading={false} onFileSelected={setPendingImage} />
      <div className="flex-1">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Item name" className="w-full rounded border border-charcoal/20 p-2 font-bold" />
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" rows={1} className="mt-2 w-full rounded border border-charcoal/20 p-2 text-sm" />
        <div className="mt-2 flex gap-3">
          <label className="flex-1 text-sm font-bold">
            Price (R)
            <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-1 w-full rounded border border-charcoal/20 p-2" />
          </label>
          <label className="flex-1 text-sm font-bold">
            Advance order days
            <input type="number" value={advanceOrderDays} onChange={(e) => setAdvanceOrderDays(e.target.value)} className="mt-1 w-full rounded border border-charcoal/20 p-2" />
          </label>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button onClick={handleAdd} disabled={!canSave || saving} className="rounded-md bg-brand-red px-4 py-2 text-sm font-bold text-cream disabled:opacity-40">
            {saving ? 'Adding…' : 'Add Item'}
          </button>
          <button onClick={() => setOpen(false)} className="rounded-md border border-charcoal/20 px-4 py-2 text-sm font-bold text-charcoal">
            Done
          </button>
          {justAdded && <span className="text-sm font-bold text-green-700">Added — form stays open, add another</span>}
        </div>
        <p className="mt-2 text-xs text-charcoal/50">Options like spice level or cut can be added from the menu&apos;s underlying data — not yet available in this form.</p>
      </div>
    </div>
  )
}
