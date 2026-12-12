import { useLiveQuery } from 'dexie-react-hooks'
import { listCategories, listPurchaseDetails, listRecords } from './repository'

export function useData() {
  return useLiveQuery(async () => ({
    categories: await listCategories(),
    records: await listRecords(),
    purchaseDetails: await listPurchaseDetails(),
  }), [], null)
}
