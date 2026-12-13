import { APP_VERSION } from '../version'
import { Chevron, ListRow, ListSection } from '../components/ui'

export function Settings({ onSync, onCategories, onBackup, onClear }: { onSync: () => void; onCategories: () => void; onBackup: () => void; onClear: () => void }) {
  return <>
    <div className="page-head"><div className="sheet-title"><h1>Settings</h1><span className="sheet-meta">v{APP_VERSION}</span></div></div>
    <ListSection title="Sync" empty="">
      <ListRow primary="Device sync" secondary="Keep data across devices" trailing={<Chevron />} onClick={onSync} />
    </ListSection>
    <ListSection title="Data" empty="">
      <ListRow primary="Categories" secondary="Create, rename, delete" trailing={<Chevron />} onClick={onCategories} />
      <ListRow primary="Backup & restore" secondary="Export or import a file" trailing={<Chevron />} onClick={onBackup} />
      <ListRow primary="Clear data" secondary="Remove all local data" trailing={<Chevron />} tone="danger" onClick={onClear} />
    </ListSection>
  </>
}
