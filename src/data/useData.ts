import { useLiveQuery } from 'dexie-react-hooks'
import { listCategories, listPurchaseDetails, listRecords, getSyncConfig } from './repository'

export function useData() {
  return useLiveQuery(async () => ({
    categories: await listCategories(),
    records: await listRecords(),
    purchaseDetails: await listPurchaseDetails(),
    sync: await getSyncConfig(),
  }), [], null)
}
