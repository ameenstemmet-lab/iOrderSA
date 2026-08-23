'use client'

import { useBasket } from '@/components/basket/BasketProvider'
import { lineTotal } from '@/lib/ordering/pricing'

export function BasketSummary() {
  const { lines, removeLine, updateQuantity, subtotal } = useBasket()

  return (
    <div>
      <h2 className="font-bold text-charcoal">Your Order</h2>
      <div className="mt-2 flex flex-col gap-3">
        {lines.map((line) => (
          <div key={line.lineId} className="rounded-md border border-charcoal/10 p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-charcoal">{line.itemName}</p>
                {line.options.length > 0 && (
                  <p className="text-sm text-charcoal/60">{line.options.map((o) => o.label).join(', ')}</p>
                )}
              </div>
              <p className="shrink-0 font-bold text-brand-red">
                R{lineTotal({ itemName: line.itemName, unitPrice: line.unitPrice, quantity: line.quantity, options: line.options })}
              </p>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => (line.quantity > 1 ? updateQuantity(line.lineId, line.quantity - 1) : removeLine(line.lineId))}
                  className="h-8 w-8 rounded-full border border-charcoal/20 font-bold text-charcoal"
                >
                  -
                </button>
                <span className="w-6 text-center font-bold text-charcoal">{line.quantity}</span>
                <button
                  onClick={() => updateQuantity(line.lineId, line.quantity + 1)}
                  className="h-8 w-8 rounded-full border border-charcoal/20 font-bold text-charcoal"
                >
                  +
                </button>
              </div>
              <button onClick={() => removeLine(line.lineId)} className="text-sm font-bold text-brand-red">
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-right font-bold text-charcoal">Subtotal: R{subtotal}</p>
    </div>
  )
}
