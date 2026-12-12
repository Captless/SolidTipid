import { useState } from 'react'
import { useData } from '../data/useData'
import { formatDate } from '../domain/money'
import type { Expense } from '../domain/types'
import { Amount, Button, Input, List, ListRow, Select } from '../components/ui'
import { RecordForm } from '../components/RecordForm'
import { Loading } from './common'

const read = (k: string) => new URLSearchParams(location.search).get(k) ?? ''

export function Records({ notify }: { notify: (m: string) => void }) {
  const data = useData()
  const [query, setQuery] = useState(read('q'))
  const [category, setCategory] = useState(read('category'))
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Expense | null>(null)

  function sync(patch: Record<string, string>) {
    const p = new URLSearchParams(location.search)
    Object.entries(patch).forEach(([k, v]) => v ? p.set(k, v) : p.delete(k))
    history.replaceState(null, '', `?${p.toString()}${location.hash}`)
  }
  if (!data) return <Loading />
  const { records, categories, purchaseDetails } = data
  const filtered = records.filter(r => !r.deletedAt
    && (!query || r.description.toLowerCase().includes(query.toLowerCase()))
    && (!category || r.categoryId === category))
  const savedFor = new Set(purchaseDetails.map(p => p.transactionId))

  return <>
    <div className="page-head"><h1>Records</h1><Button onClick={() => setAdding(true)}>+ Record</Button></div>
    <div className="surface surface--filters">
      <Input label="Search" name="q" autoComplete="off" value={query} onChange={e => { setQuery(e.target.value); sync({ q: e.target.value }) }} placeholder="Search descriptions…" />
      <Select label="Category" name="category" value={category} onChange={e => { setCategory(e.target.value); sync({ category: e.target.value }) }}><option value="">All categories</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
    </div>
    <section className="section section--scroll"><h2>History · {filtered.length}</h2>
      <List empty="Nothing recorded yet." scroll>
        {filtered.map(r => <ListRow key={r.id} primary={r.description} secondary={`${r.categoryName ?? 'Uncategorized'} · ${formatDate(r.date)}${savedFor.has(r.id) ? ' · sale' : ''}`} amount={<Amount value={r.amount} />} onClick={() => setEditing(r)} />)}
      </List>
    </section>
    <RecordForm open={adding} onClose={() => setAdding(false)} categories={categories} notify={notify} />
    {editing && <RecordForm open={!!editing} onClose={() => setEditing(null)} categories={categories} notify={notify} editing={{ record: editing, purchase: purchaseDetails.find(p => p.transactionId === editing.id) }} />}
  </>
}
