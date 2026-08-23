export type BusinessHours = { dayOfWeek: number; openTime: string | null; closeTime: string | null; isOpen: boolean }
export type DateOverride = { date: string; isClosed: boolean; openTime: string | null; closeTime: string | null }
export type SlotOrderCount = { date: string; time: string; count: number }

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

function toHHMM(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60).toString().padStart(2, '0')
  const m = (totalMinutes % 60).toString().padStart(2, '0')
  return `${h}:${m}`
}

export function generateSlotsForDate(
  date: string,
  hours: BusinessHours[],
  overrides: DateOverride[],
  slotDurationMinutes: number,
): string[] {
  const override = overrides.find((o) => o.date === date)
  if (override) {
    if (override.isClosed || !override.openTime || !override.closeTime) return []
    return buildSlots(override.openTime, override.closeTime, slotDurationMinutes)
  }

  const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay()
  const day = hours.find((h) => h.dayOfWeek === dayOfWeek)
  if (!day || !day.isOpen || !day.openTime || !day.closeTime) return []
  return buildSlots(day.openTime, day.closeTime, slotDurationMinutes)
}

function buildSlots(openTime: string, closeTime: string, slotDurationMinutes: number): string[] {
  const start = toMinutes(openTime)
  const end = toMinutes(closeTime)
  const slots: string[] = []
  for (let t = start; t < end; t += slotDurationMinutes) {
    slots.push(toHHMM(t))
  }
  return slots
}

export function slotsWithAvailability(
  slotTimes: string[],
  date: string,
  orderCounts: SlotOrderCount[],
  maxOrdersPerSlot: number,
): Array<{ time: string; full: boolean }> {
  return slotTimes.map((time) => {
    const entry = orderCounts.find((c) => c.date === date && c.time === time)
    const count = entry?.count ?? 0
    return { time, full: count >= maxOrdersPerSlot }
  })
}
