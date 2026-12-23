import type { Product } from './types'

export type StockFilter = 'all' | 'in-stock' | 'sold'

export const isSold = (p: Product): boolean => p.stock === 0 || !!p.soldAt

export const productProfit = (p: Product): number => p.salePrice - p.costPrice

export function isValidProduct(p: Pick<Product, 'title' | 'costPrice' | 'salePrice' | 'stock'>): boolean {
  return !!p.title.trim()
    && Number.isInteger(p.costPrice) && p.costPrice > 0
    && Number.isInteger(p.salePrice) && p.salePrice > 0
    && Number.isInteger(p.stock) && p.stock >= 0
}

export const isValidSellQty = (qty: number, stock: number): boolean =>
  Number.isInteger(qty) && qty >= 1 && qty <= stock

export function applySale(p: Product, qty: number, at = Date.now()): Product {
  if (!isValidSellQty(qty, p.stock)) throw new Error('Enter a quantity between 1 and the current stock…')
  const stock = p.stock - qty
  return { ...p, stock, soldAt: stock === 0 ? at : undefined, lastSaleQty: qty, lastSaleAt: at, updatedAt: at }
}

export function applyUndoSale(p: Product, at = Date.now()): Product {
  const last = p.lastSaleQty && p.lastSaleQty > 0 ? p.lastSaleQty : 0
  const stock = p.stock === 0 ? (last || 1) : p.stock + last
  return { ...p, stock, soldAt: undefined, lastSaleQty: undefined, lastSaleAt: undefined, updatedAt: at }
}

export function filterProducts(products: Product[], query: string, filter: StockFilter = 'all'): Product[] {
  const q = query.trim().toLocaleLowerCase()
  return products.filter(p => !p.deletedAt
    && (!q || p.title.toLocaleLowerCase().includes(q) || p.description.toLocaleLowerCase().includes(q))
    && (filter === 'all' || (filter === 'sold' ? isSold(p) : !isSold(p))))
}
