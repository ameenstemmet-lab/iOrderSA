import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient, createServerComponentClient } from '@/lib/supabase/server'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockUpdateOrderStatus } from '@/lib/mock/repo'
import type { OrderStatus } from '@/lib/supabase/types'

const VALID_STATUSES = ['received', 'accepted', 'preparing', 'ready', 'collected', 'rejected', 'cancelled']

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { status } = await req.json()
  if (!VALID_STATUSES.includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
  }

  if (MOCK_MODE) {
    mockUpdateOrderStatus(id, status as OrderStatus)
    return NextResponse.json({ ok: true })
  }

  const authClient = await createServerComponentClient()
  const { data: { user } } = await authClient.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = createServiceRoleClient()
  const { error } = await supabase.from('orders').update({ status }).eq('id', id)
  if (error) return NextResponse.json({ error: 'Could not update order' }, { status: 500 })

  await supabase.from('order_status_history').insert({ order_id: id, status, changed_by: user.email ?? user.id })
  return NextResponse.json({ ok: true })
}
