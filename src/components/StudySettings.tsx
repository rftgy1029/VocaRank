import { useRef, useState, type FormEvent } from 'react'
import { downloadBackup, legacyKey, readBackup, type Backup } from '../services/storage'
import { googleEnabled, supabase } from '../services/supabase'
import type { StudyStore } from '../services/studyStore'
import { ChangePassword } from './ChangePassword'
import { Dialog } from './Common'
import { Icon } from './Icon'

const statusLabels = {
  local: '이 기기에 저장',
  checking: '서버 기록 확인 중',
  pending: '동기화 대기 중',
  synced: '동기화 완료',
  error: '동기화 재시도 대기 중',
  conflict: '기록 선택 필요',
}

interface Props {
  store: StudyStore
  email?: string
  onRestore: () => void
}

function Login() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function signIn(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    setError('')
    try {
      const form = event && new FormData(event.currentTarget)
      const { error } = form
        ? await supabase.auth.signInWithPassword({
            email: String(form.get('email')).trim(),
            password: String(form.get('password')),
          })
        : await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: window.location.origin + window.location.pathname },
          })
      if (error) throw error
    } catch {
      setError('로그인하지 못했어요. 계정과 연결 상태를 확인하세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="login" onSubmit={signIn}>
      <h3>계정으로 동기화</h3>
      <p>로그인 전 기록은 이 기기에 남아요. 로그인 후 기록 관리에서 가져올 수 있어요.</p>
      <label>
        이메일
        <input type="email" name="email" autoComplete="username" required />
      </label>
      <label>
        비밀번호
        <input type="password" name="password" autoComplete="current-password" required />
      </label>
      <button className="primary" disabled={busy}>
        로그인
      </button>
      {googleEnabled && (
        <button type="button" onClick={() => signIn()} disabled={busy}>
          Google로 로그인
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  )
}

export function StudySettings({ store, email, onRestore }: Props) {
  const { snapshot, status, warning } = store.getView()
  const [open, setOpen] = useState(false)
  const [backup, setBackup] = useState<Backup | null>(null)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const signedIn = status !== 'local'

  async function load(file?: File) {
    setError('')
    try {
      const text = file ? await file.text() : localStorage.getItem(legacyKey)
      if (!text) {
        setError('가져올 기록이 없어요.')
        return
      }
      setBackup(readBackup(text))
    } catch {
      setError('기록을 읽을 수 없어요. VocaRank 백업 파일을 확인하세요.')
    }
  }

  function close() {
    setOpen(false)
    setBackup(null)
    setError('')
  }

  async function signOut() {
    try {
      const result = await supabase?.auth.signOut({ scope: 'local' })
      if (result?.error) throw result.error
    } catch {
      setError('로그아웃하지 못했어요. 연결 상태를 확인해 주세요.')
    }
  }

  return (
    <div className="study-settings">
      <button className="manage" onClick={() => setOpen(true)}>
        <Icon name={signedIn ? 'cloud' : 'save'} size={16} />
        {warning ? '기기 저장 오류' : statusLabels[status]} ·{' '}
        {supabase && !signedIn ? '로그인 및 기록 관리' : '기록 관리'}
      </button>
      {open && (
        <Dialog title={backup ? '학습 기록을 가져올까요?' : '학습 기록 관리'} onDismiss={close}>
          {backup ? (
            <>
              <p>
                현재 {signedIn ? '계정의' : '이 기기의'} 진행 상황, 설정과 오답 노트를 가져온
                기록으로 교체합니다. 기존 답변 이력은 유지돼요.
              </p>
              <p>
                푼 문제 {Object.values(backup.progress.records).reduce((total, n) => total + n, 0)}
                개 · 오답 {Object.keys(backup.progress.errors).length}개
              </p>
              <div className="actions">
                <button onClick={() => setBackup(null)}>취소</button>
                <button
                  className="primary"
                  onClick={() => {
                    store.restore(backup)
                    close()
                    onRestore()
                  }}
                >
                  기록 교체
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                {signedIn
                  ? email
                  : '현재 브라우저에 학습 기록을 저장해요. 다른 기기로 옮기려면 JSON 파일로 백업하세요.'}
              </p>
              {signedIn && (
                <p>
                  {statusLabels[status]} · 전송 대기 답변 {snapshot.sync.pending.length}개
                </p>
              )}
              <div className="backup-controls">
                <button onClick={() => downloadBackup(snapshot)}>JSON 백업</button>
                <button onClick={() => input.current?.click()}>파일 가져오기</button>
                <input
                  hidden
                  type="file"
                  ref={input}
                  accept="application/json,.json"
                  aria-label="백업 파일"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) void load(file)
                    e.target.value = ''
                  }}
                />
                {signedIn && <button onClick={() => load()}>로그인 전 기록 가져오기</button>}
              </div>
              {supabase && !signedIn && <Login />}
              {signedIn && (
                <>
                  <p>이 기기의 계정별 기록은 로그아웃 후에도 남아요. 내 기기에서만 사용하세요.</p>
                  {status !== 'conflict' && (
                    <button className="sync-now" onClick={() => store.refresh()}>
                      지금 동기화
                    </button>
                  )}
                  {email && <ChangePassword email={email} />}
                </>
              )}
              {error && <p role="alert">{error}</p>}
              <div className="actions">
                {signedIn && <button onClick={signOut}>로그아웃</button>}
                <button className="primary" onClick={close}>
                  닫기
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </div>
  )
}

export function StorageNotice({ store }: { store: StudyStore }) {
  const { snapshot, warning, status } = store.getView()
  return (
    <>
      {warning && (
        <p className="warn" role="alert">
          {warning}
        </p>
      )}
      {status === 'error' && (
        <div className="warn" role="alert">
          서버에 연결하지 못했어요. 자동으로 다시 시도할게요.{' '}
          <button onClick={() => store.refresh()}>다시 시도</button>
        </div>
      )}
      {status === 'conflict' && (
        <section className="warn conflict" aria-label="기록 충돌">
          <h2>두 기기의 학습 기록이 달라요</h2>
          <p>
            계속 사용할 진행 상황을 골라 주세요. 서버 기록을 선택하면 이 기기에서 전송하지 않은
            답변도 사라져요.
          </p>
          <div>
            <button className="sub" onClick={() => downloadBackup(snapshot)}>
              이 기기 백업
            </button>
            <button className="sub" onClick={() => store.resolve('device')}>
              이 기기 기록 사용
            </button>
            <button className="sub" onClick={() => store.resolve('cloud')}>
              서버 기록 사용
            </button>
          </div>
        </section>
      )}
    </>
  )
}
