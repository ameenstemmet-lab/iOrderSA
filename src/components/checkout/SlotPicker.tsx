'use client'

import { useEffect, useState } from 'react'

type DaySlots = { date: string; label: string; slots: Array<{ time: string; full: boolean }> }

export function SlotPicker({
  maxAdvanceOrderDays,
  value,
  onChange,
}: {
  maxAdvanceOrderDays: number
  value: { date: string; time: string } | null
  onChange: (v: { date: string; time: string }) => void
}) {
  const [days, setDays] = useState<DaySlots[]>([])
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Resets loading/error state for each new fetch triggered by a maxAdvanceOrderDays change.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true)
    setError(null)
    fetch(`/api/slots?maxAdvanceOrderDays=${maxAdvanceOrderDays}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        setDays(data.days)
        setSelectedDate(data.days[0]?.date ?? null)
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [maxAdvanceOrderDays])

  if (loading) return <p className="text-charcoal/60">Loading collection times…</p>
  if (error) return <p className="text-brand-red font-bold">{error}</p>
  if (days.length === 0)
    return <p className="text-brand-red font-bold">No collection days available right now.</p>

  const activeDay = days.find((d) => d.date === selectedDate)

  return (
    <div>
      <div className="flex gap-2">
        {days.map((d) => (
          <button
            key={d.date}
            onClick={() => setSelectedDate(d.date)}
            className={`rounded-md border px-4 py-2 font-bold ${
              d.date === selectedDate ? 'border-brand-red bg-brand-red text-cream' : 'border-charcoal/20'
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {activeDay?.slots.map((s) => (
          <button
            key={s.time}
            disabled={s.full}
            onClick={() => selectedDate && onChange({ date: selectedDate, time: s.time })}
            className={`rounded-md border px-3 py-2 text-sm disabled:opacity-30 ${
              value?.date === selectedDate && value?.time === s.time ? 'border-brand-red bg-brand-red text-cream' : 'border-charcoal/20'
            }`}
          >
            {s.time}
            {s.full && ' (FULL)'}
          </button>
        ))}
      </div>
    </div>
  )
}
