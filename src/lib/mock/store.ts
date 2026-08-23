// Seed data for the file-backed mock store (see persistence.ts), used only
// when MOCK_MODE is active (see enabled.ts). Row shapes mirror
// supabase/migrations/0001_schema.sql exactly so call sites can consume them
// identically to a real Supabase response.
//
// Only The Braai Joint is seeded here — same single-tenant preview behavior
// as before multi-tenancy, just with real restaurant_id/branch_id values on
// every row. Pizza on Taurus's mock data lands once the customer-facing
// routing that actually serves a second tenant exists.
import { randomUUID } from 'crypto'
import type {
  RestaurantRow,
  BranchRow,
  MenuCategoryRow,
  MenuItemRow,
  MenuOptionGroupRow,
  MenuOptionRow,
  BranchItemAvailabilityRow,
  BusinessHoursRow,
  DateOverrideRow,
  BusinessSettingsRow,
  OrderRow,
  OrderItemRow,
  OrderItemOptionRow,
  AdminRow,
} from '@/lib/supabase/types'

export type MockStore = {
  restaurants: RestaurantRow[]
  branches: BranchRow[]
  categories: MenuCategoryRow[]
  items: MenuItemRow[]
  optionGroups: MenuOptionGroupRow[]
  options: MenuOptionRow[]
  branchItemAvailability: BranchItemAvailabilityRow[]
  businessHours: BusinessHoursRow[]
  dateOverrides: DateOverrideRow[]
  businessSettings: BusinessSettingsRow
  orders: OrderRow[]
  orderItems: OrderItemRow[]
  orderItemOptions: OrderItemOptionRow[]
  admins: AdminRow[]
}

type GroupSpec = { name: string; isRequired: boolean; options: Array<{ label: string; priceDelta?: number }> }

