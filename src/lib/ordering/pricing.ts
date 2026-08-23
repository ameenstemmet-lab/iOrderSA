export type PricedOptionSelection = { groupName: string; label: string; priceDelta: number }
export type PricedBasketLine = { itemName: string; unitPrice: number; quantity: number; options: PricedOptionSelection[] }

export function lineTotal(line: PricedBasketLine): number {
  const optionsTotal = line.options.reduce((sum, o) => sum + o.priceDelta, 0)
  return (line.unitPrice + optionsTotal) * line.quantity
}

export function basketTotal(lines: PricedBasketLine[]): number {
  return lines.reduce((sum, l) => sum + lineTotal(l), 0)
}
