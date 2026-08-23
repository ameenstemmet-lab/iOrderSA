import type { OrderStatus } from '@/lib/supabase/types'

export type { OrderStatus }

export type OrderSummary = {
  orderNumber: string
  status: OrderStatus
  collectionDate: string
  collectionTime: string
  total: number
  items: Array<{ itemName: string; quantity: number; options: string[] }>
}
