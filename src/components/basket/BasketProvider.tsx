'use client'

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { BasketLine } from '@/types/basket'
import { basketTotal } from '@/lib/ordering/pricing'

const STORAGE_KEY = 'braai-joint-basket'

// crypto.randomUUID() only exists in secure contexts (HTTPS or localhost) —
// it's missing entirely when the site is opened over plain HTTP via a LAN IP
// (e.g. testing on a phone). This id is only used as a local React key/lookup
// for basket lines, never sent to the server, so it doesn't need to be a UUID.
function generateLineId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

type BasketContextValue = {
  lines: BasketLine[]
  addLine: (line: Omit<BasketLine, 'lineId'>) => void
  removeLine: (lineId: string) => void
  updateQuantity: (lineId: string, quantity: number) => void
  clear: () => void
  subtotal: number
}

const BasketContext = createContext<BasketContextValue | null>(null)

export function BasketProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<BasketLine[]>([])
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      try {
        // Must run post-mount, not during render: localStorage is unavailable during SSR,
        // so reading it synchronously would produce a server/client hydration mismatch.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLines(JSON.parse(raw))
      } catch {
        // ignore corrupt storage
      }
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (hydrated) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
  }, [lines, hydrated])

  const addLine = (line: Omit<BasketLine, 'lineId'>) => {
    setLines((prev) => [...prev, { ...line, lineId: generateLineId() }])
  }
  const removeLine = (lineId: string) => setLines((prev) => prev.filter((l) => l.lineId !== lineId))
  const updateQuantity = (lineId: string, quantity: number) =>
    setLines((prev) => prev.map((l) => (l.lineId === lineId ? { ...l, quantity } : l)))
  const clear = () => setLines([])

  const subtotal = useMemo(
    () =>
      basketTotal(
        lines.map((l) => ({
          itemName: l.itemName,
          unitPrice: l.unitPrice,
          quantity: l.quantity,
          options: l.options.map((o) => ({ groupName: o.groupName, label: o.label, priceDelta: o.priceDelta })),
        })),
      ),
    [lines],
  )

  return (
    <BasketContext.Provider value={{ lines, addLine, removeLine, updateQuantity, clear, subtotal }}>
      {children}
    </BasketContext.Provider>
  )
}

export function useBasket() {
  const ctx = useContext(BasketContext)
  if (!ctx) throw new Error('useBasket must be used within BasketProvider')
  return ctx
}
