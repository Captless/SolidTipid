import { useEffect, useState } from 'react'
import { useData } from '../data/useData'
import { sellProduct, undoSale } from '../data/repository'
import { coverImage, filterProducts, hasSales, isSold, periodProfit, productProfit, soldQty, type ProfitPeriod, type StockFilter } from '../domain/inventory'
import { formatMoney } from '../domain/money'
import type { Product } from '../domain/types'
import { syncNow } from '../sync/client'
import { Button, Choice } from '../components/ui'
import { ImagePreview } from '../components/ImagePreview'
import { ProductForm } from '../components/ProductForm'
import { SellSheet } from '../components/SellSheet'
import { Loading } from './common'

type ViewMode = 'grid' | 'list'
const VIEW_KEY = 'solidtipid.inventory-view'
const readView = (): ViewMode => {
  try { return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid' } catch { return 'grid' }
}

function ProductPoster({ product, onPreview }: { product: Product; onPreview: () => void }) {
  const thumb = coverImage(product)
  const soldOut = isSold(product)
  const inner = <>
    {thumb
      ? <img className="product-poster-img" src={thumb} alt="" width={320} height={240} loading="lazy" decoding="async" />
      : <span className="product-poster-empty" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><polyline points="21 16 15 10 5 19"/></svg>
      </span>}
    {soldOut && <span className="sold-badge">SOLD</span>}
  </>
  return thumb
    ? <button type="button" className="product-poster" onClick={onPreview} aria-label={`Preview photo of ${product.title}`}>{inner}</button>
    : <div className="product-poster product-poster--static">{inner}</div>
}

const params = () => new URLSearchParams(location.search)
const readFilter = (): StockFilter => params().get('status') === 'sold' ? 'sold' : 'all'
const readPeriod = (): ProfitPeriod => {
  const value = params().get('profit')
  return value === 'today' || value === '7d' || value === 'month' ? value : 'all'
}
const profitOptions: { value: ProfitPeriod; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: 'month', label: 'Month' },
  { value: 'all', label: 'All time' },
]

