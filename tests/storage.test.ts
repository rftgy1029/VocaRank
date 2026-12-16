import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { initialProgress } from '../src/domain/model'
import { answer, startRound } from '../src/domain/quiz'
import {
  decode,
  emptySnapshot,
  encode,
  legacyKey,
  readBackup,
  storageKey,
} from '../src/services/storage'
import { StudyStore, type Cloud } from '../src/services/studyStore'

const key = storageKey('owner')
const local = new Map<string, string>()
const progress = initialProgress()
const round = startRound(progress)
const first = answer({ ...progress, round }, 2)!

beforeEach(() => {
  vi.useFakeTimers()
  local.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => local.set(k, v),
  })
  vi.stubGlobal('window', new EventTarget())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('reads the previous plain state without changing IDs, dates or the active question', () => {
  const text = JSON.stringify(first.progress)
  local.set(legacyKey, text)
  const guest = new StudyStore(storageKey())
  expect(guest.getView().snapshot.progress).toEqual(first.progress)
  expect(readBackup(text)).toEqual({ progress: first.progress, pending: [] })
  expect(local.get(legacyKey)).toBe(text)
  expect(new StudyStore(key).getView().snapshot).toEqual(emptySnapshot())
})

it('rejects malformed files and keeps an unreadable original intact', () => {
  local.set(key, 'broken')
  const store = new StudyStore(key)
  store.save(first.progress)
  expect(store.getView().warning).toBeTruthy()
  expect(local.get(key)).toEqual('broken')
  expect(() => decode(JSON.stringify({ ...progress, round: { ...round, index: 200 } }))).toThrow()
  expect(() => decode(JSON.stringify({ ...progress, errors: { test: { id: 1000 } } }))).toThrow()
})

it('persists and replays unsent answers across a failed write and reload', async () => {
  const write = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(true)
  const cloud: Cloud = { write, read: async () => null }
  const store = new StudyStore(key, cloud)
  const stop = store.start()
  store.save(first.progress, first.log)
  await vi.advanceTimersByTimeAsync(350)
  expect(store.getView().status).toEqual('error')
  expect(decode(local.get(key)!).sync.pending).toEqual([first.log])
  stop()
  const restored = new StudyStore(key, cloud)
  const end = restored.start()
  await vi.advanceTimersByTimeAsync(1)
  expect(restored.getView().status).toBe('synced')
  expect(write.mock.calls[0]).toEqual(write.mock.calls[1])
  expect(decode(local.get(key)!).sync.pending).toEqual([])
  end()
})

it('keeps edits made during a cloud write and advances their base revision', async () => {
  let finish!: (result: boolean) => void
  const delayed = new Promise<boolean>((resolve) => {
    finish = resolve
  })
  const write = vi.fn<Cloud['write']>().mockReturnValueOnce(delayed).mockResolvedValue(true)
  const store = new StudyStore(key, { write, read: async () => null })
  const stop = store.start()
  store.save(progress)
  const saving = store.refresh()
  store.save(first.progress, first.log)
  finish(true)
  await saving
  expect(store.getView().snapshot.sync.pending).toEqual([first.log])
  await vi.advanceTimersByTimeAsync(350)
  expect(write).toHaveBeenCalledTimes(2)
  expect(write.mock.calls[1][0].sync.base).toBe(write.mock.calls[0][0].sync.revision)
  expect(store.getView().snapshot.progress).toEqual(first.progress)
  expect(store.getView().snapshot.sync.pending).toEqual([])
  stop()
})

it.each(['device', 'cloud'] as const)(
  'requires a choice on stale writes and honors %s',
  async (choice) => {
    const remote = { revision: crypto.randomUUID(), progress }
    const write = vi.fn<Cloud['write']>().mockResolvedValueOnce(false).mockResolvedValue(true)
    const store = new StudyStore(key, { write, read: async () => remote })
    const stop = store.start()
    store.save(first.progress, first.log)
    await vi.advanceTimersByTimeAsync(500)
    expect(store.getView().status).toEqual('conflict')
    expect(decode(local.get(key)!).sync.pending).toHaveLength(1)
    store.resolve(choice)
    await vi.advanceTimersByTimeAsync(20)
    expect(store.getView().status).toEqual('synced')
    if (choice === 'device') {
      expect(write.mock.calls[1][0].sync.base).toEqual(remote.revision)
      expect(store.getView().snapshot.progress).toEqual(first.progress)
    } else {
      expect(write).toHaveBeenCalledTimes(1)
      expect(store.getView().snapshot.progress).toEqual(remote.progress)
    }
    stop()
  },
)

it('backs up pending logs without taking over another account’s cloud revision', () => {
  const snapshot = emptySnapshot()
  snapshot.sync = { revision: crypto.randomUUID(), base: crypto.randomUUID(), pending: [first.log] }
  const store = new StudyStore(key)
  const backup = readBackup(encode(snapshot))
  store.restore(backup)
  store.restore(backup)
  expect(store.getView().snapshot.sync.pending).toEqual([first.log])
  expect(store.getView().snapshot.sync.base).toBeNull()
})
