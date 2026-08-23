// Query/mutation helpers over the file-backed mock store (see persistence.ts),
// shaped to drop straight into the same variables the real Supabase queries
// produce. Every call re-reads the file so it stays correct across Next.js's
// separate module instances for pages vs route handlers (see persistence.ts).
import { randomUUID } from 'crypto'
import { readStore, writeStore } from './persistence'
import type { OrderStatus } from '@/lib/supabase/types'

export function mockGetPrimaryRestaurant() {
  return readStore().restaurants[0]
}

export function mockGetActiveCategories() {
  return readStore().categories.filter((c) => c.is_active).sort((a, b) => a.sort_order - b.sort_order)
}

export function mockGetAllCategories() {
  return [...readStore().categories].sort((a, b) => a.sort_order - b.sort_order)
}

export function mockGetAvailableItems() {
  return readStore().items.filter((i) => i.is_available).sort((a, b) => a.sort_order - b.sort_order)
}

export function mockGetAllItems() {
  return [...readStore().items].sort((a, b) => a.sort_order - b.sort_order)
}

export function mockGetAllOptionGroups() {
  return [...readStore().optionGroups].sort((a, b) => a.sort_order - b.sort_order)
}

export function mockGetAllOptions() {
  return [...readStore().options].sort((a, b) => a.sort_order - b.sort_order)
}

export function mockGetItemsByIds(ids: string[]) {
  return readStore().items.filter((i) => ids.includes(i.id))
}

export function mockGetOptionGroupsByItemIds(itemIds: string[]) {
  return readStore().optionGroups.filter((g) => itemIds.includes(g.menu_item_id))
}

export function mockGetOptionsByGroupIds(groupIds: string[]) {
  return readStore().options.filter((o) => groupIds.includes(o.option_group_id))
}

export function mockGetBusinessSettings() {
  return readStore().businessSettings
}

export function mockUpdateBusinessSettings(patch: Record<string, unknown>) {
  const store = readStore()
  Object.assign(store.businessSettings, patch)
  writeStore(store)
}

export function mockGetBusinessHours() {
  return [...readStore().businessHours]
}

export function mockUpdateBusinessHours(hours: Array<{ day_of_week: number; open_time: string | null; close_time: string | null; is_open: boolean }>) {
  const store = readStore()
  for (const h of hours) {
    const row = store.businessHours.find((r) => r.day_of_week === h.day_of_week)
    if (row) Object.assign(row, { open_time: h.open_time, close_time: h.close_time, is_open: h.is_open })
  }
  writeStore(store)
}

export function mockGetDateOverrides() {
  return [...readStore().dateOverrides]
}

export function mockUpsertDateOverrides(overrides: Array<{ date: string; is_closed: boolean; open_time: string | null; close_time: string | null; note: string | null }>) {
  const store = readStore()
  for (const o of overrides) {
    const existing = store.dateOverrides.find((r) => r.date === o.date)
    if (existing) Object.assign(existing, o)
    else store.dateOverrides.push({ ...o, branch_id: store.businessSettings.branch_id })
  }
  writeStore(store)
}

export function mockDeleteDateOverride(date: string) {
  const store = readStore()
  store.dateOverrides = store.dateOverrides.filter((r) => r.date !== date)
  writeStore(store)
}

export function mockOrdersForDate(date: string) {
  return readStore().orders.filter((o) => o.collection_date === date && !['cancelled', 'rejected'].includes(o.status))
}

export function mockGetAllOrdersForDate(date: string) {
  return readStore().orders.filter((o) => o.collection_date === date)
}

export function mockCountOrdersForSlot(date: string, time: string) {
  return readStore().orders.filter(
    (o) => o.collection_date === date && o.collection_time.slice(0, 5) === time && !['cancelled', 'rejected'].includes(o.status),
  ).length
}

export function mockGetOrderByNumber(orderNumber: string) {
  return readStore().orders.find((o) => o.order_number === orderNumber) ?? null
}

export function mockGetAllOrders() {
  return [...readStore().orders].sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export function mockGetOrdersByStatusIn(statuses: OrderStatus[]) {
  return readStore()
    .orders.filter((o) => statuses.includes(o.status))
    .sort((a, b) => a.collection_time.localeCompare(b.collection_time))
}

export function mockGetOrderItemsByOrderIds(orderIds: string[]) {
  return readStore().orderItems.filter((i) => orderIds.includes(i.order_id))
}

export function mockGetOrderItemOptionsByOrderItemIds(orderItemIds: string[]) {
  return readStore().orderItemOptions.filter((o) => orderItemIds.includes(o.order_item_id))
}

export function mockUpdateOrderStatus(id: string, status: OrderStatus) {
  const store = readStore()
  const order = store.orders.find((o) => o.id === id)
  if (order) order.status = status
  writeStore(store)
}

export function mockCreateOrder(input: {
  branchId: string
  customerName: string
  customerPhone: string
  collectionDate: string
  collectionTime: string
  notes: string
  total: number
  lines: Array<{ itemId: string; itemName: string; unitPrice: number; quantity: number; lineTotal: number; options: Array<{ groupName: string; label: string; priceDelta: number }> }>
}) {
  const store = readStore()
  const settings = store.businessSettings
  const orderNumber = `${settings.order_prefix}-${settings.order_number_next}`
  settings.order_number_next += 1

  const orderId = randomUUID()
  store.orders.push({
    id: orderId,
    branch_id: input.branchId,
    order_number: orderNumber,
    customer_name: input.customerName,
    customer_phone: input.customerPhone,
    collection_date: input.collectionDate,
    collection_time: input.collectionTime,
    status: 'received',
    notes: input.notes,
    subtotal: input.total,
    total: input.total,
    payment_method: 'pay_on_collection',
    created_at: new Date().toISOString(),
  })

  for (const line of input.lines) {
    const orderItemId = randomUUID()
    store.orderItems.push({
      id: orderItemId,
      order_id: orderId,
      menu_item_id: line.itemId,
      item_name: line.itemName,
      unit_price: line.unitPrice,
      quantity: line.quantity,
      line_total: line.lineTotal,
    })
    for (const o of line.options) {
      store.orderItemOptions.push({
        id: randomUUID(),
        order_item_id: orderItemId,
        group_name: o.groupName,
        option_label: o.label,
        price_delta: o.priceDelta,
      })
    }
  }

  writeStore(store)
  return { orderNumber, total: input.total }
}

export function mockCreateMenuItem(input: { restaurantId: string; categoryId: string; name: string; description: string; price: number; advanceOrderDays: number; sortOrder: number }) {
  const store = readStore()
  const item = {
    id: randomUUID(),
    restaurant_id: input.restaurantId,
    category_id: input.categoryId,
    name: input.name,
    description: input.description,
    price: input.price,
    image_url: null,
    is_available: true,
    advance_order_days: input.advanceOrderDays,
    sort_order: input.sortOrder,
  }
  store.items.push(item)
  writeStore(store)
  return item
}

export function mockUpdateMenuItem(id: string, updates: Record<string, unknown>) {
  const store = readStore()
  const item = store.items.find((i) => i.id === id) as unknown as Record<string, unknown> | undefined
  if (item) Object.assign(item, updates)
  writeStore(store)
}

export function mockDeleteMenuItem(id: string) {
  const store = readStore()
  const index = store.items.findIndex((i) => i.id === id)
  if (index >= 0) store.items.splice(index, 1)
  writeStore(store)
}
