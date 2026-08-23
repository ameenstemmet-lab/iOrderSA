'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { BusinessSettingsRow } from '@/lib/supabase/types'

export function SettingsForm({ initial }: { initial: BusinessSettingsRow }) {
  const router = useRouter()
  const [settings, setSettings] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setSaving(true)
    setError(null)
    // `id` is the fixed singleton primary key (always `true`); sending it back is a harmless no-op.
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    })
    if (!res.ok) {
      const data = await res.json()
      setError(data.error ?? 'Could not save settings.')
      setSaving(false)
      return
    }
    setSaving(false)
    router.refresh()
  }

  return (
    <div className="mt-4 flex max-w-md flex-col gap-3">
      <label className="flex items-center gap-2 font-bold">
        <input type="checkbox" checked={settings.accepting_orders} onChange={(e) => setSettings({ ...settings, accepting_orders: e.target.checked })} />
        Accepting Orders
      </label>
      <label className="font-bold">Slot Duration (minutes)
        <input type="number" value={settings.slot_duration_minutes} onChange={(e) => setSettings({ ...settings, slot_duration_minutes: Number(e.target.value) })} className="mt-1 w-full rounded border border-charcoal/20 p-2" />
      </label>
      <label className="font-bold">Max Orders per Slot
        <input type="number" value={settings.max_orders_per_slot} onChange={(e) => setSettings({ ...settings, max_orders_per_slot: Number(e.target.value) })} className="mt-1 w-full rounded border border-charcoal/20 p-2" />
      </label>
      <label className="font-bold">Order Number Prefix
        <input value={settings.order_prefix} onChange={(e) => setSettings({ ...settings, order_prefix: e.target.value })} placeholder="BJ" className="mt-1 w-full rounded border border-charcoal/20 p-2" />
        <span className="mt-1 block text-xs font-normal text-charcoal/50">Used in every order number, e.g. &quot;BJ&quot; → BJ-1001. Letters, numbers, and hyphens only — no spaces.</span>
      </label>
      <label className="font-bold">WhatsApp Number
        <input value={settings.whatsapp_number} onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })} className="mt-1 w-full rounded border border-charcoal/20 p-2" />
      </label>
      <label className="font-bold">Address
        <input value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} className="mt-1 w-full rounded border border-charcoal/20 p-2" />
      </label>
      {error && <p className="font-bold text-brand-red">{error}</p>}
      <button onClick={save} disabled={saving} className="w-fit rounded-md bg-brand-red px-6 py-2 font-bold text-cream">
        {saving ? 'Saving…' : 'Save Settings'}
      </button>
    </div>
  )
}
