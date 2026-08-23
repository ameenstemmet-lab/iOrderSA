import { createServiceRoleClient } from '@/lib/supabase/server'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockGetAllOrders, mockGetOrderItemsByOrderIds, mockGetOrderItemOptionsByOrderItemIds } from '@/lib/mock/repo'
import { AutoRefresh } from '@/components/order/AutoRefresh'
import { DashboardClient } from './DashboardClient'

export const dynamic = 'force-dynamic'

export default async function AdminDashboardPage() {
  // Not date-filtered: an order awaiting approval must show up here the
  // moment it's placed, even if its collection date is days away — a
  // dashboard scoped to "today's collection date" would hide it entirely
  // until the day it's due, defeating the point of the approval alert.
  let orders, items, itemOptions
  if (MOCK_MODE) {
    orders = mockGetAllOrders()
    items = mockGetOrderItemsByOrderIds(orders.map((o) => o.id))
    itemOptions = mockGetOrderItemOptionsByOrderItemIds(items.map((i) => i.id))
  } else {
    const supabase = createServiceRoleClient()
    orders = (await supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(200)).data ?? []
    const orderIds = orders.map((o) => o.id)
    items = (await supabase.from('order_items').select('*').in('order_id', orderIds)).data ?? []
    itemOptions = (await supabase.from('order_item_options').select('*').in('order_item_id', items.map((i) => i.id))).data ?? []
  }

  const today = new Date().toISOString().slice(0, 10)
  const revenue = orders
    .filter((o) => o.collection_date === today && o.status !== 'cancelled' && o.status !== 'rejected')
    .reduce((sum, o) => sum + Number(o.total), 0)

  return (
    <div>
      <AutoRefresh intervalMs={30000} />
      <h1 className="text-2xl font-black text-charcoal">Orders</h1>
      <DashboardClient orders={orders} items={items} itemOptions={itemOptions} revenue={revenue} />
    </div>
  )
}
