'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

const TRANSITIONS: Record<string, Array<{ to: string; label: string }>> = {
  received: [{ to: 'accepted', label: 'Accept' }, { to: 'rejected', label: 'Reject' }],
  accepted: [{ to: 'preparing', label: 'Start Preparing' }, { to: 'cancelled', label: 'Cancel' }],
  preparing: [{ to: 'ready', label: 'Mark Ready' }, { to: 'cancelled', label: 'Cancel' }],
  ready: [{ to: 'collected', label: 'Mark Collected' }],
}

export function OrderStatusActions({ orderId, status }: { orderId: string; status: string }) {
  const router = useRouter()
  const [updating, setUpdating] = useState(false)
  const options = TRANSITIONS[status] ?? []
  if (options.length === 0) return null

  const handle = async (to: string) => {
    setUpdating(true)
    await fetch(`/api/admin/orders/${orderId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: to }),
    })
    setUpdating(false)
    router.refresh()
  }

  return (
    <div className="mt-2 flex gap-2">
      {options.map((o) => (
        <button key={o.to} disabled={updating} onClick={() => handle(o.to)} className="rounded-md bg-brand-red px-3 py-1.5 text-sm font-bold text-cream disabled:opacity-40">
          {o.label}
        </button>
      ))}
    </div>
  )
}
