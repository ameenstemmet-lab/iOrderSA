export type BasketOptionSelection = { groupId: string; groupName: string; optionId: string; label: string; priceDelta: number }
export type BasketLine = {
  lineId: string
  menuItemId: string
  itemName: string
  unitPrice: number
  quantity: number
  advanceOrderDays: number
  options: BasketOptionSelection[]
}
