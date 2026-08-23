import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { generateSlotsForDate, slotsWithAvailability } from '@/lib/ordering/slots'
import { earliestCollectionDate } from '@/lib/ordering/snoek'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockGetBusinessSettings, mockGetBusinessHours, mockGetDateOverrides, mockOrdersForDate } from '@/lib/mock/repo'

export async function GET(req: NextRequest) {
  const maxAdvanceOrderDays = Number(req.nextUrl.searchParams.get('maxAdvanceOrderDays') ?? '0')
  const supabase = MOCK_MODE ? null : createServiceRoleClient()

  const settings = MOCK_MODE ? mockGetBusinessSettings() : (await supabase!.from('business_settings').select('*').single()).data
  if (!settings || !settings.accepting_orders) {
    return NextResponse.json({ error: 'We are not accepting online orders right now. Please check back later or WhatsApp us.' })
  }

  const hours = MOCK_MODE ? mockGetBusinessHours() : (await supabase!.from('business_hours').select('*')).data
  const overrides = MOCK_MODE ? mockGetDateOverrides() : (await supabase!.from('date_overrides').select('*')).data

  const today = new Date()
  const earliestDate = earliestCollectionDate(today, maxAdvanceOrderDays)

  const days: Array<{ date: string; label: string; slots: Array<{ time: string; full: boolean }> }> = []
  for (let i = 0; i < 14 && days.length < 4; i++) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + i))
    const dateStr = d.toISOString().slice(0, 10)
    if (dateStr < earliestDate) continue

    const slotTimes = generateSlotsForDate(
      dateStr,
      (hours ?? []).map((h) => ({ dayOfWeek: h.day_of_week, openTime: h.open_time, closeTime: h.close_time, isOpen: h.is_open })),
      (overrides ?? []).map((o) => ({ date: o.date, isClosed: o.is_closed, openTime: o.open_time, closeTime: o.close_time })),
      settings.slot_duration_minutes,
    )
    if (slotTimes.length === 0) continue

    const existingOrders = MOCK_MODE
      ? mockOrdersForDate(dateStr)
      : (
          await supabase!
            .from('orders')
            .select('collection_time')
            .eq('collection_date', dateStr)
            .not('status', 'in', '(cancelled,rejected)')
        ).data

    const counts = new Map<string, number>()
    for (const o of existingOrders ?? []) {
      const time = o.collection_time.slice(0, 5)
      counts.set(time, (counts.get(time) ?? 0) + 1)
    }
    const orderCounts = Array.from(counts.entries()).map(([time, count]) => ({ date: dateStr, time, count }))

    days.push({
      date: dateStr,
      label: d.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }),
      slots: slotsWithAvailability(slotTimes, dateStr, orderCounts, settings.max_orders_per_slot),
    })
  }

  return NextResponse.json({ days })
}