export function buildInitialStore(): MockStore {
  const restaurantId = randomUUID()
  const branchId = randomUUID()

  const categories: MenuCategoryRow[] = []
  const items: MenuItemRow[] = []
  const optionGroups: MenuOptionGroupRow[] = []
  const options: MenuOptionRow[] = []

  function addCategory(name: string, sortOrder: number): string {
    const id = randomUUID()
    categories.push({ id, restaurant_id: restaurantId, name, sort_order: sortOrder, is_active: true })
    return id
  }

  function addItem(
    categoryId: string,
    name: string,
    description: string,
    price: number,
    sortOrder: number,
    opts: { advanceOrderDays?: number; groups?: GroupSpec[] } = {},
  ): string {
    const id = randomUUID()
    items.push({
      id,
      restaurant_id: restaurantId,
      category_id: categoryId,
      name,
      description,
      price,
      image_url: null,
      is_available: true,
      advance_order_days: opts.advanceOrderDays ?? 0,
      sort_order: sortOrder,
    })
    ;(opts.groups ?? []).forEach((g, gi) => {
      const groupId = randomUUID()
      optionGroups.push({
        id: groupId,
        restaurant_id: restaurantId,
        menu_item_id: id,
        name: g.name,
        selection_type: 'single',
        is_required: g.isRequired,
        sort_order: gi + 1,
      })
      g.options.forEach((o, oi) => {
        options.push({ id: randomUUID(), restaurant_id: restaurantId, option_group_id: groupId, label: o.label, price_delta: o.priceDelta ?? 0, sort_order: oi + 1 })
      })
    })
    return id
  }

  const spiceLevel: GroupSpec = { name: 'Spice Level', isRequired: true, options: [{ label: 'Mild' }, { label: 'Hot' }] }
  const cut: GroupSpec = { name: 'Cut', isRequired: true, options: [{ label: 'Leg' }, { label: 'Breast' }] }
  const bastingSauce: GroupSpec = { name: 'Basting Sauce', isRequired: true, options: [{ label: 'Tangy Sticky BBQ' }, { label: 'Chilli Lemon' }] }
  const caramelisedOnions: GroupSpec = { name: 'Caramelised Onions', isRequired: false, options: [{ label: 'Add Caramelised Onions' }] }
  const boerewersSauce: GroupSpec = {
    name: 'Sauce',
    isRequired: false,
    options: [{ label: 'Chilli' }, { label: 'Tikka Sauce' }, { label: 'Mustard' }, { label: 'Daniya Chilli' }, { label: 'Tomato' }],
  }

  const snoekId = addCategory('Snoek', 1)
  addItem(snoekId, 'Half Snoek', 'Flame-grilled half snoek.', 235, 1, { advanceOrderDays: 2, groups: [spiceLevel] })
  addItem(snoekId, 'Whole Snoek', 'Flame-grilled whole snoek.', 340, 2, { advanceOrderDays: 2, groups: [spiceLevel] })
  addItem(snoekId, 'Snoek Combo 1', '1 Half Snoek, 1 French Garlic Loaf, 1 Pasta OR Greek Salad, 1 Mini Garlic Potatoes, 1 Blatjang Sauce.', 350, 3, { advanceOrderDays: 2 })
  addItem(snoekId, 'Snoek Combo 2', '1 Whole Snoek, 2 French Garlic Loaves, 2 Pasta OR Greek Salads, 2 Mini Garlic Potatoes, 2 Blatjang Sauces.', 550, 4, { advanceOrderDays: 2 })

  const tikkaId = addCategory('Tikka Chicken', 2)
  addItem(tikkaId, 'Quarter Chicken Only + Garlic Naan', 'Leg or breast, mild or hot. Served with salad.', 70, 1, { groups: [cut, spiceLevel] })
  addItem(tikkaId, 'Quarter Chicken and Chips + Naan', 'Leg or breast, mild or hot. Served with salad.', 80, 2, { groups: [cut, spiceLevel] })

  const bhotrId = addCategory('Chicken Bhotr', 3)
  addItem(bhotrId, 'Chicken Skewers with Salad + Naan', 'Chicken cubes.', 70, 1)
  addItem(bhotrId, 'Chicken Skewers with Chips + Naan', 'Chicken cubes.', 85, 2)

  const wingsId = addCategory('Wings', 4)
  addItem(wingsId, '6 Wings + 1 Ranch Dip', 'Choose your basting sauce.', 50, 1, { groups: [bastingSauce] })
  addItem(wingsId, '12 Wings + 2 Ranch Dips', 'Choose your basting sauce.', 100, 2, { groups: [bastingSauce] })

  const boerewersId = addCategory('Boerewors Rolls', 5)
  addItem(boerewersId, 'Boerewors Roll', '', 30, 1, { groups: [caramelisedOnions, boerewersSauce] })
  addItem(boerewersId, 'Boerewors Roll and Chips', '', 45, 2, { groups: [caramelisedOnions, boerewersSauce] })
  addItem(boerewersId, 'Chip Roll', '', 25, 3, { groups: [caramelisedOnions, boerewersSauce] })

  const sandwichesId = addCategory('Sandwiches', 6)
  addItem(sandwichesId, 'Masala Steak Sandwich (Without Egg)', '', 80, 1)
  addItem(sandwichesId, 'Masala Steak Sandwich (With Egg)', '', 85, 2)

  const extrasId = addCategory('Extras', 7)
  addItem(extrasId, 'Pasta Salad', '', 40, 1)
  addItem(extrasId, 'Greek Salad', '', 50, 2)
  addItem(extrasId, 'Mini Garlic Potatoes', '', 40, 3)
  addItem(extrasId, 'Blatjang Sauce', '', 20, 4)
  addItem(extrasId, 'French Garlic Loaf', '', 30, 5)
  addItem(extrasId, 'Extra Garlic Naan', '', 15, 6)

  const businessHours: BusinessHoursRow[] = [
    { branch_id: branchId, day_of_week: 0, open_time: null, close_time: null, is_open: false },
    { branch_id: branchId, day_of_week: 1, open_time: null, close_time: null, is_open: false },
    { branch_id: branchId, day_of_week: 2, open_time: null, close_time: null, is_open: false },
    { branch_id: branchId, day_of_week: 3, open_time: null, close_time: null, is_open: false },
    { branch_id: branchId, day_of_week: 4, open_time: null, close_time: null, is_open: false },
    { branch_id: branchId, day_of_week: 5, open_time: '17:00', close_time: '21:00', is_open: true },
    { branch_id: branchId, day_of_week: 6, open_time: '13:00', close_time: '20:00', is_open: true },
  ]

  const businessSettings: BusinessSettingsRow = {
    branch_id: branchId,
    slot_duration_minutes: 15,
    max_orders_per_slot: 4,
    order_prefix: 'BJ',
    order_number_next: 1001,
    accepting_orders: true,
  }

  return {
    restaurants: [
      {
        id: restaurantId,
        name: 'The Braai Joint',
        slug: 'the-braai-joint',
        logo_url: null,
        brand_primary_color: '#7A1E1E',
        brand_accent_color: '#D4A017',
        whatsapp_number: '065 216 8747',
        subscription_status: 'active',
      },
    ],
    branches: [
      {
        id: branchId,
        restaurant_id: restaurantId,
        name: 'Kenwyn',
        slug: 'kenwyn',
        address: 'Kenwyn, Cape Town',
        phone: '065 216 8747',
        is_active: true,
      },
    ],
    categories,
    items,
    optionGroups,
    options,
    branchItemAvailability: [],
    businessHours,
    dateOverrides: [],
    businessSettings,
    orders: [],
    orderItems: [],
    orderItemOptions: [],
    admins: [{ id: randomUUID(), display_name: 'Owner', restaurant_id: restaurantId, role: 'restaurant_owner' }],
  }
}
