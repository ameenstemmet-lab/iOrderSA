'use client'

import { useEffect, useRef, useState } from 'react'
import { OrderStatusActions } from './orders/OrderStatusActions'
import { ElapsedTimer } from '@/components/order/ElapsedTimer'
import { playNotificationSound } from '@/lib/audio/alert'
import { STATUS_BUCKETS as BUCKETS, type StatusBucket } from './statusBuckets'
import type { OrderRow, OrderItemRow, OrderItemOptionRow } from '@/lib/supabase/types'

const FINAL_STATUSES = ['collected', 'cancelled', 'rejected']

export function DashboardClient({
  orders,
  items,
  itemOptions,
  revenue,
}: {
  orders: OrderRow[]
  items: OrderItemRow[]
  itemOptions: OrderItemOptionRow[]
  revenue: number
}) {
  const [filter, setFilter] = useState<string | null>(null)

  const countFor = (bucket: StatusBucket) => orders.filter((o) => bucket.statuses.includes(o.status)).length
  const newCount = countFor(BUCKETS[0])

  const receivedIds = orders.filter((o) => o.status === 'received').map((o) => o.id)
  const knownReceivedIds = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (knownReceivedIds.current === null) {
      // First render establishes the baseline — don't alarm for orders that were already pending.
      knownReceivedIds.current = new Set(receivedIds)
      return
    }
    const hasNewArrival = receivedIds.some((id) => !knownReceivedIds.current!.has(id))
    if (hasNewArrival) playNotificationSound()
    knownReceivedIds.current = new Set(receivedIds)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receivedIds.join(',')])

  const visibleOrders = (filter ? orders.filter((o) => BUCKETS.find((b) => b.key === filter)?.statuses.includes(o.status)) : orders)
    .slice()
    .sort((a, b) => b.created_at.localeCompare(a.created_at))

  return (
    <div>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {BUCKETS.map((bucket) => {
          const isActive = filter === bucket.key
          const isNewAndUrgent = bucket.key === 'new' && newCount > 0
          return (
            <button
              key={bucket.key}
              onClick={() => setFilter(isActive ? null : bucket.key)}
              className={`rounded-lg p-6 text-center shadow-sm text-left transition-colors ${
                isActive ? 'bg-brand-red text-cream' : 'bg-white'
              } ${isNewAndUrgent && !isActive ? 'ring-2 ring-brand-red animate-pulse' : ''}`}
            >
              <p className={`text-3xl font-black text-center ${isActive ? 'text-cream' : 'text-brand-red'}`}>{countFor(bucket)}</p>
              <p className={`mt-1 text-sm font-bold text-center ${isActive ? 'text-cream/80' : 'text-charcoal/60'}`}>{bucket.label}</p>
            </button>
          )
        })}
        <div className="rounded-lg bg-white p-6 text-center shadow-sm">
          <p className="text-3xl font-black text-brand-red">R{revenue}</p>
          <p className="mt-1 text-sm font-bold text-charcoal/60">TODAY&apos;S REVENUE</p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h2 className="font-bold text-charcoal/70">{filter ? BUCKETS.find((b) => b.key === filter)?.label : 'All Orders'}</h2>
        {filter && (
          <button onClick={() => setFilter(null)} className="text-sm font-bold text-brand-red">
            Show all
          </button>
        )}
      </div>
      <div className="mt-2 flex flex-col gap-3">
        {visibleOrders.map((order) => {
          const orderItems = items.filter((i) => i.order_id === order.id)
          return (
            <div
              key={order.id}
              className={`rounded-lg bg-white p-4 shadow-sm ${order.status === 'received' ? 'border-l-4 border-brand-red' : ''}`}
            >
              <div className="flex items-center justify-between">
                <p className="font-black text-brand-red">{order.order_number}</p>
                <p className="text-sm font-bold uppercase text-charcoal/60">
                  {order.status === 'received' ? 'Awaiting approval' : order.status}
                </p>
              </div>
              <p className="text-sm text-charcoal/70">{order.customer_name} · {order.customer_phone}</p>
              <p className="text-sm text-charcoal/70">
                Collect: {order.collection_date} at {order.collection_time.slice(0, 5)} · R{order.total}
              </p>
              <p className="text-sm text-charcoal/70">
                Received {new Date(order.created_at).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}
                {!FINAL_STATUSES.includes(order.status) && (
                  <>
                    {' · '}
                    <ElapsedTimer since={order.created_at} />
                  </>
                )}
              </p>
              <ul className="mt-2 text-sm text-charcoal">
                {orderItems.map((i) => (
                  <li key={i.id}>
                    {i.quantity} × {i.item_name}
                    {itemOptions.filter((o) => o.order_item_id === i.id).map((o) => ` — ${o.option_label}`).join('')}
                  </li>
                ))}
              </ul>
              {order.notes && <p className="mt-1 text-sm italic text-charcoal/60">Note: {order.notes}</p>}
              <OrderStatusActions orderId={order.id} status={order.status} />
            </div>
          )
        })}
        {visibleOrders.length === 0 && <p className="text-charcoal/60">No orders here.</p>}
      </div>
    </div>
  )
}
