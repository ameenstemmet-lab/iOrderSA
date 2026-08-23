import { createServerComponentClient } from '@/lib/supabase/server'
import type { MenuCategory, MenuItem } from '@/types/menu'
import { OrderPageClient } from '@/components/menu/OrderPageClient'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockGetActiveCategories, mockGetAvailableItems, mockGetAllOptionGroups, mockGetAllOptions } from '@/lib/mock/repo'

export default async function OrderPage() {
  let categories, items, groups, options
  if (MOCK_MODE) {
    categories = mockGetActiveCategories()
    items = mockGetAvailableItems()
    groups = mockGetAllOptionGroups()
    options = mockGetAllOptions()
  } else {
    const supabase = await createServerComponentClient()
    const [catRes, itemRes, groupRes, optRes] = await Promise.all([
      supabase.from('menu_categories').select('*').eq('is_active', true).order('sort_order'),
      supabase.from('menu_items').select('*').eq('is_available', true).order('sort_order'),
      supabase.from('menu_option_groups').select('*').order('sort_order'),
      supabase.from('menu_options').select('*').order('sort_order'),
    ])
    categories = catRes.data
    items = itemRes.data
    groups = groupRes.data
    options = optRes.data
  }

  const menu: MenuCategory[] = (categories ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    items: (items ?? [])
      .filter((i) => i.category_id === c.id)
      .map((i): MenuItem => ({
        id: i.id,
        categoryId: i.category_id,
        name: i.name,
        description: i.description,
        price: Number(i.price),
        imageUrl: i.image_url,
        advanceOrderDays: i.advance_order_days,
        optionGroups: (groups ?? [])
          .filter((g) => g.menu_item_id === i.id)
          .map((g) => ({
            id: g.id,
            name: g.name,
            selectionType: g.selection_type,
            isRequired: g.is_required,
            options: (options ?? [])
              .filter((o) => o.option_group_id === g.id)
              .map((o) => ({ id: o.id, label: o.label, priceDelta: Number(o.price_delta) })),
          })),
      })),
  }))

  return <OrderPageClient menu={menu} />
}
