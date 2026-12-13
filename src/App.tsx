import { useCallback, useEffect, useRef, useState } from 'react'
import { clearAllData, exportData, importData, type Backup } from './data/repository'
import { Button, Choice, Sheet, Toast } from './components/ui'
import { CategoryManager } from './components/CategoryManager'
import { Home } from './screens/Home'
import { Records } from './screens/Records'
import { Settings } from './screens/Settings'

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
type Panel = 'categories' | 'backup' | 'clear' | null

export default function App() {
  const [tab, setTab] = useState<Tab>(readTab)
  const [toast, setToast] = useState<string | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [confirmClear, setConfirmClear] = useState(false)
  const [error, setError] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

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

  function closeAll() { setPanel(null); setError(''); setConfirmClear(false) }
  function openPanel(next: Exclude<Panel, null>) { setError(''); setConfirmClear(false); setPanel(next) }
  function openCategories() { openPanel('categories') }
  function openBackup() { openPanel('backup') }
  function openClear() { openPanel('clear') }

  async function doExport() {
    const backup = await exportData()
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `solidtipid-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    URL.revokeObjectURL(url); notify('Backup exported…')
  }
  async function doImport(file: File) {
    setError('')
    try { await importData(JSON.parse(await file.text()) as Backup, mode); notify('Backup restored…'); closeAll() }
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
      {tab === 'home' && <Home notify={notify} />}
      {tab === 'records' && <Records notify={notify} />}
      {tab === 'settings' && <Settings onCategories={openCategories} onBackup={openBackup} onClear={openClear} />}
    </main>
    <nav className="nav" aria-label="Primary">
      {tabs.map(t => <a key={t.value} href={`#${t.value}`} aria-current={tab === t.value ? 'page' : undefined}>{t.label}</a>)}
    </nav>
    <Toast message={toast} />
    <CategoryManager open={panel === 'categories'} onClose={closeAll} notify={notify} />
    <Sheet open={panel === 'backup'} onClose={closeAll} title="Backup & restore">
      <div className="form">
        <p className="settings-lead">Data stays on this device.</p>
        <div className="settings-block">
          <h3>Export</h3>
          <div className="settings-actions"><Button variant="text" onClick={doExport}>Export backup</Button></div>
        </div>
        <div className="settings-block">
          <h3>Import</h3>
          <Choice label="Import mode" value={mode} options={[{ value: 'merge', label: 'Merge' }, { value: 'replace', label: 'Replace' }]} onChange={setMode} />
          <div className="field"><label htmlFor="backup-file">Backup file (.json)</label><input id="backup-file" className="control" type="file" accept="application/json,.json" onChange={e => { const f = e.target.files?.[0]; if (f) void doImport(f) }} /></div>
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
