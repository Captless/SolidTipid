import { useEffect, useState } from 'react'
import type { Product } from '../domain/types'
import { moveImage, productImages } from '../domain/inventory'
import { parseMoney } from '../domain/money'
import { readProductImage } from '../domain/photo'
import { deleteProduct, saveProduct } from '../data/repository'
import { syncNow } from '../sync/client'
import { Button, Field, Input, Sheet } from './ui'

export function ProductForm({ open, onClose, notify, editing }: {
  open: boolean
  onClose: () => void
  notify: (m: string) => void
  editing?: Product
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [images, setImages] = useState<string[]>([])
  const [cost, setCost] = useState('')
  const [sale, setSale] = useState('')
  const [stock, setStock] = useState('1')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [processingPhoto, setProcessingPhoto] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({}); setConfirmDelete(false)
    if (editing) {
      setTitle(editing.title)
      setDescription(editing.description)
      setImages(productImages(editing))
      setCost((editing.costPrice / 100).toFixed(2))
      setSale((editing.salePrice / 100).toFixed(2))
      setStock(String(editing.stock))
    } else {
      setTitle(''); setDescription(''); setImages([]); setCost(''); setSale(''); setStock('1')
    }
  }, [open, editing])

  async function pickPhotos(files: FileList | null) {
    if (!files?.length) return
    setErrors(e => ({ ...e, photo: '' }))
    setProcessingPhoto(true)
    const failed: string[] = []
    try {
      for (const file of Array.from(files)) {
        try {
          const data = await readProductImage(file)
          setImages(prev => [...prev, data])
        } catch (err) {
          failed.push(err instanceof Error ? err.message : 'Could not load image.')
        }
      }
      if (failed.length) setErrors(e => ({ ...e, photo: failed[0] }))
    } finally {
      setProcessingPhoto(false)
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const costPrice = parseMoney(cost)
    const salePrice = parseMoney(sale)
    const next: Record<string, string> = {}
    if (!title.trim()) next.title = 'Enter a product title…'
    if (costPrice === null || costPrice <= 0) next.cost = 'Enter the price you bought it for…'
    if (salePrice === null || salePrice <= 0) next.sale = 'Enter the intended selling price…'
    if (!/^\d+$/.test(stock.trim())) next.stock = 'Enter a whole stock count (0 or more)…'
    setErrors(next)
    const first = Object.keys(next)[0]
    if (first) { requestAnimationFrame(() => document.getElementById(`prod-${first}`)?.focus()); return }
    setSaving(true)
    try {
      await saveProduct({
        title, description, images,
        costPrice: costPrice!, salePrice: salePrice!, stock: Number(stock.trim()),
      }, editing?.id)
      notify(editing ? 'Product updated…' : 'Product added…')
      onClose()
      void syncNow()
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Could not save product.' })
    } finally {
      setSaving(false)
    }
  }

  return <Sheet open={open} onClose={onClose} title={editing ? 'Edit product' : 'Add product'}>
    <form className="form" onSubmit={submit} noValidate>
      <Input id="prod-title" label="Product title" name="title" autoComplete="off" value={title} onChange={e => setTitle(e.target.value)} error={errors.title} placeholder="e.g. Vintage denim jacket" />
      <Field label="Description" htmlFor="prod-description" error={errors.description}>
        <textarea id="prod-description" className="control" name="description" rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Condition, notes, details…" />
      </Field>
      <div className="field">
        <label htmlFor="prod-image">Product photos</label>
        <input id="prod-image" className="control photo-input" type="file" accept="image/*" multiple disabled={processingPhoto} onChange={e => { void pickPhotos(e.target.files); e.target.value = '' }} />
        {errors.photo && <p className="error" role="alert">{errors.photo}</p>}
        {(images.length > 0 || processingPhoto) && <div className="photo-strip">
          {images.map((src, i) => <div key={`${i}-${src.length}`} className="photo-thumb">
            <img src={src} alt={`Photo ${i + 1} of ${images.length}`} width={72} height={72} />
            {i === 0 && <span className="photo-cover-tag">Cover</span>}
            <button type="button" className="photo-remove" onClick={() => setImages(prev => prev.filter((_, idx) => idx !== i))} aria-label={`Remove photo ${i + 1}`}>×</button>
            <div className="photo-move">
              <button type="button" className="photo-move-btn" disabled={i === 0} onClick={() => setImages(prev => moveImage(prev, i, 0))} aria-label={`Use photo ${i + 1} as cover`}>«</button>
              <button type="button" className="photo-move-btn" disabled={i === 0} onClick={() => setImages(prev => moveImage(prev, i, i - 1))} aria-label={`Move photo ${i + 1} earlier`}>‹</button>
              <button type="button" className="photo-move-btn" disabled={i === images.length - 1} onClick={() => setImages(prev => moveImage(prev, i, i + 1))} aria-label={`Move photo ${i + 1} later`}>›</button>
            </div>
          </div>)}
          {processingPhoto && <span className="caption">Processing photos…</span>}
        </div>}
        {images.length > 1 && <p className="caption">First photo is the thumbnail. Use « to make any photo the cover.</p>}
      </div>
      <div className="form-grid">
        <Input id="prod-cost" label="Bought price (₱)" name="cost" inputMode="decimal" autoComplete="off" value={cost} onChange={e => setCost(e.target.value)} error={errors.cost} placeholder="0.00" />
        <Input id="prod-sale" label="Intended sale price (₱)" name="sale" inputMode="decimal" autoComplete="off" value={sale} onChange={e => setSale(e.target.value)} error={errors.sale} placeholder="0.00" />
      </div>
      <Input id="prod-stock" label="Stock count" name="stock" inputMode="numeric" autoComplete="off" value={stock} onChange={e => setStock(e.target.value)} error={errors.stock} />
      {errors.form && <p className="error" role="alert">{errors.form}</p>}
      <div className="form-actions">
        {editing && <Button variant="text" onClick={async () => { if (!confirmDelete) { setConfirmDelete(true); return } try { await deleteProduct(editing.id); notify('Product deleted…'); onClose(); void syncNow() } catch (err) { setErrors({ form: err instanceof Error ? err.message : 'Could not delete product.' }) } }}>{confirmDelete ? 'Confirm delete' : 'Delete'}</Button>}
        <Button variant="text" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={saving} disabled={processingPhoto}>Save</Button>
      </div>
    </form>
  </Sheet>
}
