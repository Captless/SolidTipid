import { useState } from 'react'
import type { Category } from '../domain/types'
import { addCategory, deleteCategory, renameCategory } from '../data/repository'
import { useData } from '../data/useData'
import { Button, Input, List, ListRow, Sheet } from './ui'

export function CategoryManager({ open, onClose, notify }: { open: boolean; onClose: () => void; notify: (m: string) => void }) {
  const categories = useData()?.categories ?? []
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<Category | null>(null)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  async function remove(id: string) {
    setError('')
    try { await deleteCategory(id); setConfirmDelete(null); notify('Category deleted…') }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not delete category.') }
  }

  async function add() {
    setError('')
    try { await addCategory(name); setName(''); notify('Category added…') }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not add category.') }
  }
  async function save() {
    if (!editing) return
    setError('')
    try { await renameCategory(editing.id, editing.name); setEditing(null); notify('Category updated…') }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update category.') }
  }

  return <Sheet open={open} onClose={onClose} title="Categories">
    <div className="form">
      <div className="new-category"><Input label="New category" name="newCategory" autoComplete="off" value={name} onChange={e => setName(e.target.value)} error={error} /><Button variant="text" onClick={add}>Add</Button></div>
      <List empty="No categories yet. Add one above.">
        {categories.map(c => <ListRow key={c.id}
          primary={editing?.id === c.id
            ? <input className="control" aria-label={`Rename ${c.name}`} value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} />
            : c.name}
          amount={<span className="row"><button type="button" className="btn btn--text" onClick={() => { setEditing(c); setConfirmDelete(null) }}>Rename</button><button type="button" className="btn btn--text" onClick={() => confirmDelete === c.id ? void remove(c.id) : setConfirmDelete(c.id)}>{confirmDelete === c.id ? 'Confirm' : 'Delete'}</button></span>}
        />)}
      </List>
      {editing && <div className="form-actions"><Button variant="text" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={save}>Save</Button></div>}
    </div>
  </Sheet>
}
