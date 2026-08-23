'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { DateOverrideRow } from '@/lib/supabase/types'

export function DateOverridesForm({ initialOverrides }: { initialOverrides: DateOverrideRow[] }) {
  const router = useRouter()
  const [date, setDate] = useState('')
  const [isClosed, setIsClosed] = useState(true)
  const [openTime, setOpenTime] = useState('')
  const [closeTime, setCloseTime] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const canAdd = date.length > 0 && (isClosed || (openTime.length > 0 && closeTime.length > 0))

  const handleAdd = async () => {
    if (!canAdd) return
    setSaving(true)
    await fetch('/api/admin/hours', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateOverrides: [
          {
            date,
            is_closed: isClosed,
            open_time: isClosed ? null : openTime,
            close_time: isClosed ? null : closeTime,
            note: note || null,
          },
        ],
      }),
    })
    setDate('')
    setIsClosed(true)
    setOpenTime('')
    setCloseTime('')
    setNote('')
    setSaving(false)
    router.refresh()
  }

  const handleRemove = async (overrideDate: string) => {
    await fetch('/api/admin/hours', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: overrideDate }),
    })
    router.refresh()
  }

  return (
    <div className="mt-10">
      <h2 className="text-xl font-black text-charcoal">Closed Dates & Special Hours</h2>
      <p className="mt-1 text-sm text-charcoal/60">
        Overrides a specific date&apos;s hours — use this for public holidays, days off, or one-off special hours.
        Takes priority over the regular weekly schedule above.
      </p>

      <div className="mt-4 flex flex-col gap-2">
        {initialOverrides.length === 0 && <p className="text-sm text-charcoal/50">No date overrides yet.</p>}
        {initialOverrides
          .slice()
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((o) => (
            <div key={o.date} className="flex items-center justify-between rounded-lg bg-white p-3 shadow-sm">
              <div>
                <p className="font-bold text-charcoal">
                  {o.date} — {o.is_closed ? 'Closed' : `${o.open_time?.slice(0, 5)} to ${o.close_time?.slice(0, 5)}`}
                </p>
                {o.note && <p className="text-sm text-charcoal/60">{o.note}</p>}
              </div>
              <button onClick={() => handleRemove(o.date)} className="text-sm font-bold text-brand-red">Remove</button>
            </div>
          ))}
      </div>

      <div className="mt-4 rounded-lg bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-bold">
            Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 block rounded border border-charcoal/20 p-2" />
          </label>
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={isClosed} onChange={(e) => setIsClosed(e.target.checked)} />
            Closed all day
          </label>
          {!isClosed && (
            <>
              <label className="text-sm font-bold">
                Open
                <input type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} className="mt-1 block rounded border border-charcoal/20 p-2" />
              </label>
              <label className="text-sm font-bold">
                Close
                <input type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} className="mt-1 block rounded border border-charcoal/20 p-2" />
              </label>
            </>
          )}
          <label className="flex-1 text-sm font-bold" style={{ minWidth: '10rem' }}>
            Note (optional)
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Public holiday" className="mt-1 block w-full rounded border border-charcoal/20 p-2" />
          </label>
        </div>
        <button onClick={handleAdd} disabled={!canAdd || saving} className="mt-3 rounded-md bg-brand-red px-4 py-2 text-sm font-bold text-cream disabled:opacity-40">
          {saving ? 'Adding…' : 'Add Date Override'}
        </button>
      </div>
    </div>
  )
}
