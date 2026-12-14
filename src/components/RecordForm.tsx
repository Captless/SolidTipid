import { useEffect, useState } from 'react'
import type { Category, Expense, PurchaseDetail } from '../domain/types'
import { fromInputDate, inputDate, parseMoney } from '../domain/money'
import { addCategory, deleteRecord, saveRecord } from '../data/repository'
import { syncNow } from '../sync/client'
import { Button, Input, Sheet } from './ui'

export function RecordForm({ open, onClose, categories, notify, editing }: {
  open: boolean; onClose: () => void; categories: Category[]; notify: (m: string) => void
  editing?: { record: Expense; purchase?: PurchaseDetail }
}) {
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [date, setDate] = useState(inputDate(Date.now()))
  const [onSale, setOnSale] = useState(false)
  const [original, setOriginal] = useState('')
  const [newName, setNewName] = useState('')
  const [addingCategory, setAddingCategory] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({}); setAddingCategory(false); setNewName(''); setConfirmDelete(false)
    if (editing) {
      const { record, purchase } = editing
      setDescription(record.description); setAmount((record.amount / 100).toFixed(2))
      setCategoryId(record.categoryId ?? ''); setDate(inputDate(record.date))
      setOnSale(!!purchase); setOriginal(purchase ? (purchase.originalPrice / 100).toFixed(2) : '')
    } else {
      setDescription(''); setAmount(''); setCategoryId(''); setDate(inputDate(Date.now()))
      setOnSale(false); setOriginal('')
    }
  }, [open, editing])

  async function createCategory() {
    if (!newName.trim()) { setErrors({ category: 'Enter a name…' }); return }
    try { const c = await addCategory(newName); setCategoryId(c.id); setNewName(''); setAddingCategory(false); setErrors({}); notify('Category added…') }
    catch (err) { setErrors({ category: err instanceof Error ? err.message : 'Could not add category.' }) }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const value = parseMoney(amount)
    const originalValue = onSale ? parseMoney(original) : null
    const next: Record<string, string> = {}
    if (!description.trim()) next.description = 'Enter a description…'
    if (value === null || value <= 0) next.amount = 'Enter an amount greater than zero…'
    if (onSale && (originalValue === null || value === null || originalValue <= 0 || originalValue < value)) next.original = 'Original price must be at least the amount…'
    setErrors(next)
    const first = Object.keys(next)[0]
    if (first) { requestAnimationFrame(() => document.getElementById(`rec-${first}`)?.focus()); return }
    setSaving(true)
    try {
      await saveRecord({
        description, amount: value!, categoryId: categoryId || undefined, date: fromInputDate(date),
        purchase: onSale ? { originalPrice: originalValue!, purchasePrice: value! } : undefined,
      }, editing?.record.id)
      notify('Saved…'); onClose(); void syncNow()
    } catch (err) { setErrors({ form: err instanceof Error ? err.message : 'Could not save.' }) }
    finally { setSaving(false) }
  }

  return <Sheet open={open} onClose={onClose} title={editing ? 'Edit expense' : 'Record expense'}>
    <form className="form" onSubmit={submit} noValidate>
      <Input id="rec-description" label="Description" name="description" autoComplete="off" value={description} onChange={e => setDescription(e.target.value)} error={errors.description} placeholder="What did you buy?…" />
      <Input id="rec-amount" label="Amount (₱)" name="amount" inputMode="decimal" autoComplete="off" value={amount} onChange={e => setAmount(e.target.value)} error={errors.amount} />
      <div className="field"><label htmlFor="rec-category">Category</label>
        <select id="rec-category" className="control" value={categoryId} onChange={e => setCategoryId(e.target.value)}>
          <option value="">None</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {!addingCategory && <button type="button" className="inline-new" onClick={() => setAddingCategory(true)}>+ New category</button>}
        {addingCategory && <div className="new-category"><Input id="rec-new" label="New category" name="newCategory" autoComplete="off" value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void createCategory() } }} error={errors.category} /><Button variant="text" onClick={createCategory}>Add</Button></div>}
      </div>
      <Input id="rec-date" label="Date" name="date" type="date" value={date} onChange={e => setDate(e.target.value)} />
      <label className="check"><input type="checkbox" checked={onSale} onChange={e => setOnSale(e.target.checked)} /> Bought on sale</label>
      {onSale && <Input id="rec-original" label="Original price (₱)" name="original" inputMode="decimal" autoComplete="off" value={original} onChange={e => setOriginal(e.target.value)} error={errors.original} />}
      {errors.form && <p className="error" role="alert">{errors.form}</p>}
      <div className="form-actions">
        {editing && <Button type="button" variant="text" onClick={async () => { if (!confirmDelete) { setConfirmDelete(true); return } try { await deleteRecord(editing.record.id); notify('Deleted…'); onClose(); void syncNow() } catch (err) { setErrors({ form: err instanceof Error ? err.message : 'Could not delete.' }) } }}>{confirmDelete ? 'Confirm delete' : 'Delete'}</Button>}
        <Button type="button" variant="text" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={saving}>Save</Button>
      </div>
    </form>
  </Sheet>
}
