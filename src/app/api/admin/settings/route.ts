import { NextRequest, NextResponse } from 'next/server'
import { createServerComponentClient, createServiceRoleClient } from '@/lib/supabase/server'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockUpdateBusinessSettings } from '@/lib/mock/repo'

// Order numbers are formatted as `${order_prefix}-${order_number_next}` and used
// directly as a URL path segment (/order/confirmation/[orderNumber]). A prefix
// containing spaces or other characters that need URL-encoding breaks that page's
// lookup, so it's constrained to plain URL-safe characters — but the length itself
// isn't a real constraint, so it's generous.
const ORDER_PREFIX_PATTERN = /^[A-Za-z0-9-]{1,20}$/

export async function PATCH(req: NextRequest) {
  const body = await req.json()

  if ('order_prefix' in body && !ORDER_PREFIX_PATTERN.test(body.order_prefix)) {
    return NextResponse.json(
      { error: 'Order number prefix must be 1-20 letters, numbers, or hyphens, no spaces (e.g. "BJ").' },
      { status: 400 },
    )
  }

  if (MOCK_MODE) {
    mockUpdateBusinessSettings(body)
    return NextResponse.json({ ok: true })
  }

  const authClient = await createServerComponentClient()
  const { data: { user } } = await authClient.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = createServiceRoleClient()
  // TODO(multi-tenant): 'id' no longer exists on business_settings (its PK
  // is now branch_id) — this line needs branch resolution from the admin's
  // session/URL before it can run against a real multi-branch project.
  const { error } = await supabase.from('business_settings').update(body).eq('id', true)
  if (error) return NextResponse.json({ error: 'Could not update settings' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
