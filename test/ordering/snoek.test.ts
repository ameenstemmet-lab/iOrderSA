import { describe, it, expect } from 'vitest'
import { earliestCollectionDate, isCollectionDateValid } from '@/lib/ordering/snoek'

describe('earliestCollectionDate', () => {
  it('returns today when no advance days required', () => {
    expect(earliestCollectionDate(new Date('2026-08-19T10:00:00Z'), 0)).toBe('2026-08-19')
  })

  it('adds advance days for Snoek (2 days)', () => {
    // Wednesday 2026-08-19 + 2 days = Friday 2026-08-21
    expect(earliestCollectionDate(new Date('2026-08-19T10:00:00Z'), 2)).toBe('2026-08-21')
  })
})

describe('isCollectionDateValid', () => {
  it('rejects a date earlier than the earliest allowed', () => {
    expect(isCollectionDateValid('2026-08-20', new Date('2026-08-19T10:00:00Z'), 2)).toBe(false)
  })

  it('accepts a date on or after the earliest allowed', () => {
    expect(isCollectionDateValid('2026-08-21', new Date('2026-08-19T10:00:00Z'), 2)).toBe(true)
  })
})
