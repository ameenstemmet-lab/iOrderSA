import { NextRequest, NextResponse } from 'next/server'
import { createServerComponentClient, createServiceRoleClient } from '@/lib/supabase/server'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockCreateMenuItem } from '@/lib/mock/repo'

export async function POST(req: NextRequest) {
  const body = await req.json()

  if (MOCK_MODE) {
    const item = mockCreateMenuItem({
      categoryId: body.categoryId,
      name: body.name,
      description: body.description ?? '',
      price: body.price,
      advanceOrderDays: body.advanceOrderDays ?? 0,
      sortOrder: body.sortOrder ?? 0,
    })
    return NextResponse.json(item, { status: 201 })
  }

  const authClient = await createServerComponentClient()
  const { data: { user } } = await authClient.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = createServiceRoleClient()
  const { data, error } = await supabase
    .from('menu_items')
    .insert({
      category_id: body.categoryId,
      name: body.name,
      description: body.description ?? '',
      price: body.price,
      advance_order_days: body.advanceOrderDays ?? 0,
      sort_order: body.sortOrder ?? 0,
    })
    .select()
    .single()
  if (error) return NextResponse.json({ error: 'Could not create item' }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}
