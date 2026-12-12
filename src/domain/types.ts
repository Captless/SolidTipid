export type ID = string
export type Timestamp = number

export interface Category {
  id: ID
  name: string
  createdAt: Timestamp
  updatedAt: Timestamp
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
