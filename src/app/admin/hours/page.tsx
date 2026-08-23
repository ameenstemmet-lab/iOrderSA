import { createServiceRoleClient } from '@/lib/supabase/server'
import { HoursForm } from './HoursForm'
import { DateOverridesForm } from './DateOverridesForm'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockGetBusinessHours, mockGetDateOverrides } from '@/lib/mock/repo'

export const dynamic = 'force-dynamic'

export default async function AdminHoursPage() {
  let hours, dateOverrides
  if (MOCK_MODE) {
    hours = mockGetBusinessHours()
    dateOverrides = mockGetDateOverrides()
  } else {
    const supabase = createServiceRoleClient()
    // TODO(multi-tenant): unscoped — returns every branch's hours mixed
    // together once more than one branch exists in the real database. Needs
    // branch resolution — see the admin multi-tenant plan.
    hours = (await supabase.from('business_hours').select('*').order('day_of_week')).data
    dateOverrides = (await supabase.from('date_overrides').select('*').order('date')).data
  }
  return (
    <div>
      <h1 className="text-2xl font-black text-charcoal">Opening Hours</h1>
      <HoursForm initialHours={hours ?? []} />
      <DateOverridesForm initialOverrides={dateOverrides ?? []} />
    </div>
  )
}
