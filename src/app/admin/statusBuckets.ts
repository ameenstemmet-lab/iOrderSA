import type { OrderStatus } from '@/lib/supabase/types'

export type StatusBucket = { key: string; label: string; statuses: OrderStatus[] }

export const STATUS_BUCKETS: StatusBucket[] = [
  { key: 'new', label: 'NEW — AWAITING APPROVAL', statuses: ['received'] },
  { key: 'accepted', label: 'ACCEPTED', statuses: ['accepted'] },
  { key: 'preparing', label: 'PREPARING', statuses: ['preparing'] },
  { key: 'ready', label: 'READY', statuses: ['ready'] },
  { key: 'collected', label: 'COLLECTED', statuses: ['collected'] },
  { key: 'cancelled', label: 'CANCELLED', statuses: ['cancelled', 'rejected'] },
]
