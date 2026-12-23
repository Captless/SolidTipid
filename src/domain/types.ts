export type ID = string
export type Timestamp = number

export interface Setting {
  key: string
  value: unknown
}

export interface Category {
  id: ID
  name: string
  createdAt: Timestamp
  updatedAt: Timestamp
  deletedAt?: Timestamp
}

export interface Expense {
  id: ID
  description: string
  amount: number
  categoryId?: ID
  categoryName?: string
  date: Timestamp
  createdAt: Timestamp
  updatedAt: Timestamp
  deletedAt?: Timestamp
}

export interface PurchaseDetail {
  transactionId: ID
  originalPrice: number
  purchasePrice: number
  store?: string
}

export interface SyncConfig {
  code: string
  deviceId: ID
  createdAt: Timestamp
  lastSyncAt?: Timestamp
  deviceCount?: number
}

export interface SyncBlob {
  deviceId: ID
  savedAt: Timestamp
  blob: string
}

export interface SyncSnapshot {
  format: 1
  deviceId: ID
  savedAt: Timestamp
  categories: Category[]
  transactions: Expense[]
  purchaseDetails: PurchaseDetail[]
}
