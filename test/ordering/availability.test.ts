import { describe, it, expect } from 'vitest'
import { resolveAvailableItems } from '@/lib/ordering/availability'

describe('resolveAvailableItems', () => {
  const items = [
    { id: 'item-1', is_available: true },
    { id: 'item-2', is_available: true },
    { id: 'item-3', is_available: false },
  ]

  it('includes an item with no availability row for the branch (default available)', () => {
    const result = resolveAvailableItems(items, [], 'branch-a')
    expect(result.map((i) => i.id)).toEqual(['item-1', 'item-2'])
  })

  it('excludes an item a branch row marks unavailable', () => {
    const rows = [{ branch_id: 'branch-a', menu_item_id: 'item-1', is_available: false }]
    const result = resolveAvailableItems(items, rows, 'branch-a')
    expect(result.map((i) => i.id)).toEqual(['item-2'])
  })

  it('ignores rows for a different branch', () => {
    const rows = [{ branch_id: 'branch-b', menu_item_id: 'item-1', is_available: false }]
    const result = resolveAvailableItems(items, rows, 'branch-a')
    expect(result.map((i) => i.id)).toEqual(['item-1', 'item-2'])
  })

  it('never includes an item that is unavailable restaurant-wide, regardless of branch rows', () => {
    const rows = [{ branch_id: 'branch-a', menu_item_id: 'item-3', is_available: true }]
    const result = resolveAvailableItems(items, rows, 'branch-a')
    expect(result.map((i) => i.id)).toEqual(['item-1', 'item-2'])
  })
})
