import type { Product } from '../domain/types'
import { Button, Sheet } from './ui'

export function ImagePreview({ product, onClose, onEdit }: {
  product: Product | null
  onClose: () => void
  onEdit: () => void
}) {
  return <Sheet open={!!product} onClose={onClose} title={product?.title ?? 'Product photo'} meta="Photo">
    {product?.image && <div className="preview-frame">
      <img className="preview-img" src={product.image} alt={`Photo of ${product.title}`} />
    </div>}
    <div className="form-actions"><Button onClick={onEdit}>Edit product</Button></div>
  </Sheet>
}
