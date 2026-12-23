import type { Category, Expense, PurchaseDetail, SyncSnapshot } from '../domain/types'

const newest = <T extends { updatedAt: number }>(a: T, b: T): T => b.updatedAt > a.updatedAt ? b : a

export function mergeSnapshots(local: SyncSnapshot, remotes: SyncSnapshot[]): SyncSnapshot {
  const snapshots = [local, ...remotes]
  const stamp = Date.now()

  const byId = new Map<string, Category>()
  for (const snapshot of snapshots) for (const category of snapshot.categories) {
    const current = byId.get(category.id)
    if (!current || newest(current, category) === category) byId.set(category.id, category)
  }

  const activeByName = new Map<string, Category>()
  const renamed = new Map<string, string>()
  for (const category of byId.values()) {
    if (category.deletedAt) continue
    const key = category.name.trim().toLocaleLowerCase()
    const current = activeByName.get(key)
    if (!current) { activeByName.set(key, category); continue }
    const winner = newest(current, category)
    const loser = winner === current ? category : current
    activeByName.set(key, winner)
    renamed.set(loser.id, winner.id)
  }

  const categories = [...byId.values()]
    .filter(category => !renamed.has(category.id))
    .sort((a, b) => a.id.localeCompare(b.id))
  const activeIds = new Set(categories.filter(category => !category.deletedAt).map(category => category.id))

  const byExpenseId = new Map<string, Expense>()
  for (const snapshot of snapshots) for (const expense of snapshot.transactions) {
    const current = byExpenseId.get(expense.id)
    if (!current || newest(current, expense) === expense) byExpenseId.set(expense.id, expense)
  }

  const expenses = [...byExpenseId.values()].map(expense => {
    const target = expense.categoryId ? renamed.get(expense.categoryId) ?? expense.categoryId : undefined
    const categoryId = target && activeIds.has(target) ? target : undefined
    if (categoryId === expense.categoryId) return expense
    return { ...expense, categoryId, categoryName: categoryId ? activeByName.get(categoryId)?.name : undefined, updatedAt: Math.max(expense.updatedAt, stamp) }
  }).sort((a, b) => a.id.localeCompare(b.id))

  const expenseTimes = new Map(expenses.map(expense => [expense.id, expense.updatedAt]))
  const details = new Map<string, PurchaseDetail>()
  for (const snapshot of snapshots) for (const detail of snapshot.purchaseDetails) {
    if (!expenseTimes.has(detail.transactionId)) continue
    const current = details.get(detail.transactionId)
    const currentTime = current ? expenseTimes.get(current.transactionId) ?? 0 : -1
    if ((expenseTimes.get(detail.transactionId) ?? 0) >= currentTime) details.set(detail.transactionId, detail)
  }

  return {
    format: 1,
    deviceId: local.deviceId,
    savedAt: stamp,
    categories,
    transactions: expenses,
    purchaseDetails: [...details.values()].sort((a, b) => a.transactionId.localeCompare(b.transactionId)),
  }
}
