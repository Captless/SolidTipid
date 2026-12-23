import { describe, expect, it } from 'vitest'
import type { Product } from './types'
import { applySale, applyUndoSale, filterProducts, isSold, isValidProduct, isValidSellQty, productProfit } from './inventory'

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

  it('validates sale quantities and decrements stock, marking sold only at zero', () => {
    expect(isValidSellQty(0, 3)).toBe(false)
    expect(isValidSellQty(4, 3)).toBe(false)
    expect(isValidSellQty(1.5, 3)).toBe(false)
    expect(isValidSellQty(2, 3)).toBe(true)
    const partial = applySale(product('p', { stock: 3 }), 2, 10)
    expect(partial.stock).toBe(1)
    expect(isSold(partial)).toBe(false)
    expect(partial.lastSaleQty).toBe(2)
    const final = applySale(partial, 1, 20)
    expect(final.stock).toBe(0)
    expect(isSold(final)).toBe(true)
    expect(final.soldAt).toBe(20)
    expect(() => applySale(final, 1, 30)).toThrow()
  })

  it('undoes last sale and restores stock', () => {
    const sold = applySale(product('p', { stock: 5 }), 2, 10)
    const undone = applyUndoSale(sold, 20)
    expect(undone.stock).toBe(5)
    expect(isSold(undone)).toBe(false)
    expect(undone.lastSaleQty).toBeUndefined()
    const legacy = product('legacy', { stock: 0, soldAt: 5 })
    expect(applyUndoSale(legacy, 20).stock).toBe(1)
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
