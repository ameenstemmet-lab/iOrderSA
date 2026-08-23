'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useBasket } from '@/components/basket/BasketProvider'
import { SlotPicker } from './SlotPicker'
import { BasketSummary } from './BasketSummary'
import { saveRecentOrder } from '@/lib/orders/recentOrders'

export function CheckoutForm() {
  const { lines, subtotal, clear } = useBasket()
  const router = useRouter()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [slot, setSlot] = useState<{ date: string; time: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const maxAdvanceOrderDays = Math.max(0, ...lines.map((l) => l.advanceOrderDays), 0)
  const phoneValid = /^0\d{9}$/.test(phone.replace(/\s/g, ''))
  const canSubmit = name.trim().length > 0 && phoneValid && slot !== null && lines.length > 0 && !submitting

  const handleSubmit = async () => {
    if (!canSubmit || !slot) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: name,
          customerPhone: phone.replace(/\s/g, ''),
          collectionDate: slot.date,
          collectionTime: slot.time,
          notes,
          lines: lines.map((l) => ({
            menuItemId: l.menuItemId,
            quantity: l.quantity,
            optionIds: l.options.map((o) => o.optionId),
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Please try again.')
      saveRecentOrder({ orderNumber: data.orderNumber, phone: phone.replace(/\s/g, '') })
      clear()
      router.push(`/order/confirmation/${data.orderNumber}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  if (lines.length === 0) {
    return <p className="p-6 text-center text-charcoal/60">Your basket is empty. <a href="/order" className="underline">Browse the menu</a>.</p>
  }

  return (
    <div className="mx-auto max-w-md p-4">
      <h1 className="text-2xl font-black text-charcoal">Checkout</h1>

      <div className="mt-6">
        <BasketSummary />
      </div>
      <a href="/order" className="mt-2 inline-block text-sm font-bold text-brand-red">
        + Continue Shopping
      </a>

      <label className="mt-6 block font-bold text-charcoal">Name</label>
      <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-md border border-charcoal/20 p-3" placeholder="Your name" />

      <label className="mt-4 block font-bold text-charcoal">Mobile number</label>
      <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-md border border-charcoal/20 p-3" placeholder="082 123 4567" />
      {phone.length > 0 && !phoneValid && <p className="mt-1 text-sm text-brand-red">Enter a valid SA mobile number, e.g. 0821234567.</p>}

      <p className="mt-6 font-bold text-charcoal">Collection</p>
      <SlotPicker maxAdvanceOrderDays={maxAdvanceOrderDays} value={slot} onChange={setSlot} />
      {maxAdvanceOrderDays > 0 && (
        <p className="mt-2 text-sm text-brand-red">Snoek orders must be placed at least {maxAdvanceOrderDays} days in advance.</p>
      )}

      <label className="mt-4 block font-bold text-charcoal">Notes (optional)</label>
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-md border border-charcoal/20 p-3" rows={2} />

      <p className="mt-6 font-bold text-charcoal">Payment: Pay when collecting (Cash or Immediate EFT)</p>

      {error && <p className="mt-4 text-brand-red font-bold">{error}</p>}

      <button
        onClick={handleSubmit}
        disabled={!canSubmit}
        className="mt-6 w-full rounded-md bg-brand-red py-4 font-bold text-cream disabled:opacity-40"
      >
        {submitting ? 'Placing order…' : `Confirm Order — R${subtotal}`}
      </button>
    </div>
  )
}
