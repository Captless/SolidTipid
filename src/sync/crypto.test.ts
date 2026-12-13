import { webcrypto } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { decryptSnapshot, deriveSyncSecrets, encryptSnapshot, generateSyncCode, isValidSyncCode, normalizeSyncCode } from './crypto'

const original = globalThis.crypto

beforeAll(() => { Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true }) })
afterAll(() => { Object.defineProperty(globalThis, 'crypto', { value: original, configurable: true }) })

describe('sync crypto', () => {
  it('generates a valid code', () => {
    const code = generateSyncCode()
    expect(code).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){5}$/)
    expect(isValidSyncCode(code)).toBe(true)
    expect(normalizeSyncCode(code.toLowerCase().replace(/-/g, ' '))).toBe(code)
  })

  it('round-trips an encrypted snapshot', async () => {
    const { key } = await deriveSyncSecrets(generateSyncCode())
    const value = { expenses: [{ id: 'e1', amount: 12345 }] }
    const blob = await encryptSnapshot(key, value)
    expect(await decryptSnapshot(key, blob)).toEqual(value)
  })

  it('derives different rooms for different codes', async () => {
    const a = await deriveSyncSecrets(generateSyncCode())
    const b = await deriveSyncSecrets(generateSyncCode())
    expect(a.roomId).not.toBe(b.roomId)
  })
})
