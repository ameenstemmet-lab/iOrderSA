import { describe, it, expect } from 'vitest'
import { generateSlotsForDate, slotsWithAvailability } from '@/lib/ordering/slots'

describe('generateSlotsForDate', () => {
  const fridayHours = [{ dayOfWeek: 5, openTime: '17:00', closeTime: '21:00', isOpen: true }]

  it('generates 15-minute slots within open hours, excluding close time', () => {
    // 2026-08-28 is a Friday
    const slots = generateSlotsForDate('2026-08-28', fridayHours, [], 15)
    expect(slots[0]).toBe('17:00')
    expect(slots[slots.length - 1]).toBe('20:45')
    expect(slots).not.toContain('21:00')
    expect(slots.length).toBe(16)
  })

  it('returns empty array for a closed day', () => {
    const slots = generateSlotsForDate('2026-08-24', fridayHours, [], 15) // Monday
    expect(slots).toEqual([])
  })

  it('returns empty array when a date override closes the date', () => {
    const overrides = [{ date: '2026-08-28', isClosed: true, openTime: null, closeTime: null }]
    const slots = generateSlotsForDate('2026-08-28', fridayHours, overrides, 15)
    expect(slots).toEqual([])
  })

  it('uses override hours when provided and not closed', () => {
    const overrides = [{ date: '2026-08-28', isClosed: false, openTime: '18:00', closeTime: '19:00' }]
    const slots = generateSlotsForDate('2026-08-28', fridayHours, overrides, 15)
    expect(slots).toEqual(['18:00', '18:15', '18:30', '18:45'])
  })
})

describe('slotsWithAvailability', () => {
  it('marks a slot full when count meets max', () => {
    const result = slotsWithAvailability(
      ['18:00', '18:15'],
      '2026-08-28',
      [{ date: '2026-08-28', time: '18:00', count: 4 }],
      4,
    )
    expect(result).toEqual([
      { time: '18:00', full: true },
      { time: '18:15', full: false },
    ])
  })
})
