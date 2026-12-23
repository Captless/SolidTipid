export type ID = string
export type Timestamp = number

export interface Setting {
  key: string
  value: unknown
}

export interface Product {
  id: ID
  title: string
  description: string
  image?: string
  costPrice: number
  salePrice: number
  stock: number
  soldAt?: Timestamp
  lastSaleQty?: number
  lastSaleAt?: Timestamp
  createdAt: Timestamp
  updatedAt: Timestamp
  deletedAt?: Timestamp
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
  products: Product[]
}
