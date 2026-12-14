import { describe, expect, it } from 'vitest'
import type { Category, Expense, PurchaseDetail, SyncSnapshot } from '../domain/types'
import { mergeSnapshots } from './merge'

const category = (id: string, name: string, updatedAt: number, deletedAt?: number): Category =>
  ({ id, name, createdAt: 1, updatedAt, deletedAt })
const expense = (id: string, updatedAt: number, amount = 100, categoryId?: string, deletedAt?: number): Expense =>
  ({ id, description: id, amount, categoryId, date: 1, createdAt: 1, updatedAt, deletedAt })
const detail = (transactionId: string, originalPrice: number): PurchaseDetail =>
  ({ transactionId, originalPrice, purchasePrice: originalPrice / 2 })
const snapshot = (deviceId: string, categories: Category[], transactions: Expense[], purchaseDetails: PurchaseDetail[] = []): SyncSnapshot =>
  ({ format: 1, deviceId, savedAt: 0, categories, transactions, purchaseDetails })

describe('mergeSnapshots', () => {
  it('keeps the newest version of a record', () => {
    const merged = mergeSnapshots(
      snapshot('a', [], [expense('e1', 10, 100)]),
      [snapshot('b', [], [expense('e1', 20, 200)])],
    )
    expect(merged.transactions).toHaveLength(1)
    expect(merged.transactions[0].amount).toBe(200)
  })

  it('propagates deletions', () => {
    const merged = mergeSnapshots(
      snapshot('a', [], [expense('e1', 10)]),
      [snapshot('b', [], [expense('e1', 20, 100, undefined, 20)])],
    )
    expect(merged.transactions[0].deletedAt).toBe(20)
  })

  it('dedupes categories by name and rewrites references', () => {
    const merged = mergeSnapshots(
      snapshot('a', [category('c1', 'Food', 10)], [expense('e1', 10, 100, 'c2')]),
      [snapshot('b', [category('c2', 'food', 20), category('c1', 'Food', 10)], [])],
    )
    expect(merged.categories.map(c => c.id)).toEqual(['c2'])
    expect(merged.transactions[0].categoryId).toBe('c2')
  })

  it('clears references to deleted categories', () => {
    const merged = mergeSnapshots(
      snapshot('a', [category('c1', 'Food', 10)], [expense('e1', 10, 100, 'c1')], [detail('e1', 200)]),
      [snapshot('b', [category('c1', 'Food', 20, 20)], [], [])],
    )
    expect(merged.transactions[0].categoryId).toBeUndefined()
    expect(merged.purchaseDetails[0].originalPrice).toBe(200)
  })

  it('keeps local-only records and the newest purchase detail', () => {
    const merged = mergeSnapshots(
      snapshot('a', [], [expense('e1', 10, 100), expense('e2', 10, 50)], [detail('e1', 200)]),
      [snapshot('b', [], [expense('e1', 20, 200)], [detail('e1', 400)])],
    )
    expect(merged.transactions.map(e => e.id)).toEqual(['e1', 'e2'])
    expect(merged.transactions[0].amount).toBe(200)
    expect(merged.purchaseDetails[0].originalPrice).toBe(400)
  })
})
