import { NextRequest, NextResponse } from 'next/server'
import { createServerComponentClient, createServiceRoleClient } from '@/lib/supabase/server'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockCreateMenuItem, mockGetPrimaryRestaurant } from '@/lib/mock/repo'

export async function POST(req: NextRequest) {
  const body = await req.json()

  if (MOCK_MODE) {
    const item = mockCreateMenuItem({
      restaurantId: mockGetPrimaryRestaurant().id,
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
  // TODO(multi-tenant): resolves to The Braai Joint until admin routes carry
  // a restaurant slug (see the admin multi-tenant plan) — this whole route
  // moves under /[restaurant-slug]/admin/menu at that point anyway.
  const { data: restaurant } = await supabase.from('restaurants').select('id').eq('slug', 'the-braai-joint').single()
  const { data, error } = await supabase
    .from('menu_items')
    .insert({
      restaurant_id: restaurant?.id,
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
