import { describe, expect, it } from 'vitest'
import type { Product } from './types'
import { filterProducts, isSold, isValidProduct, productProfit } from './inventory'

const product = (id: string, patch: Partial<Product> = {}): Product => ({
  id, title: id, description: '', costPrice: 10000, salePrice: 15000,
  stock: 2, createdAt: 1, updatedAt: 1, ...patch,
})

describe('inventory', () => {
  it('validates product fields', () => {
    expect(isValidProduct(product('p'))).toBe(true)
    expect(isValidProduct({ ...product('p'), title: '  ' })).toBe(false)
    expect(isValidProduct({ ...product('p'), costPrice: 0 })).toBe(false)
    expect(isValidProduct({ ...product('p'), salePrice: -1 })).toBe(false)
    expect(isValidProduct({ ...product('p'), stock: 1.5 })).toBe(false)
    expect(isValidProduct({ ...product('p'), stock: 0 })).toBe(true)
    expect(isValidProduct({ ...product('p'), salePrice: 5000 })).toBe(true)
  })

  it('derives sold status and profit', () => {
    expect(isSold(product('p'))).toBe(false)
    expect(isSold(product('p', { stock: 0 }))).toBe(true)
    expect(isSold(product('p', { soldAt: 5 }))).toBe(true)
    expect(productProfit(product('p'))).toBe(5000)
    expect(productProfit(product('p', { salePrice: 7000 }))).toBe(-3000)
  })

  it('filters by title or description and stock status', () => {
    const products = [
      product('a', { title: 'Denim Jacket', description: 'blue vintage' }),
      product('b', { title: 'Canvas Tote', description: 'denim straps', stock: 0 }),
      product('c', { title: 'Leather Boots', description: 'size 9', soldAt: 9 }),
      product('d', { title: 'Hidden', deletedAt: 9 }),
    ]
    expect(filterProducts(products, 'DENIM').map(p => p.id)).toEqual(['a', 'b'])
    expect(filterProducts(products, '', 'in-stock').map(p => p.id)).toEqual(['a'])
    expect(filterProducts(products, '', 'sold').map(p => p.id)).toEqual(['b', 'c'])
    expect(filterProducts(products, 'none').map(p => p.id)).toEqual([])
  })
})
