'use client'

import { useState } from 'react'
import { OrderStatusActions } from './OrderStatusActions'
import { ElapsedTimer } from '@/components/order/ElapsedTimer'
import { STATUS_BUCKETS } from '../statusBuckets'
import type { OrderRow, OrderItemRow, OrderItemOptionRow } from '@/lib/supabase/types'

const FINAL_STATUSES = ['collected', 'cancelled', 'rejected']

export function OrdersClient({
  orders,
  items,
  itemOptions,
}: {
  orders: OrderRow[]
  items: OrderItemRow[]
  itemOptions: OrderItemOptionRow[]
}) {
  const [filter, setFilter] = useState<string | null>(null)

  const countFor = (statuses: string[]) => orders.filter((o) => statuses.includes(o.status)).length

  const visibleOrders = filter ? orders.filter((o) => STATUS_BUCKETS.find((b) => b.key === filter)?.statuses.includes(o.status)) : orders

  return (
    <div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          onClick={() => setFilter(null)}
          className={`rounded-full px-4 py-2 text-sm font-bold ${filter === null ? 'bg-brand-red text-cream' : 'bg-white text-charcoal/70'}`}
        >
          All ({orders.length})
        </button>
        {STATUS_BUCKETS.map((bucket) => (
          <button
            key={bucket.key}
            onClick={() => setFilter(filter === bucket.key ? null : bucket.key)}
            className={`rounded-full px-4 py-2 text-sm font-bold ${filter === bucket.key ? 'bg-brand-red text-cream' : 'bg-white text-charcoal/70'}`}
          >
            {bucket.label} ({countFor(bucket.statuses)})
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {visibleOrders.map((order) => {
          const orderItems = items.filter((i) => i.order_id === order.id)
          return (
            <div key={order.id} className="rounded-lg bg-white p-4 shadow-sm">
              <div className="flex justify-between">
                <p className="font-black text-brand-red">{order.order_number}</p>
                <p className="text-sm font-bold uppercase text-charcoal/60">{order.status}</p>
              </div>
              <p className="text-sm text-charcoal/70">{order.customer_name} · {order.customer_phone}</p>
              <p className="text-sm text-charcoal/70">Collect: {order.collection_date} at {order.collection_time.slice(0, 5)}</p>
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
              <p className="mt-1 font-bold text-charcoal">Total: R{order.total}</p>
              <OrderStatusActions orderId={order.id} status={order.status} />
            </div>
          )
        })}
        {visibleOrders.length === 0 && <p className="text-charcoal/60">No orders here.</p>}
      </div>
    </div>
  )
}
