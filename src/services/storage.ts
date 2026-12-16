import { newId } from '../domain/id'
import { z } from 'zod'
import {
  initialProgress,
  logSchema,
  progressSchema,
  type AnswerLog,
  type Progress,
} from '../domain/model'

export const legacyKey = 'vocarank.final.v1'
const syncSchema = z.object({
  base: z.uuid().nullable(),
  revision: z.uuid().nullable(),
  pending: z.array(logSchema),
})
export type Snapshot = {
  progress: Progress
  sync: z.infer<typeof syncSchema>
}
export type Backup = Pick<Snapshot, 'progress'> & { pending: AnswerLog[] }

export function emptySnapshot(): Snapshot {
  return { progress: initialProgress(), sync: { base: null, revision: null, pending: [] } }
}

export function encode(snapshot: Snapshot) {
  // Keep the original fields at the root so the previous single-file app can still read them.
  return JSON.stringify({ ...snapshot.progress, sync: snapshot.sync })
}

export function decode(text: string): Snapshot {
  const data = JSON.parse(text)
  const progress = progressSchema.parse(data)
  const sync = data.sync
    ? syncSchema.parse(data.sync)
    : { base: null, revision: newId(), pending: [] }
  return { progress, sync }
}

export function readBackup(text: string): Backup {
  const { progress, sync } = decode(text)
  // Never transfer the source account's sync cursor to the target account.
  return { progress, pending: sync.pending }
}

export function downloadBackup(snapshot: Snapshot) {
  const file = new Blob([encode(snapshot)], { type: 'application/json' })
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = 'vocarank-backup-' + new Date().toISOString().slice(0, 10) + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function storageKey(userId?: string) {
  return userId ? legacyKey + ':' + userId : legacyKey
}

export function readLocal(key: string) {
  try {
    const raw = localStorage.getItem(key)
    return { snapshot: raw ? decode(raw) : emptySnapshot(), warning: '' }
  } catch {
    return {
      snapshot: emptySnapshot(),
      warning:
        '저장된 기록을 열 수 없어 원본을 보존했습니다. 지금 푼 기록은 이 탭을 닫기 전에 백업하세요.',
    }
  }
}
