import { db, uid } from './db'
import type { Category, Expense, PurchaseDetail, SyncConfig, SyncSnapshot } from '../domain/types'
import { isValidPurchase } from '../domain/finance'

const now = () => Date.now()
const requirePositive = (amount: number) => { if (!Number.isInteger(amount) || amount <= 0) throw new Error('Enter an amount greater than zero…') }

export const listCategories = () => db.categories.filter(c => !c.deletedAt).toArray()
export const listRecords = () => db.transactions.orderBy('date').reverse().toArray()
export const listPurchaseDetails = () => db.purchaseDetails.toArray()

export async function addCategory(name: string) {
  const clean = name.trim()
  if (!clean) throw new Error('Enter a category name…')
  if (await db.categories.where('name').equals(clean).filter(c => !c.deletedAt).count()) throw new Error('Category already exists…')
  const t = now()
  const category: Category = { id: uid(), name: clean, createdAt: t, updatedAt: t }
  await db.categories.add(category)
  return category
}

export async function renameCategory(id: string, name: string) {
  const clean = name.trim()
  if (!clean) throw new Error('Enter a category name…')
  await db.categories.update(id, { name: clean, updatedAt: now() })
}

export async function deleteCategory(id: string) {
  const t = now()
  await db.transaction('rw', db.categories, db.transactions, async () => {
    await db.categories.update(id, { deletedAt: t, updatedAt: t })
    await db.transactions.where('categoryId').equals(id).modify({ categoryId: undefined, updatedAt: t })
  })
}

export interface ExpenseInput {
  description: string
  amount: number
  categoryId?: string
  date: number
  purchase?: Pick<PurchaseDetail, 'originalPrice' | 'purchasePrice' | 'store'>
}

export async function saveRecord(input: ExpenseInput, id?: string) {
  requirePositive(input.amount)
  if (!input.description.trim()) throw new Error('Enter a description…')
  if (input.purchase) {
    if (!isValidPurchase({ ...input.purchase, transactionId: '' })) throw new Error('Enter a valid original and purchase price…')
    if (input.purchase.purchasePrice !== input.amount) throw new Error('Purchase price must match the amount…')
  }
  const category = input.categoryId ? await db.categories.get(input.categoryId) : undefined
  const t = now()
  const record: Expense = {
    id: id ?? uid(), description: input.description.trim(), amount: input.amount,
    categoryId: input.categoryId, categoryName: category?.name,
    date: input.date, createdAt: t, updatedAt: t,
  }
  await db.transaction('rw', db.transactions, db.purchaseDetails, async () => {
    if (id) {
      const existing = await db.transactions.get(id)
      if (!existing) throw new Error('Record not found…')
      await db.transactions.update(id, { ...record, createdAt: existing.createdAt })
      await db.purchaseDetails.delete(id)
    } else await db.transactions.add(record)
    if (input.purchase) await db.purchaseDetails.add({ ...input.purchase, transactionId: record.id })
  })
  return record
}

export async function deleteRecord(id: string) {
  await db.transaction('rw', db.transactions, db.purchaseDetails, async () => {
    await db.purchaseDetails.delete(id)
    await db.transactions.update(id, { deletedAt: now(), updatedAt: now() })
  })
}

export interface Backup {
  version: 3
  exportedAt: number
  categories: Category[]
  transactions: Expense[]
  purchaseDetails: PurchaseDetail[]
}

export async function exportData(): Promise<Backup> {
  const [categories, transactions, purchaseDetails] = await Promise.all([
    listCategories(), listRecords(), listPurchaseDetails(),
  ])
  return { version: 3, exportedAt: now(), categories, transactions, purchaseDetails }
}

export async function clearAllData() {
  await db.transaction('rw', db.categories, db.transactions, db.purchaseDetails, async () => {
    await Promise.all([db.categories.clear(), db.transactions.clear(), db.purchaseDetails.clear()])
  })
}

export async function importData(backup: Backup, mode: 'merge' | 'replace') {
  if (!backup || backup.version !== 3 || !Array.isArray(backup.categories) || !Array.isArray(backup.transactions)) throw new Error('Invalid backup file…')
  const tables = [db.categories, db.transactions, db.purchaseDetails]
  await db.transaction('rw', tables, async () => {
    if (mode === 'replace') await Promise.all(tables.map(t => t.clear()))
    await Promise.all([
      db.categories.bulkPut(backup.categories), db.transactions.bulkPut(backup.transactions),
      db.purchaseDetails.bulkPut(backup.purchaseDetails),
    ])
  })
}

export const getSetting = async <T,>(key: string): Promise<T | undefined> =>
  ((await db.settings.get(key))?.value as T | undefined)

export const setSetting = async <T,>(key: string, value: T) => {
  await db.settings.put({ key, value })
}

export const deleteSetting = async (key: string) => {
  await db.settings.delete(key)
}

export const getSyncConfig = () => getSetting<SyncConfig>('sync')
export const setSyncConfig = (config: SyncConfig) => setSetting('sync', config)
export const deleteSyncConfig = () => deleteSetting('sync')

export async function getSyncSnapshot(deviceId: string): Promise<SyncSnapshot> {
  const [categories, transactions, purchaseDetails] = await Promise.all([
    db.categories.toArray(), db.transactions.toArray(), db.purchaseDetails.toArray(),
  ])
  return { format: 1, deviceId, savedAt: now(), categories, transactions, purchaseDetails }
}

export async function applySyncSnapshot(snapshot: SyncSnapshot) {
  if (snapshot?.format !== 1 || !Array.isArray(snapshot.categories) || !Array.isArray(snapshot.transactions) || !Array.isArray(snapshot.purchaseDetails)) {
    throw new Error('Invalid sync data…')
  }
  const tables = [db.categories, db.transactions, db.purchaseDetails]
  await db.transaction('rw', tables, async () => {
    await Promise.all(tables.map(t => t.clear()))
    await Promise.all([
      db.categories.bulkPut(snapshot.categories), db.transactions.bulkPut(snapshot.transactions),
      db.purchaseDetails.bulkPut(snapshot.purchaseDetails),
    ])
  })
}
