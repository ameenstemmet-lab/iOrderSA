import { createServiceRoleClient } from '@/lib/supabase/server'
import { OrderStatusActions } from '../orders/OrderStatusActions'
import { ElapsedTimer } from '@/components/order/ElapsedTimer'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockGetOrdersByStatusIn, mockGetOrderItemsByOrderIds, mockGetOrderItemOptionsByOrderItemIds } from '@/lib/mock/repo'

export const dynamic = 'force-dynamic'

const ACTIVE_STATUSES = ['accepted', 'preparing', 'ready'] as const

export default async function KitchenPage() {
  let orders, items, itemOptions
  if (MOCK_MODE) {
    orders = mockGetOrdersByStatusIn([...ACTIVE_STATUSES])
    items = mockGetOrderItemsByOrderIds(orders.map((o) => o.id))
    itemOptions = mockGetOrderItemOptionsByOrderItemIds(items.map((i) => i.id))
  } else {
    const supabase = createServiceRoleClient()
    orders = (
      await supabase
        .from('orders')
        .select('*')
        .in('status', [...ACTIVE_STATUSES])
        .order('collection_time', { ascending: true })
    ).data
    const orderIds = (orders ?? []).map((o) => o.id)
    items = (await supabase.from('order_items').select('*').in('order_id', orderIds)).data
    itemOptions = (await supabase.from('order_item_options').select('*').in('order_item_id', (items ?? []).map((i) => i.id))).data
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {(orders ?? []).map((order) => {
        const orderItems = (items ?? []).filter((i) => i.order_id === order.id)
        return (
          <div key={order.id} className="rounded-xl bg-charcoal p-5 text-cream">
            <div className="flex justify-between text-2xl font-black">
              <span>#{order.order_number}</span>
              <span>{order.collection_time.slice(0, 5)}</span>
            </div>
            <p className="mt-1 text-sm text-cream/60">
              Received {new Date(order.created_at).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })} ·{' '}
              <ElapsedTimer since={order.created_at} />
            </p>
            <ul className="mt-3 space-y-1 text-lg">
              {orderItems.map((i) => (
                <li key={i.id}>
                  <p className="font-bold">{i.quantity} × {i.item_name}</p>
                  {(itemOptions ?? [])
                    .filter((o) => o.order_item_id === i.id)
                    .map((o) => (
                      <p key={o.id} className="ml-4 text-cream/70">— {o.option_label}</p>
                    ))}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xl font-black text-brand-gold">TOTAL R{order.total}</p>
            <div className="mt-3">
              <OrderStatusActions orderId={order.id} status={order.status} />
            </div>
          </div>
        )
      })}
      {(orders ?? []).length === 0 && <p className="text-charcoal/60">No active orders.</p>}
    </div>
  )
}
