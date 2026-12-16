import { newId } from '../domain/id'
import type { AnswerLog, Progress } from '../domain/model'
import { encode, readLocal, type Backup, type Snapshot } from './storage'

export interface Cloud {
  read(): Promise<{ revision: string; progress: Progress } | null>
  write(snapshot: Snapshot): Promise<boolean>
}
type Status = 'local' | 'checking' | 'pending' | 'synced' | 'error' | 'conflict'
type View = { snapshot: Snapshot; warning: string; status: Status }
type Listener = () => void

// The browser copy is written immediately. Only one cloud request may be in flight.
// A newer edit made during a save keeps its own revision and unsent answers.
export class StudyStore {
  private view: View
  private readonly protectOriginal: boolean
  private readonly listeners = new Set<Listener>()
  private conflict: Awaited<ReturnType<Cloud['read']>> = null
  private busy = false
  private active = false
  private timer?: ReturnType<typeof setTimeout>

  constructor(
    private readonly key: string,
    private readonly cloud?: Cloud,
  ) {
    const local = readLocal(key)
    this.protectOriginal = Boolean(local.warning)
    this.view = { ...local, status: cloud ? 'checking' : 'local' }
  }

  getView = () => this.view

  subscribe = (listener: Listener) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  start = () => {
    this.active = true
    if (this.cloud) {
      this.schedule(0)
      window.addEventListener('online', this.refresh)
      window.addEventListener('focus', this.refresh)
    }
    return () => {
      this.active = false
      clearTimeout(this.timer)
      window.removeEventListener('online', this.refresh)
      window.removeEventListener('focus', this.refresh)
    }
  }

  private setView(status: Status, snapshot?: Snapshot) {
    let { warning } = this.view
    if (snapshot && !this.protectOriginal) {
      try {
        localStorage.setItem(this.key, encode(snapshot))
        warning = ''
      } catch {
        warning = '이 기기에 저장할 수 없어요. 탭을 닫기 전에 학습 기록을 백업하세요.'
      }
    }
    this.view = { snapshot: snapshot ?? this.view.snapshot, status, warning }
    this.listeners.forEach((listener) => listener())
  }

  save(progress: Progress, log?: AnswerLog) {
    const { sync } = this.view.snapshot
    this.edit(progress, log ? [...sync.pending, log] : sync.pending)
  }

  restore({ progress, pending }: Backup) {
    const logs = new Map(this.view.snapshot.sync.pending.map((item) => [item.id, item]))
    pending.forEach((item) => logs.set(item.id, item))
    this.edit(progress, [...logs.values()])
  }

  private edit(progress: Progress, pending: AnswerLog[]) {
    const { snapshot, status } = this.view
    const next = { progress, sync: { ...snapshot.sync, revision: newId(), pending } }
    this.setView(!this.cloud ? 'local' : status === 'conflict' ? 'conflict' : 'pending', next)
    this.schedule(300)
  }

  private schedule(delay: number) {
    if (!this.active || !this.cloud || this.view.status === 'conflict') return
    clearTimeout(this.timer)
    this.timer = setTimeout(this.refresh, delay)
  }

  private useRemote(remote: NonNullable<StudyStore['conflict']>) {
    this.setView('synced', {
      progress: remote.progress,
      sync: { revision: remote.revision, base: remote.revision, pending: [] },
    })
  }

  resolve(choice: 'device' | 'cloud') {
    if (this.view.status !== 'conflict') return
    const remote = this.conflict
    this.conflict = null
    if (choice === 'cloud' && remote) {
      this.useRemote(remote)
      return
    }
    const { progress, sync } = this.view.snapshot
    this.setView('pending', {
      progress,
      sync: { ...sync, base: remote?.revision ?? null, revision: newId() },
    })
    this.schedule(0)
  }

  refresh = async () => {
    if (!this.cloud || this.busy || !this.active || this.view.status === 'conflict') return
    this.busy = true
    const sent = this.view.snapshot
    const { revision, base } = sent.sync
    try {
      if (revision === base) {
        const remote = await this.cloud.read()
        if (!this.active || sent !== this.view.snapshot) return
        if (remote && remote.revision !== revision) this.useRemote(remote)
        else if (!remote && revision) this.edit(sent.progress, sent.sync.pending)
        else this.setView('synced')
      } else if (await this.cloud.write(sent)) {
        if (!this.active) return
        const current = this.view.snapshot
        const pending = current.sync.pending.slice(sent.sync.pending.length)
        this.setView(current === sent ? 'synced' : 'pending', {
          ...current,
          sync: { ...current.sync, base: revision, pending },
        })
      } else {
        const remote = await this.cloud.read()
        if (!this.active) return
        if (!remote) {
          this.resolveMissing()
        } else {
          this.conflict = remote
          this.setView('conflict')
        }
      }
    } catch {
      if (this.active) this.setView('error')
    } finally {
      this.busy = false
      if (this.view.status === 'pending') this.schedule(300)
      if (this.view.status === 'error') this.schedule(30000)
    }
  }

  private resolveMissing() {
    const { progress, sync } = this.view.snapshot
    this.setView('pending', { progress, sync: { ...sync, base: null } })
  }
}
