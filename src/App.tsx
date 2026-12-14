import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { clearAllData, exportData, importData, type Backup } from './data/repository'
import { useData } from './data/useData'
import { Button, Choice, Refresh, Sheet, Toast } from './components/ui'
import { CategoryManager } from './components/CategoryManager'
import { SyncSheet } from './components/SyncSheet'
import { Home } from './screens/Home'
import { Records } from './screens/Records'
import { Settings } from './screens/Settings'
import { syncNow } from './sync/client'
import { formatMonth } from './domain/money'

type Tab = 'home' | 'records' | 'settings'
const tabs: { value: Tab; label: string }[] = [
  { value: 'home', label: 'Home' },
  { value: 'records', label: 'Records' },
  { value: 'settings', label: 'Settings' },
]
const readTab = (): Tab => {
  const value = location.hash.slice(1)
  return value === 'records' || value === 'settings' ? value : 'home'
}
type Panel = 'sync' | 'categories' | 'backup' | 'clear' | null

export default function App() {
  const [tab, setTab] = useState<Tab>(readTab)
  const [toast, setToast] = useState<string | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [confirmClear, setConfirmClear] = useState(false)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [confirmReplace, setConfirmReplace] = useState(false)
  const [error, setError] = useState('')
  const [syncing, setSyncing] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const data = useData()
  const dataSignature = useMemo(() => {
    if (!data) return ''
    const key = <T extends object,>(items: T[], id: (item: T) => string) =>
      items.map(item => `${id(item)}:${'updatedAt' in item && typeof item.updatedAt === 'number' ? item.updatedAt : 0}`).sort().join(',')
    return [key(data.categories, item => item.id), key(data.records, item => item.id), key(data.purchaseDetails, item => item.transactionId)].join('|')
  }, [data])
  const lastSignature = useRef('')

  async function resync() {
    if (syncing) return
    setSyncing(true)
    try { await syncNow() } catch {} finally { setSyncing(false) }
  }

  useEffect(() => {
    void syncNow().catch(() => {})
    const onVisible = () => { if (document.visibilityState === 'visible') void syncNow().catch(() => {}) }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  useEffect(() => {
    if (!dataSignature || syncing || dataSignature === lastSignature.current) return
    lastSignature.current = dataSignature
    setSyncing(true)
    void syncNow().then(() => setSyncing(false)).catch(() => setSyncing(false))
  }, [dataSignature])

  useEffect(() => {
    const onHash = () => {
      setTab(readTab())
      setPanel(null)
      setError('')
      setConfirmClear(false)
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])
  const notify = useCallback((m: string) => { setToast(m); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), 3500) }, [])
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  function closeAll() { setPanel(null); setError(''); setConfirmClear(false); setPendingFile(null); setConfirmReplace(false) }
  function openPanel(next: Exclude<Panel, null>) { setError(''); setConfirmClear(false); setPendingFile(null); setConfirmReplace(false); setPanel(next) }
  function openSync() { openPanel('sync') }
  function openCategories() { openPanel('categories') }
  function openBackup() { openPanel('backup') }
  function openClear() { openPanel('clear') }

  async function doExport() {
    const backup = await exportData()
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `solidtipid-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    URL.revokeObjectURL(url); notify('Backup exported…')
  }
  async function doRestore() {
    if (!pendingFile) return
    if (mode === 'replace' && !confirmReplace) { setConfirmReplace(true); return }
    setError('')
    try { await importData(JSON.parse(await pendingFile.text()) as Backup, mode); notify('Backup restored…'); closeAll() }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not restore backup.') }
  }
  async function doClear() {
    if (!confirmClear) { setConfirmClear(true); return }
    setError('')
    try { await clearAllData(); notify('Data cleared…'); closeAll() }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not clear data.') }
  }

  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <main id="main" className="app" tabIndex={-1}>
      <header className="app-bar">
        <p className="caption">{formatMonth(Date.now())}</p>
        <div className="sync-control">
          <Button variant="text" onClick={resync} disabled={syncing} aria-label={syncing ? 'Syncing…' : 'Resync'} aria-busy={syncing}><Refresh spinning={syncing} /></Button>
          <span className="sync-status" aria-live="polite">{syncing ? 'syncing…' : data?.sync ? (data.sync.lastSyncAt ? 'synced' : 'not synced') : 'sync off'}</span>
        </div>
      </header>
      {tab === 'home' && <Home notify={notify} />}
      {tab === 'records' && <Records notify={notify} />}
      {tab === 'settings' && <Settings onSync={openSync} onCategories={openCategories} onBackup={openBackup} onClear={openClear} />}
    </main>
    <nav className="nav" aria-label="Primary">
      {tabs.map(t => <a key={t.value} href={`#${t.value}`} aria-current={tab === t.value ? 'page' : undefined}>{t.label}</a>)}
    </nav>
    <Toast message={toast} />
    <SyncSheet open={panel === 'sync'} onClose={closeAll} notify={notify} syncing={syncing} />
    <CategoryManager open={panel === 'categories'} onClose={closeAll} notify={notify} />
    <Sheet open={panel === 'backup'} onClose={closeAll} title="Backup & restore">
      <div className="form">
        <p className="settings-lead">Export a copy, or restore from a file.</p>
        <div className="settings-block">
          <div className="settings-actions"><Button variant="text" onClick={doExport}>Export backup</Button></div>
          <Choice label="Restore mode" value={mode} options={[{ value: 'merge', label: 'Merge' }, { value: 'replace', label: 'Replace' }]} onChange={v => { setMode(v); setConfirmReplace(false) }} />
          <p className="caption">{mode === 'merge' ? 'Merge adds records.' : 'Replace clears first.'}</p>
          <div className="field"><label htmlFor="backup-file">Backup file (.json)</label><input id="backup-file" className="control" type="file" accept="application/json,.json" onChange={e => { setPendingFile(e.target.files?.[0] ?? null); setConfirmReplace(false); setError('') }} /></div>
          <div className="settings-actions"><Button onClick={doRestore} disabled={!pendingFile}>{confirmReplace ? 'Confirm replace' : 'Restore backup'}</Button></div>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </div>
    </Sheet>
    <Sheet open={panel === 'clear'} onClose={closeAll} title="Clear data">
      <div className="form">
        <p className="settings-lead">This permanently deletes all categories, expenses, and purchase records. Cannot be undone.</p>
        <div className="settings-block">
          <div className="settings-actions"><Button variant="text" onClick={doClear}>{confirmClear ? 'Confirm clear data' : 'Clear data'}</Button></div>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </div>
    </Sheet>
  </>
}
