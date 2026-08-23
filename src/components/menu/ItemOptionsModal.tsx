'use client'

import { useMemo, useState } from 'react'
import type { MenuItem } from '@/types/menu'
import { useBasket } from '@/components/basket/BasketProvider'
import { lineTotal } from '@/lib/ordering/pricing'

export function ItemOptionsModal({ item, onClose }: { item: MenuItem; onClose: () => void }) {
  const { addLine } = useBasket()
  const [selections, setSelections] = useState<Record<string, string>>({})
  const [quantity, setQuantity] = useState(1)

  const allRequiredSelected = item.optionGroups
    .filter((g) => g.isRequired)
    .every((g) => selections[g.id])

  const chosenOptions = useMemo(
    () =>
      item.optionGroups
        .map((g) => {
          const optionId = selections[g.id]
          const option = g.options.find((o) => o.id === optionId)
          return option ? { groupId: g.id, groupName: g.name, optionId: option.id, label: option.label, priceDelta: option.priceDelta } : null
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    [item.optionGroups, selections],
  )

  const previewTotal = lineTotal({
    itemName: item.name,
    unitPrice: item.price,
    quantity,
    options: chosenOptions.map((o) => ({ groupName: o.groupName, label: o.label, priceDelta: o.priceDelta })),
  })

  const handleAdd = () => {
    addLine({
      menuItemId: item.id,
      itemName: item.name,
      unitPrice: item.price,
      quantity,
      advanceOrderDays: item.advanceOrderDays,
      options: chosenOptions,
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-2xl bg-cream p-6 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-black text-charcoal">{item.name}</h2>
        <p className="mt-1 text-charcoal/60">{item.description}</p>

        {item.optionGroups.map((group) => (
          <fieldset key={group.id} className="mt-4">
            <legend className="font-bold text-charcoal">
              {group.name} {group.isRequired && <span className="text-brand-red">*</span>}
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {group.options.map((option) => (
                <button
                  key={option.id}
                  onClick={() => setSelections((prev) => ({ ...prev, [group.id]: option.id }))}
                  className={`rounded-md border px-3 py-2 text-sm ${
                    selections[group.id] === option.id ? 'border-brand-red bg-brand-red text-cream' : 'border-charcoal/20 text-charcoal'
                  }`}
                >
                  {option.label}
                  {option.priceDelta > 0 && ` (+R${option.priceDelta})`}
                </button>
              ))}
            </div>
          </fieldset>
        ))}

        <div className="mt-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="h-9 w-9 rounded-full border border-charcoal/20 font-bold text-charcoal">-</button>
            <span className="w-6 text-center font-bold text-charcoal">{quantity}</span>
            <button onClick={() => setQuantity((q) => q + 1)} className="h-9 w-9 rounded-full border border-charcoal/20 font-bold text-charcoal">+</button>
          </div>
          <button
            onClick={handleAdd}
            disabled={!allRequiredSelected}
            className="rounded-md bg-brand-red px-6 py-3 font-bold text-cream disabled:opacity-40"
          >
            Add to Basket — R{previewTotal}
          </button>
        </div>
      </div>
    </div>
  )
}
