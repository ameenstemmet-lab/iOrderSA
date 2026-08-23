import { createServiceRoleClient } from '@/lib/supabase/server'
import { OrdersClient } from './OrdersClient'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockGetAllOrders, mockGetOrderItemsByOrderIds, mockGetOrderItemOptionsByOrderItemIds } from '@/lib/mock/repo'

export const dynamic = 'force-dynamic'

export default async function AdminOrdersPage() {
  let orders, items, itemOptions
  if (MOCK_MODE) {
    orders = mockGetAllOrders().slice(0, 100)
    items = mockGetOrderItemsByOrderIds(orders.map((o) => o.id))
    itemOptions = mockGetOrderItemOptionsByOrderItemIds(items.map((i) => i.id))
  } else {
    const supabase = createServiceRoleClient()
    orders = (await supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(100)).data
    const orderIds = (orders ?? []).map((o) => o.id)
    items = (await supabase.from('order_items').select('*').in('order_id', orderIds)).data
    itemOptions = (await supabase.from('order_item_options').select('*').in('order_item_id', (items ?? []).map((i) => i.id))).data
  }

  return (
    <div>
      <h1 className="text-2xl font-black text-charcoal">Orders</h1>
      <OrdersClient orders={orders ?? []} items={items ?? []} itemOptions={itemOptions ?? []} />
    </div>
  )
}
