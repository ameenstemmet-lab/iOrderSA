export type MenuOption = { id: string; label: string; priceDelta: number }
export type MenuOptionGroup = { id: string; name: string; selectionType: 'single' | 'multi'; isRequired: boolean; options: MenuOption[] }
export type MenuItem = {
  id: string
  categoryId: string
  name: string
  description: string
  price: number
  imageUrl: string | null
  advanceOrderDays: number
  optionGroups: MenuOptionGroup[]
}
export type MenuCategory = { id: string; name: string; items: MenuItem[] }
