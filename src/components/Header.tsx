import type { Progress } from '../domain/model'
import { streak } from '../domain/quiz'
import { Icon } from './Icon'

const menu = [
  ['home', '퀴즈 풀기'],
  ['book', '단어장'],
  ['note', '오답 노트'],
] as const
export type Section = (typeof menu)[number][0]

interface Props {
  current: Section
  progress: Progress
  onNavigate: (section: Section) => void
  onSound: () => void
}

export function Header({ current, progress, onNavigate, onSound }: Props) {
  const count = Object.keys(progress.errors).length
  const soundLabel = progress.audio ? '효과음 끄기' : '효과음 켜기'
  return (
    <header>
      <div className="bar">
        <button id="brand" aria-label="VocaRank 처음으로" onClick={() => onNavigate('home')}>
          <img src={import.meta.env.BASE_URL + 'logo.svg'} width="41" height="41" alt="" />
          <span>
            Voca<b>Rank</b>
          </span>
        </button>
        <nav aria-label="학습 메뉴">
          {menu.map(([id, name]) => (
            <button
              key={id}
              aria-current={current === id ? 'page' : undefined}
              onClick={() => onNavigate(id)}
            >
              <Icon name={id} />
              {name}
              {id === 'note' && count > 0 && <span className="counter">{count}</span>}
            </button>
          ))}
        </nav>
        <div className="controls">
          <div id="streak" title="매일 한 문제 이상 풀면 연속 학습일이 늘어나요.">
            <Icon name="flame" size={23} />
            <span>{streak(progress.days)}일 연속</span>
          </div>
          <button id="audio" title={soundLabel} aria-label={soundLabel} onClick={onSound}>
            <Icon name={progress.audio ? 'sound' : 'mute'} />
          </button>
        </div>
      </div>
    </header>
  )
}
