'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { MOCK_MODE } from '@/lib/mock/enabled'

export default function AdminLoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    // No real Supabase Auth session is possible without a configured project;
    // the /admin proxy also skips its auth check in this mode.
    if (MOCK_MODE) {
      router.push('/admin')
      router.refresh()
      return
    }
    const supabase = createBrowserSupabaseClient()
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    if (signInError) {
      setError('Invalid email or password.')
      return
    }
    router.push('/admin')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto mt-20 max-w-sm rounded-lg bg-cream p-6">
      <h1 className="text-xl font-black text-charcoal">Admin Login</h1>
      {MOCK_MODE && <p className="mt-2 text-sm text-brand-red font-bold">Preview mode — any email/password logs in.</p>}
      <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email" className="mt-4 w-full rounded-md border border-charcoal/20 p-3" />
      <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Password" className="mt-3 w-full rounded-md border border-charcoal/20 p-3" />
      {error && <p className="mt-3 text-brand-red font-bold">{error}</p>}
      <button type="submit" className="mt-4 w-full rounded-md bg-brand-red py-3 font-bold text-cream">Log In</button>
    </form>
  )
}
