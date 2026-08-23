// Remembers orders this browser has placed (order number + the phone used),
// purely client-side — there's no customer account/login. Lets "Track Order"
// show a customer's own orders without asking them to re-type anything, while
// staying scoped to this device: nothing here is sent to or trusted by the
// server, which re-validates the phone on every lookup anyway.
const STORAGE_KEY = 'braai-joint-recent-orders'
const MAX_REMEMBERED = 10

export type RecentOrderRef = { orderNumber: string; phone: string }

export function getRecentOrders(): RecentOrderRef[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveRecentOrder(ref: RecentOrderRef): void {
  try {
    const existing = getRecentOrders().filter((r) => r.orderNumber !== ref.orderNumber)
    const updated = [ref, ...existing].slice(0, MAX_REMEMBERED)
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // localStorage unavailable (private browsing, quota) — tracking still works via manual lookup.
  }
}
