function toDateOnlyUTC(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

function formatYYYYMMDD(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function earliestCollectionDate(today: Date, maxAdvanceOrderDays: number): string {
  const base = toDateOnlyUTC(today)
  base.setUTCDate(base.getUTCDate() + maxAdvanceOrderDays)
  return formatYYYYMMDD(base)
}

export function isCollectionDateValid(collectionDate: string, today: Date, maxAdvanceOrderDays: number): boolean {
  return collectionDate >= earliestCollectionDate(today, maxAdvanceOrderDays)
}
