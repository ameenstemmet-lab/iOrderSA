import { createServiceRoleClient } from '@/lib/supabase/server'
import { ItemEditor } from './ItemEditor'
import { NewItemForm } from './NewItemForm'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockGetAllCategories, mockGetAllItems } from '@/lib/mock/repo'

export const dynamic = 'force-dynamic'

export default async function AdminMenuPage() {
  let categories, items
  if (MOCK_MODE) {
    categories = mockGetAllCategories()
    items = mockGetAllItems()
  } else {
    const supabase = createServiceRoleClient()
    categories = (await supabase.from('menu_categories').select('*').order('sort_order')).data
    items = (await supabase.from('menu_items').select('*').order('sort_order')).data
  }

  return (
    <div>
      <h1 className="text-2xl font-black text-charcoal">Menu Management</h1>
      {(categories ?? []).map((cat) => (
        <div key={cat.id} className="mt-6">
          <h2 className="font-bold text-charcoal/70">{cat.name}</h2>
          <div className="mt-2 flex flex-col gap-2">
            {(items ?? []).filter((i) => i.category_id === cat.id).map((item) => (
              <ItemEditor key={item.id} item={item} />
            ))}
            <NewItemForm categoryId={cat.id} />
          </div>
        </div>
      ))}
    </div>
  )
}
