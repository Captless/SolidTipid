import type { Expense, PurchaseDetail } from './types'

export interface Period { start: number; end: number }

const active = (records: Expense[]) => records.filter(r => !r.deletedAt)
const inPeriod = (r: Expense, p: Period) => r.date >= p.start && r.date <= p.end

export function totalExpenses(records: Expense[], period: Period): number {
  return active(records).reduce((sum, r) => inPeriod(r, period) ? sum + r.amount : sum, 0)
}

export function isValidPurchase(detail: PurchaseDetail): boolean {
  return detail.originalPrice > 0 && detail.purchasePrice >= 0 && detail.purchasePrice <= detail.originalPrice
}

export function purchaseSavings(details: PurchaseDetail[], records: Expense[], period?: Period): number {
  const byId = new Map(active(records).map(r => [r.id, r]))
  return details.reduce((sum, d) => {
    const r = byId.get(d.transactionId)
    if (!r || !isValidPurchase(d)) return sum
    if (d.purchasePrice !== r.amount) return sum
    if (period && !inPeriod(r, period)) return sum
    return sum + (d.originalPrice - d.purchasePrice)
  }, 0)
}

export function monthPeriod(reference: number): Period {
  const d = new Date(reference)
  return {
    start: new Date(d.getFullYear(), d.getMonth(), 1).getTime(),
    end: new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999).getTime(),
  }
}

export function monthSummary(records: Expense[], details: PurchaseDetail[], reference: number) {
  const period = monthPeriod(reference)
  return {
    period,
    spent: totalExpenses(records, period),
    saved: purchaseSavings(details, records, period),
  }
}
