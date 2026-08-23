import { describe, it, expect } from 'vitest'
import { lineTotal, basketTotal } from '@/lib/ordering/pricing'

describe('lineTotal', () => {
  it('multiplies (unit price + option deltas) by quantity', () => {
    const line = {
      itemName: 'Quarter Chicken and Chips + Naan',
      unitPrice: 80,
      quantity: 2,
      options: [{ groupName: 'Cut', label: 'Leg', priceDelta: 0 }],
    }
    expect(lineTotal(line)).toBe(160)
  })

  it('includes positive option price deltas', () => {
    const line = {
      itemName: 'Boerewors Roll',
      unitPrice: 30,
      quantity: 1,
      options: [{ groupName: 'Extra', label: 'Cheese', priceDelta: 10 }],
    }
    expect(lineTotal(line)).toBe(40)
  })
})

describe('basketTotal', () => {
  it('sums line totals across the basket', () => {
    const lines = [
      { itemName: 'A', unitPrice: 50, quantity: 1, options: [] },
      { itemName: 'B', unitPrice: 30, quantity: 2, options: [] },
    ]
    expect(basketTotal(lines)).toBe(110)
  })

  it('returns 0 for an empty basket', () => {
    expect(basketTotal([])).toBe(0)
  })
})
