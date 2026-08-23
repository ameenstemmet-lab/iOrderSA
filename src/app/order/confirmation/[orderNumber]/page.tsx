import Link from 'next/link'
import { StatusTimeline } from '@/components/order/StatusTimeline'
import { AutoRefresh } from '@/components/order/AutoRefresh'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockGetOrderByNumber } from '@/lib/mock/repo'

export default async function ConfirmationPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params
  const order = MOCK_MODE
    ? mockGetOrderByNumber(orderNumber)
    : (await createServiceRoleClient().from('orders').select('*').eq('order_number', orderNumber).single()).data

  if (!order) {
    return <p className="p-6 text-center text-brand-red font-bold">Order not found.</p>
  }

  const isFinal = ['collected', 'cancelled', 'rejected'].includes(order.status)

  return (
    <div className="mx-auto max-w-md p-6 text-center">
      {!isFinal && <AutoRefresh intervalMs={30000} />}
      <h1 className="text-3xl font-black text-charcoal">ORDER CONFIRMED 🔥</h1>
      <p className="mt-2 text-charcoal/70">Thank you, {order.customer_name}!</p>
      <p className="mt-6 text-4xl font-black text-brand-red">{order.order_number}</p>
      <p className="mt-4 font-bold text-charcoal">
        Collection: {order.collection_date} at {order.collection_time.slice(0, 5)}
      </p>
      <p className="mt-1 font-bold text-charcoal">Total: R{order.total}</p>
      <p className="mt-1 text-charcoal/70">Payment: Pay when collecting</p>
      <p className="mt-1 text-charcoal/70">Location: The Braai Joint — Kenwyn</p>
      <div className="mt-8 text-left">
        <StatusTimeline status={order.status} />
      </div>
      <Link
        href="/order"
        className="mt-8 inline-block w-full rounded-md bg-brand-red py-3 font-bold text-cream hover:bg-red-800 transition-colors"
      >
        Place a New Order
      </Link>
    </div>
  )
}
