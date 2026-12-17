import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { User } from '@supabase/supabase-js'
import { Dialog } from './components/Common'
import { Login } from './components/Login'
import { Header, type Section } from './components/Header'
import { StorageNotice, StudySettings } from './components/StudySettings'
import type { ReviewItem } from './domain/model'
import { advance, answer, changeConfig, startRound } from './domain/quiz'
import { Home } from './pages/Home'
import { Library } from './pages/Library'
import { Quiz } from './pages/Quiz'
import { Result } from './pages/Result'
import { chime } from './services/sound'
import { storageKey } from './services/storage'
import { StudyStore } from './services/studyStore'
import { accountCloud, supabase } from './services/supabase'

export function App() {
  const [session, setSession] = useState<{ user: User | null; initial: boolean } | null>(null)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setSession({ user: session?.user ?? null, initial: event === 'INITIAL_SESSION' })
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supabase) return <StudyApp user={null} />
  if (!session) return <main className="auth-screen" aria-busy="true" />
  if (!session.user) return <Login autoPrompt={session.initial} />
  return <StudyApp key={session.user.id} user={session.user} />
}

function StudyApp({ user }: { user: User | null }) {
  const [store] = useState(
    () => new StudyStore(storageKey(user?.id), user ? accountCloud(user.id) : undefined),
  )
  const { snapshot, warning } = useSyncExternalStore(store.subscribe, store.getView)
  useEffect(store.start, [store])

  const { progress } = snapshot
  const { round } = progress
  const finished = round && round.index === round.list.length
  const [page, setPage] = useState<Section | 'play'>(finished ? 'play' : 'home')
  const [replacement, setReplacement] = useState<{ items?: ReviewItem[] } | null>(null)
  const [toast, setToast] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  function notify(message: string) {
    setToast(message)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(''), 2600)
  }

  function navigate(dest: Section | 'play') {
    if (page === 'play' && dest !== 'play') {
      if (finished) store.save({ ...progress, round: null })
      else if (!warning) notify('진행 상황을 저장했어. 퀴즈 화면에서 이어 풀 수 있어.')
    }
    setPage(dest)
    window.scrollTo(0, 0)
  }

  function start(items?: ReviewItem[]) {
    store.save({ ...progress, round: startRound(progress, items) })
    setReplacement(null)
    navigate('play')
  }

  function requestStart(items?: ReviewItem[]) {
    if (round && !finished) setReplacement({ items })
    else start(items)
  }

  function pick(index: number) {
    const result = answer(store.getView().snapshot.progress, index)
    if (!result) return
    store.save(result.progress, result.log)
    if (result.progress.audio) chime(result.log.correct)
  }

  function next() {
    const updated = advance(progress)
    if (updated === progress) return
    store.save(updated)
    window.scrollTo(0, 0)
  }

  function toggleSound() {
    const audio = !progress.audio
    store.save({ ...progress, audio })
    if (audio) chime(true)
    notify(audio ? '효과음 켜짐' : '효과음 꺼짐')
  }

  const goHome = () => navigate('home')
  return (
    <>
      <Header
        current={page === 'play' ? 'home' : page}
        progress={progress}
        onNavigate={navigate}
        onSound={toggleSound}
      />
      <main>
        <StorageNotice store={store} />
        {page === 'book' || page === 'note' ? (
          <Library
            key={page}
            mistakes={page === 'note' ? progress.errors : undefined}
            onHome={goHome}
            onReview={requestStart}
          />
        ) : page === 'play' && round ? (
          finished ? (
            <Result round={round} onHome={goHome} onAgain={start} />
          ) : (
            <Quiz round={round} onPause={goHome} onAnswer={pick} onNext={next} />
          )
        ) : (
          <>
            <Home
              progress={progress}
              onConfig={(patch) =>
                store.save({ ...progress, cfg: changeConfig(progress.cfg, patch) })
              }
              onResume={() => navigate('play')}
              onStart={() => requestStart()}
            />
            <StudySettings
              store={store}
              email={user?.email}
              onRestore={() => notify('학습 기록을 가져왔어요.')}
            />
          </>
        )}
      </main>
      {replacement && (
        <Dialog title="새 퀴즈를 시작할까?" onDismiss={() => setReplacement(null)}>
          <p>지금까지의 점수와 오답은 남고, 풀던 퀴즈는 종료돼.</p>
          <div className="actions">
            <button autoFocus onClick={() => setReplacement(null)}>
              취소
            </button>
            <button className="primary" onClick={() => start(replacement.items)}>
              새로 시작
            </button>
          </div>
        </Dialog>
      )}
      <div role="status" id="toast" className={toast ? 'on' : ''}>
        {toast}
      </div>
    </>
  )
}
