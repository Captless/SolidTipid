import { useState } from 'react'
import { useData } from '../data/useData'
import { monthSummary, purchaseSavings } from '../domain/finance'
import { formatDate, formatMonth, formatMoney } from '../domain/money'
import { syncNow } from '../sync/client'
import { Amount, Button, ListRow, ListSection } from '../components/ui'
import { RecordForm } from '../components/RecordForm'
import { Loading } from './common'

export function Home({ notify }: { notify: (m: string) => void }) {
  const data = useData()
  const [adding, setAdding] = useState(false)
  const [syncing, setSyncing] = useState(false)
  if (!data) return <Loading />
  const { records, purchaseDetails, categories, sync } = data
  const month = monthSummary(records, purchaseDetails, Date.now())
  const totalSaved = purchaseSavings(purchaseDetails, records)
  const sales = purchaseDetails
    .map(d => ({ d, r: records.find(r => r.id === d.transactionId && !r.deletedAt) }))
    .filter(x => x.r && x.d.originalPrice > 0 && x.d.purchasePrice <= x.d.originalPrice && x.d.purchasePrice === x.r!.amount)
    .sort((a, b) => b.r!.date - a.r!.date || b.r!.createdAt - a.r!.createdAt)
    .slice(0, 5)

  const syncStatus = sync ? (sync.lastSyncAt ? 'in sync' : 'not synced') : 'sync off'

  const handleResync = async () => {
    setSyncing(true)
    try { await syncNow() } finally { setSyncing(false) }
  }

  return <>
    <div className="page-head"><div><p className="caption">{formatMonth(Date.now())}</p><h1>Expenses</h1></div><Button variant="text" onClick={handleResync} disabled={syncing} aria-label={syncing ? 'Syncing…' : 'Resync'}>⟳</Button></div>
    <div className="stack">
      <section className="surface summary">
        <div className="summary-primary">
          <p className="caption">Spent this month</p>
          <Amount value={month.spent} />
        </div>
        <div className="summary-secondary">
          <p className="caption">Saved this month</p>
          <Amount value={month.saved} signed />
        </div>
        <p className="sync-status">{syncStatus}</p>
      </section>
      <ListSection title="Recent sale savings" caption={`${formatMoney(totalSaved)} saved in total`} empty="No sale purchases yet.">
        {sales.map(({ d, r }) => <ListRow key={d.transactionId} primary={r!.description} secondary={`${formatDate(r!.date)} · paid ${formatMoney(d.purchasePrice)} from ${formatMoney(d.originalPrice)}`} amount={<Amount value={d.originalPrice - d.purchasePrice} signed />} />)}
      </ListSection>
    </div>
    <RecordForm open={adding} onClose={() => setAdding(false)} categories={categories} notify={notify} />
  </>
}
