import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockGetOrderByNumber, mockGetOrderItemsByOrderIds, mockGetOrderItemOptionsByOrderItemIds } from '@/lib/mock/repo'

export async function POST(req: NextRequest, { params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params
  const { phone } = await req.json()

  const order = MOCK_MODE
    ? mockGetOrderByNumber(orderNumber)
    : (await createServiceRoleClient().from('orders').select('*').eq('order_number', orderNumber).single()).data
  if (!order || order.customer_phone !== phone) {
    return NextResponse.json({ error: 'No matching order found. Check your order number and phone number.' }, { status: 404 })
  }

  let orderItems, itemOptions
  if (MOCK_MODE) {
    orderItems = mockGetOrderItemsByOrderIds([order.id])
    itemOptions = mockGetOrderItemOptionsByOrderItemIds(orderItems.map((i) => i.id))
  } else {
    const supabase = createServiceRoleClient()
    orderItems = (await supabase.from('order_items').select('*').eq('order_id', order.id)).data
    itemOptions = (
      await supabase
        .from('order_item_options')
        .select('*')
        .in('order_item_id', (orderItems ?? []).map((i) => i.id))
    ).data
  }

  return NextResponse.json({
    orderNumber: order.order_number,
    status: order.status,
    collectionDate: order.collection_date,
    collectionTime: order.collection_time,
    total: Number(order.total),
    items: (orderItems ?? []).map((i) => ({
      itemName: i.item_name,
      quantity: i.quantity,
      options: (itemOptions ?? []).filter((o) => o.order_item_id === i.id).map((o) => o.option_label),
    })),
  })
}
