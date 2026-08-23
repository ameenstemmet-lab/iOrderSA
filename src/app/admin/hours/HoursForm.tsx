'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { BusinessHoursRow } from '@/lib/supabase/types'

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function HoursForm({ initialHours }: { initialHours: BusinessHoursRow[] }) {
  const router = useRouter()
  const [hours, setHours] = useState(initialHours)
  const [saving, setSaving] = useState(false)

  const update = (dayOfWeek: number, patch: Partial<BusinessHoursRow>) => {
    setHours((prev) => prev.map((h) => (h.day_of_week === dayOfWeek ? { ...h, ...patch } : h)))
  }

  const save = async () => {
    setSaving(true)
    await fetch('/api/admin/hours', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ businessHours: hours }),
    })
    setSaving(false)
    router.refresh()
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      {hours.map((h) => (
        <div key={h.day_of_week} className="flex items-center gap-3 rounded-lg bg-white p-3 shadow-sm">
          <label className="flex w-32 items-center gap-2 font-bold">
            <input type="checkbox" checked={h.is_open} onChange={(e) => update(h.day_of_week, { is_open: e.target.checked })} />
            {DAY_NAMES[h.day_of_week]}
          </label>
          <input type="time" value={h.open_time ?? ''} onChange={(e) => update(h.day_of_week, { open_time: e.target.value })} className="rounded border border-charcoal/20 p-2" />
          <span>to</span>
          <input type="time" value={h.close_time ?? ''} onChange={(e) => update(h.day_of_week, { close_time: e.target.value })} className="rounded border border-charcoal/20 p-2" />
        </div>
      ))}
      <button onClick={save} disabled={saving} className="w-fit rounded-md bg-brand-red px-6 py-2 font-bold text-cream">
        {saving ? 'Saving…' : 'Save Hours'}
      </button>
    </div>
  )
}
