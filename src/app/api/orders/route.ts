import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { createOrderSchema } from '@/lib/ordering/validation'
import { isCollectionDateValid } from '@/lib/ordering/snoek'
import { lineTotal, basketTotal } from '@/lib/ordering/pricing'
import { generateSlotsForDate } from '@/lib/ordering/slots'
import { MOCK_MODE } from '@/lib/mock/enabled'
import {
  mockGetBusinessSettings,
  mockGetItemsByIds,
  mockGetOptionGroupsByItemIds,
  mockGetOptionsByGroupIds,
  mockGetBusinessHours,
  mockGetDateOverrides,
  mockCountOrdersForSlot,
  mockCreateOrder,
} from '@/lib/mock/repo'

export async function POST(req: NextRequest) {
  const json = await req.json()
  const parsed = createOrderSchema.safeParse(json)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid order' }, { status: 400 })
  }
  const body = parsed.data
  const supabase = MOCK_MODE ? null : createServiceRoleClient()

  // TODO(multi-tenant): .single() only works while business_settings has
  // exactly one row (The Braai Joint's, seeded in Task 5/2 of the
  // multi-tenant-data-model plan). Scope this to a branch resolved from the
  // request URL once /[restaurant-slug]/[branch-slug] routing exists.
  const settings = MOCK_MODE ? mockGetBusinessSettings() : (await supabase!.from('business_settings').select('*').single()).data
  if (!settings || !settings.accepting_orders) {
    return NextResponse.json({ error: 'We are not accepting online orders right now.' }, { status: 409 })
  }

  const menuItemIds = body.lines.map((l) => l.menuItemId)
  let items, groups, options
  if (MOCK_MODE) {
    items = mockGetItemsByIds(menuItemIds)
    groups = mockGetOptionGroupsByItemIds(menuItemIds)
    options = mockGetOptionsByGroupIds(groups.map((g) => g.id))
  } else {
    items = (await supabase!.from('menu_items').select('*').in('id', menuItemIds)).data
    groups = (await supabase!.from('menu_option_groups').select('*').in('menu_item_id', menuItemIds)).data
    options = (
      await supabase!
        .from('menu_options')
        .select('*')
        .in('option_group_id', (groups ?? []).map((g) => g.id))
    ).data
  }

  for (const line of body.lines) {
    const item = items?.find((i) => i.id === line.menuItemId)
    if (!item || !item.is_available) {
      return NextResponse.json({ error: `${item?.name ?? 'An item'} in your basket is no longer available.` }, { status: 409 })
    }
    const itemGroups = (groups ?? []).filter((g) => g.menu_item_id === item.id)
    for (const g of itemGroups.filter((g) => g.is_required)) {
      const hasSelection = line.optionIds.some((id) => (options ?? []).some((o) => o.id === id && o.option_group_id === g.id))
      if (!hasSelection) {
        return NextResponse.json({ error: `Please choose a ${g.name} for ${item.name}.` }, { status: 400 })
      }
    }
  }

  const maxAdvanceOrderDays = Math.max(0, ...body.lines.map((l) => items?.find((i) => i.id === l.menuItemId)?.advance_order_days ?? 0))
  if (!isCollectionDateValid(body.collectionDate, new Date(), maxAdvanceOrderDays)) {
    return NextResponse.json(
      { error: `Snoek orders must be placed at least ${maxAdvanceOrderDays} days in advance.` },
      { status: 400 },
    )
  }

  const hours = MOCK_MODE ? mockGetBusinessHours() : (await supabase!.from('business_hours').select('*')).data
  const overrides = MOCK_MODE ? mockGetDateOverrides() : (await supabase!.from('date_overrides').select('*')).data
  const slotTimes = generateSlotsForDate(
    body.collectionDate,
    (hours ?? []).map((h) => ({ dayOfWeek: h.day_of_week, openTime: h.open_time, closeTime: h.close_time, isOpen: h.is_open })),
    (overrides ?? []).map((o) => ({ date: o.date, isClosed: o.is_closed, openTime: o.open_time, closeTime: o.close_time })),
    settings.slot_duration_minutes,
  )
  if (!slotTimes.includes(body.collectionTime)) {
    return NextResponse.json({ error: 'That collection time is not available.' }, { status: 400 })
  }

  const existingCount = MOCK_MODE
    ? mockCountOrdersForSlot(body.collectionDate, body.collectionTime)
    : (
        await supabase!
          .from('orders')
          .select('*', { count: 'exact', head: true })
          .eq('collection_date', body.collectionDate)
          .eq('collection_time', body.collectionTime)
          .not('status', 'in', '(cancelled,rejected)')
      ).count
  if ((existingCount ?? 0) >= settings.max_orders_per_slot) {
    return NextResponse.json({ error: 'That collection slot just filled up. Please choose another time.' }, { status: 409 })
  }

  const pricedLines = body.lines.map((line) => {
    const item = items!.find((i) => i.id === line.menuItemId)!
    const chosen = line.optionIds
      .map((id) => (options ?? []).find((o) => o.id === id))
      .filter((o): o is NonNullable<typeof o> => !!o)
      .map((o) => {
        const group = (groups ?? []).find((g) => g.id === o.option_group_id)!
        return { groupName: group.name, label: o.label, priceDelta: Number(o.price_delta) }
      })
    return {
      itemId: item.id,
      itemName: item.name,
      unitPrice: Number(item.price),
      quantity: line.quantity,
      options: chosen,
      lineTotal: lineTotal({ itemName: item.name, unitPrice: Number(item.price), quantity: line.quantity, options: chosen }),
    }
  })
  const total = basketTotal(pricedLines.map((l) => ({ itemName: l.itemName, unitPrice: l.unitPrice, quantity: l.quantity, options: l.options })))

  if (MOCK_MODE) {
    const { orderNumber } = mockCreateOrder({
      branchId: settings.branch_id,
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      collectionDate: body.collectionDate,
      collectionTime: body.collectionTime,
      notes: body.notes,
      total,
      lines: pricedLines,
    })
    return NextResponse.json({ orderNumber, total }, { status: 201 })
  }

  const orderNumber = `${settings.order_prefix}-${settings.order_number_next}`
  await supabase!.from('business_settings').update({ order_number_next: settings.order_number_next + 1 }).eq('branch_id', settings.branch_id)

  const { data: order, error: orderError } = await supabase!
    .from('orders')
    .insert({
      branch_id: settings.branch_id,
      order_number: orderNumber,
      customer_name: body.customerName,
      customer_phone: body.customerPhone,
      collection_date: body.collectionDate,
      collection_time: body.collectionTime,
      notes: body.notes,
      subtotal: total,
      total,
      status: 'received',
    })
    .select()
    .single()
  if (orderError || !order) {
    return NextResponse.json({ error: 'Could not place order. Please try again.' }, { status: 500 })
  }

  for (const line of pricedLines) {
    const { data: orderItem } = await supabase!
      .from('order_items')
      .insert({
        order_id: order.id,
        menu_item_id: line.itemId,
        item_name: line.itemName,
        unit_price: line.unitPrice,
        quantity: line.quantity,
        line_total: line.lineTotal,
      })
      .select()
      .single()
    if (orderItem && line.options.length > 0) {
      await supabase!.from('order_item_options').insert(
        line.options.map((o) => ({
          order_item_id: orderItem.id,
          group_name: o.groupName,
          option_label: o.label,
          price_delta: o.priceDelta,
        })),
      )
    }
  }

  await supabase!.from('order_status_history').insert({ order_id: order.id, status: 'received', changed_by: 'customer' })

  return NextResponse.json({ orderNumber, total }, { status: 201 })
}
