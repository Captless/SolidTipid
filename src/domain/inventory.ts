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

export function filterProducts(products: Product[], query: string, filter: StockFilter = 'all'): Product[] {
  const q = query.trim().toLocaleLowerCase()
  return products.filter(p => !p.deletedAt
    && (!q || p.title.toLocaleLowerCase().includes(q) || p.description.toLocaleLowerCase().includes(q))
    && (filter === 'all' || (filter === 'sold' ? isSold(p) : !isSold(p))))
}
