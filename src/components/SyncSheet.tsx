import { useCallback, useEffect, useState } from 'react'
import { getSyncConfig } from '../data/repository'
import { formatDate } from '../domain/money'
import type { SyncConfig } from '../domain/types'
import { createSyncCode, disconnectSync, joinSync, syncNow } from '../sync/client'
import { Button, Input, Sheet } from './ui'

type Busy = 'create' | 'join' | 'sync' | 'disconnect' | 'copy' | null

export function SyncSheet({ open, onClose, notify }: { open: boolean; onClose: () => void; notify: (message: string) => void }) {
  const [config, setConfig] = useState<SyncConfig | null>(null)
  const [entered, setEntered] = useState('')
  const [busy, setBusy] = useState<Busy>(null)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => { setConfig(await getSyncConfig() ?? null) }, [])
  useEffect(() => {
    if (!open) return
    void load()
    setEntered(''); setBusy(null); setConfirm(false); setError('')
  }, [open, load])

  async function run(action: Exclude<Busy, null>, work: () => Promise<void>) {
    setBusy(action); setError('')
    try { await work(); await load() }
    catch (err) { setError(err instanceof Error ? err.message : 'Sync failed…') }
    finally { setBusy(null) }
  }

  const doCreate = () => run('create', async () => {
    await createSyncCode()
    await syncNow()
    notify('Sync code created…')
  })

  const doJoin = () => run('join', async () => {
    await joinSync(entered)
    await syncNow()
    notify('Joined this sync code…')
  })

  const doSync = () => run('sync', async () => {
    const result = await syncNow()
    notify(result ? `Synced ${result.deviceCount} device${result.deviceCount === 1 ? '' : 's'}…` : 'Sync is not set up…')
  })

  const doCopy = () => run('copy', async () => {
    if (!config) return
    await navigator.clipboard.writeText(config.code)
    notify('Sync code copied…')
  })

  const doDisconnect = () => {
    if (!confirm) { setConfirm(true); return }
    return run('disconnect', async () => {
      await disconnectSync()
      setConfirm(false)
      notify('Sync disconnected…')
    })
  }

  return <Sheet open={open} onClose={onClose} title="Device sync">
    <div className="form">
      {!config ? <>
        <p className="settings-lead">Use one code on every device. Data stays encrypted; anyone with the code can read it.</p>
        <div className="settings-block">
          <h3>Start here</h3>
          <div className="settings-actions"><Button loading={busy === 'create'} onClick={doCreate}>Create sync code</Button></div>
        </div>
        <div className="settings-block">
          <h3>Already have a code?</h3>
          <Input id="sync-code" label="Sync code" value={entered} onChange={e => setEntered(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" autoCapitalize="characters" autoCorrect="off" spellCheck={false} />
          <div className="settings-actions"><Button loading={busy === 'join'} onClick={doJoin} disabled={!entered.trim()}>Use this code</Button></div>
        </div>
      </> : <>
        <p className="settings-lead">Use this code on your other devices. Keep it private.</p>
        <div className="settings-block">
          <h3>Your code</h3>
          <p className="sync-code">{config.code}</p>
          <div className="settings-actions">
            <Button variant="text" loading={busy === 'copy'} onClick={doCopy}>Copy code</Button>
            <Button loading={busy === 'sync'} onClick={doSync}>Sync now</Button>
          </div>
        </div>
        <div className="settings-block">
          <h3>Status</h3>
          <p className="caption">Devices: {config.deviceCount ?? 1}</p>
          <p className="caption">Last sync: {config.lastSyncAt ? formatDate(config.lastSyncAt) : 'Never'}</p>
        </div>
        <div className="settings-block">
          <h3>Stop syncing</h3>
          <p className="settings-lead">Local data stays on this device.</p>
          <div className="settings-actions"><Button variant="text" onClick={doDisconnect}>{confirm ? 'Confirm disconnect' : 'Disconnect'}</Button></div>
        </div>
      </>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  </Sheet>
}
