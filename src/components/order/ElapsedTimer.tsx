'use client'

import { useEffect, useState } from 'react'

function formatElapsed(ms: number): string {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60000)
  if (totalMinutes < 1) return 'just now'
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return hours > 0 ? `${hours}h ${minutes}m ago` : `${minutes}m ago`
}

export function ElapsedTimer({ since, warnAfterMinutes = 15 }: { since: string; warnAfterMinutes?: number }) {
  const [elapsedMs, setElapsedMs] = useState<number | null>(null)

  useEffect(() => {
    const sinceMs = new Date(since).getTime()
    const tick = () => setElapsedMs(Date.now() - sinceMs)
    tick()
    const id = setInterval(tick, 15000)
    return () => clearInterval(id)
  }, [since])

  if (elapsedMs === null) return null
  const isLate = elapsedMs >= warnAfterMinutes * 60000
  return <span className={isLate ? 'font-bold text-brand-red' : ''}>{formatElapsed(elapsedMs)}</span>
}
