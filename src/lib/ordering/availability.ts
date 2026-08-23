import type { BranchItemAvailabilityRow } from '@/lib/supabase/types'

// A menu item is available at a branch unless a row here says otherwise —
// no row means available (see supabase/migrations/0001_schema.sql).
export function resolveAvailableItems<T extends { id: string; is_available: boolean }>(
  items: T[],
  availabilityRows: BranchItemAvailabilityRow[],
  branchId: string,
): T[] {
  return items.filter((item) => {
    if (!item.is_available) return false
    const override = availabilityRows.find((r) => r.branch_id === branchId && r.menu_item_id === item.id)
    return override ? override.is_available : true
  })
}
