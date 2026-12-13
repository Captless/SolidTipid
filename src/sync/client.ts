import type { SyncBlob, SyncConfig, SyncSnapshot } from '../domain/types'
import { applySyncSnapshot, deleteSyncConfig, getSyncConfig, getSyncSnapshot, setSyncConfig } from '../data/repository'
import { decryptSnapshot, deriveSyncSecrets, encryptSnapshot, generateSyncCode, isValidSyncCode, normalizeSyncCode } from './crypto'
import { mergeSnapshots } from './merge'

const API = import.meta.env.VITE_SYNC_API ?? '/api/sync'

export interface SyncResult {
  deviceCount: number
  savedAt: number
}

let inFlight: Promise<SyncResult | null> | null = null

const newDeviceId = () => crypto.randomUUID().replace(/-/g, '')

export async function createSyncCode(): Promise<string> {
  const code = generateSyncCode()
  await setSyncConfig({ code, deviceId: newDeviceId(), createdAt: Date.now() })
  return code
}

export async function joinSync(input: string): Promise<string> {
  if (!isValidSyncCode(input)) throw new Error('Enter a valid 24-character sync code…')
  const current = await getSyncConfig()
  const config: SyncConfig = {
    code: normalizeSyncCode(input),
    deviceId: current?.deviceId ?? newDeviceId(),
    createdAt: current?.createdAt ?? Date.now(),
    lastSyncAt: current?.lastSyncAt,
    deviceCount: current?.deviceCount,
  }
  await setSyncConfig(config)
  return config.code
}

export async function syncNow(): Promise<SyncResult | null> {
  if (inFlight) return inFlight
  inFlight = runSync().finally(() => { inFlight = null })
  return inFlight
}

async function runSync(): Promise<SyncResult | null> {
  const config = await getSyncConfig()
  if (!config) return null
  const { roomId, key } = await deriveSyncSecrets(config.code)

  const response = await fetch(`${API}?room=${encodeURIComponent(roomId)}`, { cache: 'no-store' })
  if (!response.ok) throw new Error('Sync service unavailable…')
  const payload = await response.json() as { blobs?: SyncBlob[] }

  const remotes: SyncSnapshot[] = []
  for (const blob of payload.blobs ?? []) {
    if (blob.deviceId === config.deviceId) continue
    try { remotes.push(await decryptSnapshot<SyncSnapshot>(key, blob.blob)) }
    catch { /* Ignore blobs from a different code or an old format. */ }
  }

  const local = await getSyncSnapshot(config.deviceId)
  await applySyncSnapshot(mergeSnapshots(local, remotes))

  const fresh = await getSyncSnapshot(config.deviceId)
  const blob = await encryptSnapshot(key, fresh)
  const upload = await fetch(`${API}/${encodeURIComponent(config.deviceId)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ room: roomId, blob }),
  })
  if (!upload.ok) throw new Error('Could not upload sync data…')

  const savedAt = Date.now()
  const result = { deviceCount: remotes.length + 1, savedAt }
  await setSyncConfig({ ...config, lastSyncAt: savedAt, deviceCount: result.deviceCount })
  return result
}

export async function disconnectSync(): Promise<void> {
  const config = await getSyncConfig()
  if (config) {
    try {
      const { roomId } = await deriveSyncSecrets(config.code)
      await fetch(`${API}/${encodeURIComponent(config.deviceId)}?room=${encodeURIComponent(roomId)}`, { method: 'DELETE' })
    } catch { /* Local disconnect still succeeds. */ }
  }
  await deleteSyncConfig()
}
