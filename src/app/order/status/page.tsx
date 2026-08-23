'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { StatusTimeline } from '@/components/order/StatusTimeline'
import { getRecentOrders, type RecentOrderRef } from '@/lib/orders/recentOrders'
import type { OrderSummary } from '@/types/order'

const FINAL_STATUSES = ['collected', 'cancelled', 'rejected']
const POLL_INTERVAL_MS = 30000

async function lookupOrder(num: string, ph: string): Promise<{ ok: boolean; data: OrderSummary | { error: string } }> {
  const res = await fetch(`/api/orders/${encodeURIComponent(num.trim())}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: ph.replace(/\s/g, '') }),
  })
  const data = await res.json()
  return { ok: res.ok, data }
}

function RemoteOrderCard({ orderNumber, phone }: RecentOrderRef) {
  const [result, setResult] = useState<OrderSummary | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    lookupOrder(orderNumber, phone).then(({ ok, data }) => {
      if (cancelled) return
      if (ok) setResult(data as OrderSummary)
      else setError((data as { error: string }).error ?? 'Order not found.')
    })
    return () => {
      cancelled = true
    }
  }, [orderNumber, phone])

  // Separate effect (keyed on status, not a fixed interval) so polling stops
  // once the order reaches a final state, and restarts cleanly if it hasn't.
  useEffect(() => {
    if (!result || FINAL_STATUSES.includes(result.status)) return
    const id = setInterval(async () => {
      const { ok, data } = await lookupOrder(orderNumber, phone)
      if (ok) setResult(data as OrderSummary)
    }, POLL_INTERVAL_MS)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result?.status])

  if (error) return null // e.g. preview-mode data reset — don't clutter the list with a dead entry
  if (!result) return <p className="text-charcoal/60">Loading {orderNumber}…</p>

  return (
    <div className="rounded-lg bg-white p-4 shadow-sm">
      <p className="font-black text-xl text-brand-red">{result.orderNumber}</p>
      <p className="text-charcoal/70">Collection: {result.collectionDate} at {result.collectionTime.slice(0, 5)}</p>
      <p className="text-charcoal/70">Total: R{result.total}</p>
      <div className="mt-4"><StatusTimeline status={result.status} /></div>
    </div>
  )
}

function ManualLookupForm() {
  const [orderNumber, setOrderNumber] = useState('')
  const [phone, setPhone] = useState('')
  const [result, setResult] = useState<OrderSummary | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleLookup = async () => {
    setError(null)
    setResult(null)
    const { ok, data } = await lookupOrder(orderNumber, phone)
    if (!ok) {
      setError((data as { error: string }).error ?? 'Order not found.')
      return
    }
    setResult(data as OrderSummary)
  }

  return (
    <div>
      <input value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="Order number, e.g. BJ-1001" className="mt-4 w-full rounded-md border border-charcoal/20 p-3" />
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile number" className="mt-3 w-full rounded-md border border-charcoal/20 p-3" />
      <button onClick={handleLookup} className="mt-4 w-full rounded-md bg-brand-red py-3 font-bold text-cream">Check Status</button>
      {error && <p className="mt-4 text-brand-red font-bold">{error}</p>}
      {result && (
        <div className="mt-6">
          <p className="font-black text-xl">{result.orderNumber}</p>
          <p className="text-charcoal/70">Collection: {result.collectionDate} at {result.collectionTime.slice(0, 5)}</p>
          <p className="text-charcoal/70">Total: R{result.total}</p>
          <div className="mt-4"><StatusTimeline status={result.status} /></div>
        </div>
      )}
    </div>
  )
}

export default function OrderStatusPage() {
  const [recent, setRecent] = useState<RecentOrderRef[] | null>(null)
  const [showManual, setShowManual] = useState(false)

  useEffect(() => {
    // Must run post-mount: localStorage is unavailable during SSR, so reading it
    // synchronously would produce a server/client hydration mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecent(getRecentOrders())
  }, [])

  return (
    <div className="mx-auto max-w-md p-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-black text-charcoal">Track Your Order</h1>
        <Link href="/order" className="shrink-0 rounded-md bg-brand-red px-4 py-2 text-sm font-bold text-cream hover:bg-red-800 transition-colors">
          New Order
        </Link>
      </div>

      {recent === null ? null : recent.length > 0 ? (
        <>
          <div className="mt-4 flex flex-col gap-3">
            {recent.map((ref) => (
              <RemoteOrderCard key={ref.orderNumber} {...ref} />
            ))}
          </div>
          <button onClick={() => setShowManual((v) => !v)} className="mt-4 text-sm font-bold text-brand-red">
            {showManual ? 'Hide' : 'Track a different order'}
          </button>
          {showManual && <ManualLookupForm />}
        </>
      ) : (
        <>
          <p className="mt-2 text-charcoal/60">Enter your order number and mobile number to check its status.</p>
          <ManualLookupForm />
        </>
      )}
    </div>
  )
}
