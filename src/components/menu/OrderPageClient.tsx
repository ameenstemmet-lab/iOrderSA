'use client'

import { useState } from 'react'
import type { MenuCategory, MenuItem } from '@/types/menu'
import { CategoryTabs } from './CategoryTabs'
import { MenuItemCard } from './MenuItemCard'
import { ItemOptionsModal } from './ItemOptionsModal'
import { StickyBasketBar } from '@/components/basket/StickyBasketBar'

export function OrderPageClient({ menu }: { menu: MenuCategory[] }) {
  const [activeCategoryId, setActiveCategoryId] = useState(menu[0]?.id ?? '')
  const [openItem, setOpenItem] = useState<MenuItem | null>(null)
  const activeCategory = menu.find((c) => c.id === activeCategoryId)

  return (
    <div className="pb-24">
      <CategoryTabs categories={menu} activeId={activeCategoryId} onSelect={setActiveCategoryId} />
      <div className="grid gap-4 p-4 sm:grid-cols-2">
        {activeCategory?.items.map((item) => (
          <MenuItemCard key={item.id} item={item} onSelect={() => setOpenItem(item)} />
        ))}
      </div>
      {openItem && <ItemOptionsModal item={openItem} onClose={() => setOpenItem(null)} />}
      <StickyBasketBar />
    </div>
  )
}
