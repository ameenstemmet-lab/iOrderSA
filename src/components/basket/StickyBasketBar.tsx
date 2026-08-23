'use client'

import Link from 'next/link'
import { useBasket } from './BasketProvider'

export function StickyBasketBar() {
  const { lines, subtotal } = useBasket()
  if (lines.length === 0) return null
  const itemCount = lines.reduce((sum, l) => sum + l.quantity, 0)

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 bg-brand-red p-4">
      <Link
        href="/order/checkout"
        className="mx-auto flex max-w-md items-center justify-between rounded-md bg-charcoal px-4 py-3 font-bold text-cream"
      >
        <span>🛒 YOUR ORDER ({itemCount})</span>
        <span>R{subtotal}</span>
      </Link>
    </div>
  )
}
