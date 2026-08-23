import { createServiceRoleClient } from '@/lib/supabase/server'
import { SettingsForm } from './SettingsForm'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockGetBusinessSettings } from '@/lib/mock/repo'

export const dynamic = 'force-dynamic'

export default async function AdminSettingsPage() {
  const settings = MOCK_MODE
    ? mockGetBusinessSettings()
    : (await createServiceRoleClient().from('business_settings').select('*').single()).data
  return (
    <div>
      <h1 className="text-2xl font-black text-charcoal">Business Settings</h1>
      {settings && <SettingsForm initial={settings} />}
    </div>
  )
}
