'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import type { MenuItemRow } from '@/lib/supabase/types'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { ImageDropzone } from './ImageDropzone'

export function ItemEditor({ item }: { item: MenuItemRow }) {
  const router = useRouter()
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState(item.name)
  const [description, setDescription] = useState(item.description)
  const [price, setPrice] = useState(String(item.price))
  const dirty = name !== item.name || description !== item.description || price !== String(item.price)

  const patchItem = async (body: Record<string, unknown>) => {
    await fetch(`/api/admin/menu/items/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    router.refresh()
  }

  const toggleAvailable = () => patchItem({ isAvailable: !item.is_available })

  const handleSave = async () => {
    setSaving(true)
    await patchItem({ name, description, price: Number(price) })
    setSaving(false)
  }

  const handleImageUpload = async (file: File) => {
    setUploading(true)
    if (MOCK_MODE) {
      const formData = new FormData()
      formData.append('file', file)
      await fetch(`/api/admin/menu/items/${item.id}/upload-image`, { method: 'POST', body: formData })
      router.refresh()
      setUploading(false)
      return
    }
    const supabase = createBrowserSupabaseClient()
    const path = `${item.id}/${Date.now()}-${file.name}`
    const { error: uploadError } = await supabase.storage.from('menu-images').upload(path, file, { upsert: true })
    if (!uploadError) {
      const { data: publicUrl } = supabase.storage.from('menu-images').getPublicUrl(path)
      await patchItem({ imageUrl: publicUrl.publicUrl })
    }
    setUploading(false)
  }

  const handleDelete = async () => {
    if (!confirm(`Delete "${item.name}"?`)) return
    await fetch(`/api/admin/menu/items/${item.id}`, { method: 'DELETE' })
    router.refresh()
  }

  return (
    <div className="flex gap-3 rounded-lg bg-white p-4 shadow-sm">
      <ImageDropzone currentImageUrl={item.image_url} uploading={uploading} onFileSelected={handleImageUpload} />
      <div className="flex-1">
        <div className="flex items-center justify-between gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} className="flex-1 rounded border border-charcoal/20 p-1.5 font-bold text-charcoal" />
          <button
            onClick={toggleAvailable}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
              item.is_available ? 'bg-green-600/10 text-green-700' : 'bg-charcoal/10 text-charcoal/50'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${item.is_available ? 'bg-green-600' : 'bg-charcoal/40'}`} />
            {item.is_available ? 'VISIBLE ON SITE' : 'HIDDEN FROM SITE'}
          </button>
        </div>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={1}
          className="mt-2 w-full rounded border border-charcoal/20 p-1.5 text-sm text-charcoal"
          placeholder="Description"
        />
        <div className="mt-2 flex items-center gap-2">
          <span className="text-sm font-bold text-charcoal">R</span>
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="w-24 rounded border border-charcoal/20 p-1.5 text-sm text-charcoal"
          />
          {dirty && (
            <button onClick={handleSave} disabled={saving} className="rounded-md bg-brand-red px-3 py-1.5 text-sm font-bold text-cream disabled:opacity-40">
              {saving ? 'Saving…' : 'Save'}
            </button>
          )}
          <button onClick={handleDelete} className="ml-auto text-sm font-bold text-brand-red">Delete</button>
        </div>
      </div>
    </div>
  )
}