export function Inventory({ notify }: { notify: (m: string) => void }) {
  const data = useData()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<StockFilter>(readFilter)
  const [period, setPeriod] = useState<ProfitPeriod>(readPeriod)
  const [view, setView] = useState<ViewMode>(readView)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [previewing, setPreviewing] = useState<Product | null>(null)
  const [selling, setSelling] = useState<Product | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  function sync(patch: Record<string, string>) {
    const p = params()
    Object.entries(patch).forEach(([k, v]) => v ? p.set(k, v) : p.delete(k))
    history.replaceState(null, '', `?${p.toString()}${location.hash}`)
  }

  useEffect(() => {
    const onPop = () => {
      setFilter(readFilter())
      setPeriod(readPeriod())
    }
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])

  function changeQuery(value: string) {
    setQuery(value)
  }

  function changeFilter(value: StockFilter) {
    setFilter(value)
    sync({ status: value === 'all' ? '' : value })
  }

  function changePeriod(value: ProfitPeriod) {
    setPeriod(value)
    sync({ profit: value === 'all' ? '' : value })
  }

  function changeView(value: ViewMode) {
    setView(value)
    try { localStorage.setItem(VIEW_KEY, value) } catch { /* storage unavailable */ }
  }

  async function handleSale(product: Product) {
    if (busyId) return
    if (isSold(product)) {
      setBusyId(product.id)
      try {
        await undoSale(product.id)
        notify('Sale undone…')
        void syncNow()
      } finally {
        setBusyId(null)
      }
    } else if (product.stock > 1) {
      setSelling(product)
    } else {
      setBusyId(product.id)
      try {
        await sellProduct(product.id, 1)
        notify('Product sold…')
        void syncNow()
      } finally {
        setBusyId(null)
      }
    }
  }

  if (!data) return <Loading />
  const { products } = data
  const visible = filterProducts(products, query, filter)
  const sold = products.filter(hasSales).length
  const hasFilters = !!query.trim() || filter !== 'all'
  const empty = products.length === 0
    ? 'No products yet. Add one with + Product.'
    : hasFilters ? 'No matching products.' : 'No products yet.'
  const profit = periodProfit(products, period)
  const periodLabel = profitOptions.find(o => o.value === period)?.label ?? 'All time'

  return <>
    <div className="page-head"><h1>Inventory</h1><Button onClick={() => setAdding(true)}>+ Product</Button></div>
    <div className="profit-row" aria-label="Profit tracker">
      <p className="caption" aria-live="polite">{periodLabel} profit <strong className={`profit-amount tabular${profit > 0 ? ' positive' : profit < 0 ? ' negative' : ''}`}>{profit > 0 ? '+' : profit < 0 ? '-' : ''}{formatMoney(Math.abs(profit))}</strong></p>
      <Choice<ProfitPeriod> label="Profit period" value={period} options={profitOptions} onChange={changePeriod} />
    </div>
    <div className="surface surface--filters">
      <div className="field search-field">
        <label htmlFor="inv-search">Search</label>
        <div className="search-wrap">
          <input id="inv-search" name="q" className="control" autoComplete="off" value={query} onChange={e => changeQuery(e.target.value)} placeholder="Search titles…" />
          {query && <button type="button" className="search-clear" onClick={() => changeQuery('')} aria-label="Clear search">×</button>}
        </div>
      </div>
      <Choice<StockFilter> label="Stock filter" value={filter} options={[
        { value: 'all', label: 'All' },
        { value: 'sold', label: 'Sold' },
      ]} onChange={changeFilter} />
      <p className="caption inventory-meta" aria-live="polite">{products.length} product{products.length === 1 ? '' : 's'} · {sold} sold</p>
    </div>
    <section className="list-section">
      <div className="list-heading">
        <h2>Products · {visible.length}</h2>
        <Choice<ViewMode> label="Product view" value={view} options={[
          { value: 'grid', label: 'Grid' },
          { value: 'list', label: 'List' },
        ]} onChange={changeView} />
      </div>
      {visible.length > 0 ? <ul className={view === 'grid' ? 'product-grid' : 'product-list'}>
        {visible.map(p => {
          const soldOut = isSold(p)
          const itemProfit = productProfit(p)
          const soldCount = soldOut ? 0 : soldQty(p)
          const profitClass = `tabular ${itemProfit >= 0 ? 'positive' : 'negative'}`
          const profitText = `${itemProfit >= 0 ? '+' : '-'}${formatMoney(Math.abs(itemProfit))}`
          const sellButton = <Button className="btn--sell" variant={soldOut ? 'text' : 'primary'} onClick={() => void handleSale(p)} disabled={busyId === p.id}>{soldOut ? 'Undo sale' : 'SOLD'}</Button>
          if (view === 'list') return <li key={p.id} className={`product-row${soldOut ? ' product-row--sold' : ''}`}>
            <ProductPoster product={p} onPreview={() => setPreviewing(p)} />
            <div className="product-row-main">
              <h3 className="product-name"><button type="button" className="product-name-btn" onClick={() => setEditing(p)} aria-label={`Edit ${p.title}`}>{p.title}</button></h3>
              <p className="caption product-desc">{p.description || 'No description'}</p>
              <div className="product-badges product-badges--start">
                {soldCount > 0 && <span className="sold-count-pill">Sold {soldCount}</span>}
                <span className="stock-pill">Stock {p.stock}</span>
              </div>
            </div>
            <div className="product-row-side">
              <div className="product-row-prices">
                <span className="caption product-row-bought">Bought <strong className="tabular">{formatMoney(p.costPrice)}</strong></span>
                <span className="caption">Sale <strong className="tabular">{formatMoney(p.salePrice)}</strong></span>
                <span className="caption">Profit <strong className={profitClass}>{profitText}</strong></span>
              </div>
              {sellButton}
            </div>
          </li>
          return <li key={p.id} className={`product-card${soldOut ? ' product-card--sold' : ''}`}>
            <ProductPoster product={p} onPreview={() => setPreviewing(p)} />
            <div className="product-card-body">
              <h3 className="product-name"><button type="button" className="product-name-btn" onClick={() => setEditing(p)} aria-label={`Edit ${p.title}`}>{p.title}</button></h3>
              <p className="caption product-desc">{p.description || 'No description'}</p>
              <div className="product-lines">
                <div className="product-line"><span>Bought</span><strong className="tabular">{formatMoney(p.costPrice)}</strong></div>
                <div className="product-line"><span>Sale</span><strong className="tabular">{formatMoney(p.salePrice)}</strong></div>
                <div className="product-line"><span>Profit</span><strong className={profitClass}>{profitText}</strong></div>
              </div>
              <div className="product-card-foot">
                <div className="product-badges">
                  {soldCount > 0 && <span className="sold-count-pill">Sold {soldCount}</span>}
                  <span className="stock-pill">Stock {p.stock}</span>
                </div>
                {sellButton}
              </div>
            </div>
          </li>
        })}
      </ul> : <div className="inventory-empty">
        <p className="empty">{empty}</p>
        {hasFilters && <Button variant="text" onClick={() => { changeQuery(''); changeFilter('all') }}>Clear filters</Button>}
      </div>}
    </section>
    <ImagePreview product={previewing} onClose={() => setPreviewing(null)} onEdit={() => { const p = previewing; setPreviewing(null); setEditing(p) }} />
    <ProductForm key={editing?.id ?? 'new'} open={adding || !!editing} onClose={() => { setAdding(false); setEditing(null) }} notify={notify} editing={editing ?? undefined} />
    <SellSheet product={selling} onClose={() => setSelling(null)} notify={notify} />
  </>
}
