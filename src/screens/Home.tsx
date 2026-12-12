import { useState } from 'react'
import { useData } from '../data/useData'
import { monthSummary, purchaseSavings } from '../domain/finance'
import { formatDate, formatMonth, formatMoney } from '../domain/money'
import { Amount, Button, List, ListRow } from '../components/ui'
import { RecordForm } from '../components/RecordForm'
import { Loading } from './common'

export function Home({ notify }: { notify: (m: string) => void }) {
  const data = useData()
  const [adding, setAdding] = useState(false)
  if (!data) return <Loading />
  const { records, purchaseDetails, categories } = data
  const month = monthSummary(records, purchaseDetails, Date.now())
  const totalSaved = purchaseSavings(purchaseDetails, records)
  const sales = purchaseDetails
    .map(d => ({ d, r: records.find(r => r.id === d.transactionId && !r.deletedAt) }))
    .filter(x => x.r && x.d.originalPrice > 0 && x.d.purchasePrice <= x.d.originalPrice && x.d.purchasePrice === x.r!.amount)
    .sort((a, b) => b.r!.date - a.r!.date || b.r!.createdAt - a.r!.createdAt)
    .slice(0, 5)

  return <>
    <div className="page-head"><div><p className="caption">{formatMonth(Date.now())}</p><h1>Expenses</h1></div><Button onClick={() => setAdding(true)}>+ Record</Button></div>
    <div className="stack">
      <section className="surface">
        <div className="metric"><span className="caption">Spent this month</span><Amount value={month.spent} /></div>
        <div className="metric"><span className="caption">Saved this month</span><Amount value={month.saved} signed /></div>
        <div className="metric metric--total"><span className="caption">Total saved from sales</span><Amount value={totalSaved} signed /></div>
      </section>
      <section className="section"><h2>Recent sale savings</h2>
        <List empty="No sale purchases yet." scroll>
          {sales.map(({ d, r }) => <ListRow key={d.transactionId} primary={r!.description} secondary={`${formatDate(r!.date)} · paid ${formatMoney(d.purchasePrice)} from ${formatMoney(d.originalPrice)}`} amount={<Amount value={d.originalPrice - d.purchasePrice} signed />} />)}
        </List>
      </section>
    </div>
    <RecordForm open={adding} onClose={() => setAdding(false)} categories={categories} notify={notify} />
  </>
}
