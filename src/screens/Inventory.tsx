import { useState } from 'react'
import { useData } from '../data/useData'
import { setProductSold } from '../data/repository'
import { filterProducts, isSold, productProfit, type StockFilter } from '../domain/inventory'
import { formatMoney } from '../domain/money'
import type { Product } from '../domain/types'
import { syncNow } from '../sync/client'
import { Button, Choice, Input } from '../components/ui'
import { ProductForm } from '../components/ProductForm'
import { Loading } from './common'

const read = (k: string) => new URLSearchParams(location.search).get(k) ?? ''

export function Inventory({ notify }: { notify: (m: string) => void }) {
  const data = useData()
  const [query, setQuery] = useState(read('q'))
  const [filter, setFilter] = useState<StockFilter>('all')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  function sync(patch: Record<string, string>) {
    const p = new URLSearchParams(location.search)
    Object.entries(patch).forEach(([k, v]) => v ? p.set(k, v) : p.delete(k))
    history.replaceState(null, '', `?${p.toString()}${location.hash}`)
  }

  async function toggleSold(product: Product) {
    const next = !isSold(product)
    if (busyId) return
    setBusyId(product.id)
    try {
      await setProductSold(product.id, next)
      notify(next ? 'Marked as sold…' : 'Marked as available…')
      void syncNow()
    } finally {
      setBusyId(null)
    }
  }

  if (!data) return <Loading />
  const { products } = data
  const visible = filterProducts(products, query, filter)
  const inStock = products.filter(p => !isSold(p)).length
  const sold = products.length - inStock
  const empty = products.length === 0
    ? 'No products yet. Add one with + Product.'
    : query || filter !== 'all' ? 'No matching products.' : 'No products yet.'

  return <>
    <div className="page-head"><h1>Inventory</h1><Button onClick={() => setAdding(true)}>+ Product</Button></div>
    <div className="surface surface--filters">
      <Input label="Search" name="q" autoComplete="off" value={query} onChange={e => { setQuery(e.target.value); sync({ q: e.target.value }) }} placeholder="Search titles…" />
      <Choice<StockFilter> label="Stock filter" value={filter} options={[
        { value: 'all', label: 'All' },
        { value: 'in-stock', label: 'In stock' },
        { value: 'sold', label: 'Sold' },
      ]} onChange={setFilter} />
      <p className="caption inventory-meta">{products.length} products · {inStock} in stock · {sold} sold</p>
    </div>
    <section className="list-section">
      <div className="list-heading"><h2>Products · {visible.length}</h2></div>
      {visible.length > 0 ? <ul className="product-grid">
        {visible.map(p => {
          const soldOut = isSold(p)
          const profit = productProfit(p)
          return <li key={p.id} className={`product-card${soldOut ? ' product-card--sold' : ''}`}>
            <button type="button" className="product-poster" onClick={() => setEditing(p)} aria-label={`Edit ${p.title}`}>
              {p.image
                ? <img className="product-poster-img" src={p.image} alt="" />
                : <span className="product-poster-empty" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><polyline points="21 16 15 10 5 19"/></svg>
                </span>}
              {soldOut && <span className="sold-badge">SOLD</span>}
            </button>
            <div className="product-card-body">
              <button type="button" className="product-name" onClick={() => setEditing(p)}>{p.title}</button>
              <p className="caption product-desc">{p.description || 'No description'}</p>
              <div className="product-lines">
                <div className="product-line"><span>Bought</span><strong className="tabular">{formatMoney(p.costPrice)}</strong></div>
                <div className="product-line"><span>Sale</span><strong className="tabular">{formatMoney(p.salePrice)}</strong></div>
                <div className="product-line"><span>Profit</span><strong className={`tabular ${profit >= 0 ? 'positive' : 'negative'}`}>{profit >= 0 ? '+' : '-'}{formatMoney(Math.abs(profit))}</strong></div>
              </div>
              <div className="product-card-foot">
                <span className="stock-pill">Stock {p.stock}</span>
                <Button className="btn--sell" variant={soldOut ? 'text' : 'primary'} onClick={() => void toggleSold(p)} disabled={busyId === p.id}>{soldOut ? 'Undo sold' : 'SOLD'}</Button>
              </div>
            </div>
          </li>
        })}
      </ul> : <p className="empty">{empty}</p>}
    </section>
    <ProductForm key={editing?.id ?? 'new'} open={adding || !!editing} onClose={() => { setAdding(false); setEditing(null) }} notify={notify} editing={editing ?? undefined} />
  </>
}
