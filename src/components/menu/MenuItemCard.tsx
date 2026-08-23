import type { MenuItem } from '@/types/menu'

export function MenuItemCard({ item, onSelect }: { item: MenuItem; onSelect: () => void }) {
  return (
    <button
      onClick={onSelect}
      className="overflow-hidden rounded-lg border border-charcoal/10 bg-cream text-left shadow-sm hover:shadow-md transition-shadow"
    >
      {item.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- arbitrary uploaded URLs (mock static paths or Supabase Storage), not build-time known
        <img src={item.imageUrl} alt={item.name} className="h-32 w-full object-cover" />
      )}
      <div className="p-4">
        <p className="font-bold text-charcoal">{item.name}</p>
        {item.description && <p className="mt-1 text-sm text-charcoal/60">{item.description}</p>}
        {item.advanceOrderDays > 0 && (
          <p className="mt-1 text-xs font-bold text-brand-red">
            Order at least {item.advanceOrderDays} days in advance
          </p>
        )}
        <p className="mt-2 font-black text-brand-red">R{item.price}</p>
      </div>
    </button>
  )
}
