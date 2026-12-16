import type { Config, Progress } from '../domain/model'
import { eligible, localDate } from '../domain/quiz'
import { inTier, modes, tiers } from '../domain/words'
import { Badge, fmt, Mascot } from '../components/Common'
import { Icon } from '../components/Icon'

interface Props {
  progress: Progress
  onConfig: (patch: Partial<Config>) => void
  onResume: () => void
  onStart: () => void
}

const indexes = [0, 1, 2, 3, 4] as const
const sizes = [10, 20, 30, 0] as const

export function Home({ progress, onConfig, onResume, onStart }: Props) {
  const { cfg, round, days } = progress
  const available = eligible(cfg).length
  const count = Math.min(cfg.size || available, available)
  const day = days[localDate()] || { total: 0, hit: 0 }
  return (
    <>
      <section className="lead">
        <div>
          <h1>티어별 단어 퀴즈</h1>
          <p>
            교과서 3·4과 <span>·</span> 2024–2026 고2 10월 학력평가
          </p>
        </div>
        <button
          role="switch"
          aria-checked={cfg.include}
          className="toggle"
          title="선택한 티어까지 누적 출제해요"
          onClick={() => onConfig({ include: !cfg.include })}
        >
          하위 티어 포함
          <i />
        </button>
      </section>

      {round && (
        <div className="resume">
          <span>
            <Icon name="pause" size={18} />
            {round.title} · {Math.min(round.index + 1, round.list.length)} / {round.list.length}
          </span>
          <button onClick={onResume}>
            {round.index === round.list.length ? '결과 보기' : '이어 풀기'}
          </button>
        </div>
      )}

      <section className="tiers" aria-label="티어 선택">
        {indexes.map((tier) => (
          <button
            key={tier}
            className={'tier t' + tier}
            aria-pressed={tier === cfg.tier}
            onClick={() => onConfig({ tier })}
          >
            <div className="emblem">
              <Badge tier={tier} />
            </div>
            <strong>{tiers[tier]}</strong>
            <span className="quantity">{fmt(inTier(tier, cfg.include).length)}개 단어</span>
            <span className="selected">
              <Icon name="check" size={17} />
            </span>
          </button>
        ))}
      </section>

      <div className="panel setup">
        <section className="settings">
          <div>
            <h2>
              <Icon name="mode" size={21} />
              문제 유형
            </h2>
            <div className="options modes" role="group" aria-label="문제 유형">
              {indexes.map((mode) => (
                <button
                  key={mode}
                  className="option"
                  aria-pressed={cfg.mode === mode}
                  onClick={() => onConfig({ mode })}
                >
                  {mode === 4 && <Icon name="shuffle" size={17} />}
                  {modes[mode]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h2>
              <Icon name="size" size={21} />
              문제 수
            </h2>
            <div className="options" role="group" aria-label="문제 수">
              {sizes.map((size) => (
                <button
                  key={size}
                  className="option"
                  aria-pressed={cfg.size === size}
                  disabled={size > available}
                  onClick={() => onConfig({ size })}
                >
                  {size ? size + '문제' : '전체 (' + fmt(available) + ')'}
                </button>
              ))}
            </div>
          </div>
        </section>
        <section className="launch">
          <Mascot />
          <button className="primary start" onClick={onStart} disabled={!count}>
            <Icon name="play" size={19} />
            퀴즈 시작
          </button>
          <p>
            {tiers[cfg.tier]} <span>·</span> {modes[cfg.mode]} <span>·</span> {fmt(count)}문제
          </p>
        </section>
      </div>

      <div className="day">
        <Icon name="chart" size={17} />
        <b>오늘의 기록</b>
        <span>
          푼 문제 <strong>{fmt(day.total)}</strong>
        </span>
        <i />
        <span>
          정답률 <strong>{day.total ? Math.round((day.hit / day.total) * 100) + '%' : '–'}</strong>
        </span>
      </div>
    </>
  )
}
