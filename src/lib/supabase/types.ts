export type RestaurantRow = {
  id: string
  name: string
  slug: string
  logo_url: string | null
  brand_primary_color: string | null
  brand_accent_color: string | null
  whatsapp_number: string
  subscription_status: string
}
export type BranchRow = {
  id: string
  restaurant_id: string
  name: string
  slug: string
  address: string
  phone: string
  is_active: boolean
}
export type MenuCategoryRow = { id: string; restaurant_id: string; name: string; sort_order: number; is_active: boolean }
export type MenuItemRow = {
  id: string
  restaurant_id: string
  category_id: string
  name: string
  description: string
  price: number
  image_url: string | null
  is_available: boolean
  advance_order_days: number
  sort_order: number
}
export type MenuOptionGroupRow = {
  id: string
  restaurant_id: string
  menu_item_id: string
  name: string
  selection_type: 'single' | 'multi'
  is_required: boolean
  sort_order: number
}
export type MenuOptionRow = { id: string; restaurant_id: string; option_group_id: string; label: string; price_delta: number; sort_order: number }
export type BranchItemAvailabilityRow = { branch_id: string; menu_item_id: string; is_available: boolean }
export type BusinessHoursRow = { branch_id: string; day_of_week: number; open_time: string | null; close_time: string | null; is_open: boolean }
export type DateOverrideRow = { branch_id: string; date: string; is_closed: boolean; open_time: string | null; close_time: string | null; note: string | null }
export type BusinessSettingsRow = {
  branch_id: string
  slot_duration_minutes: number
  max_orders_per_slot: number
  order_prefix: string
  order_number_next: number
  accepting_orders: boolean
}
export type OrderStatus = 'received' | 'accepted' | 'preparing' | 'ready' | 'collected' | 'rejected' | 'cancelled'
export type OrderRow = {
  id: string
  branch_id: string
  order_number: string
  customer_name: string
  customer_phone: string
  collection_date: string
  collection_time: string
  status: OrderStatus
  notes: string
  subtotal: number
  total: number
  payment_method: 'pay_on_collection'
  created_at: string
}
export type OrderItemRow = { id: string; order_id: string; menu_item_id: string | null; item_name: string; unit_price: number; quantity: number; line_total: number }
export type OrderItemOptionRow = { id: string; order_item_id: string; group_name: string; option_label: string; price_delta: number }
export type AdminRow = { id: string; display_name: string; restaurant_id: string | null; role: 'platform_admin' | 'restaurant_owner' }
