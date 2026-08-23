import { NextRequest, NextResponse } from 'next/server'
import { createServerComponentClient, createServiceRoleClient } from '@/lib/supabase/server'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockUpdateMenuItem, mockDeleteMenuItem } from '@/lib/mock/repo'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json()
  const updates: Record<string, unknown> = {}
  if ('name' in body) updates.name = body.name
  if ('description' in body) updates.description = body.description
  if ('price' in body) updates.price = body.price
  if ('isAvailable' in body) updates.is_available = body.isAvailable
  if ('imageUrl' in body) updates.image_url = body.imageUrl
  if ('advanceOrderDays' in body) updates.advance_order_days = body.advanceOrderDays

  if (MOCK_MODE) {
    mockUpdateMenuItem(id, updates)
    return NextResponse.json({ ok: true })
  }

  const authClient = await createServerComponentClient()
  const { data: { user } } = await authClient.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = createServiceRoleClient()
  const { error } = await supabase.from('menu_items').update(updates).eq('id', id)
  if (error) return NextResponse.json({ error: 'Could not update item' }, { status: 500 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  if (MOCK_MODE) {
    mockDeleteMenuItem(id)
    return NextResponse.json({ ok: true })
  }

  const authClient = await createServerComponentClient()
  const { data: { user } } = await authClient.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = createServiceRoleClient()
  const { error } = await supabase.from('menu_items').delete().eq('id', id)
  if (error) return NextResponse.json({ error: 'Could not delete item' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
