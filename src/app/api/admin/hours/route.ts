import { NextRequest, NextResponse } from 'next/server'
import { createServerComponentClient, createServiceRoleClient } from '@/lib/supabase/server'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockUpdateBusinessHours, mockUpsertDateOverrides, mockDeleteDateOverride } from '@/lib/mock/repo'

export async function PATCH(req: NextRequest) {
  const { businessHours, dateOverrides } = await req.json()

  if (MOCK_MODE) {
    if (businessHours) mockUpdateBusinessHours(businessHours)
    if (dateOverrides) mockUpsertDateOverrides(dateOverrides)
    return NextResponse.json({ ok: true })
  }

  const authClient = await createServerComponentClient()
  const { data: { user } } = await authClient.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = createServiceRoleClient()

  // TODO(multi-tenant): these updates aren't branch-scoped — eq('day_of_week', ...)
  // alone no longer identifies a unique row once more than one branch exists.
  // Needs branch resolution — see the admin multi-tenant plan.
  if (businessHours) {
    for (const h of businessHours) {
      await supabase.from('business_hours').update({ open_time: h.open_time, close_time: h.close_time, is_open: h.is_open }).eq('day_of_week', h.day_of_week)
    }
  }
  if (dateOverrides) {
    for (const o of dateOverrides) {
      await supabase.from('date_overrides').upsert({ date: o.date, is_closed: o.is_closed, open_time: o.open_time, close_time: o.close_time, note: o.note ?? null })
    }
  }
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const { date } = await req.json()
  if (!date) return NextResponse.json({ error: 'date is required' }, { status: 400 })

  if (MOCK_MODE) {
    mockDeleteDateOverride(date)
    return NextResponse.json({ ok: true })
  }

  const authClient = await createServerComponentClient()
  const { data: { user } } = await authClient.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = createServiceRoleClient()
  const { error } = await supabase.from('date_overrides').delete().eq('date', date)
  if (error) return NextResponse.json({ error: 'Could not remove date override' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
