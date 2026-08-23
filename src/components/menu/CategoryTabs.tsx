import type { MenuCategory } from '@/types/menu'

export function CategoryTabs({
  categories,
  activeId,
  onSelect,
}: {
  categories: MenuCategory[]
  activeId: string
  onSelect: (id: string) => void
}) {
  return (
    <div className="sticky top-0 z-10 flex gap-2 overflow-x-auto bg-charcoal px-4 py-3">
      {categories.map((c) => (
        <button
          key={c.id}
          onClick={() => onSelect(c.id)}
          className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold ${
            c.id === activeId ? 'bg-brand-red text-cream' : 'bg-cream/10 text-cream/70'
          }`}
        >
          {c.name}
        </button>
      ))}
    </div>
  )
}
