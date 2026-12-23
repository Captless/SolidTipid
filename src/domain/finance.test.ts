import { describe, expect, it } from 'vitest'
import type { Expense, PurchaseDetail } from './types'
import { isValidPurchase, monthPeriod, monthSummary, purchaseSavings, totalExpenses } from './finance'

const period = monthPeriod(new Date(2026, 5, 15).getTime())
const rec = (id: string, amount: number, date: number): Expense => ({
  id, description: id, amount, date, createdAt: date, updatedAt: date,
})

describe('finance', () => {
  it('sums expenses only, ignoring deleted and out-of-period records', () => {
    const records = [
      rec('1', 5000, period.start), rec('2', 2500, period.start),
      { ...rec('3', 9000, period.start), deletedAt: 1 },
      rec('4', 1000, period.start - 1),
    ]
    expect(totalExpenses(records, period)).toBe(7500)
  })

  it('validates purchase prices', () => {
    expect(isValidPurchase({ transactionId: 'p', originalPrice: 50000, purchasePrice: 35000 })).toBe(true)
    expect(isValidPurchase({ transactionId: 'p', originalPrice: 100, purchasePrice: 200 })).toBe(false)
    expect(isValidPurchase({ transactionId: 'p', originalPrice: 0, purchasePrice: 0 })).toBe(false)
  })

  it('counts savings only for matching, active purchase records', () => {
    const records = [rec('p', 35000, period.start), { ...rec('q', 20000, period.start), deletedAt: 1 }]
    const details: PurchaseDetail[] = [
      { transactionId: 'p', originalPrice: 50000, purchasePrice: 35000 },
      { transactionId: 'q', originalPrice: 30000, purchasePrice: 20000 },
      { transactionId: 'x', originalPrice: 90000, purchasePrice: 10000 },
    ]
    expect(purchaseSavings(details, records)).toBe(15000)
  })

  it('summarizes the current month', () => {
    const records = [rec('p', 35000, period.start + 1000)]
    const details: PurchaseDetail[] = [{ transactionId: 'p', originalPrice: 50000, purchasePrice: 35000 }]
    expect(monthSummary(records, details, period.start + 1000)).toMatchObject({ spent: 35000, saved: 15000 })
  })
})
