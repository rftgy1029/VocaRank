import { useState } from 'react'
import { Details, fmt, Mascot } from '../components/Common'
import { Icon } from '../components/Icon'
import { recordId, type Mistake, type Progress, type ReviewItem } from '../domain/model'
import { modes, tiers, words, type Word } from '../domain/words'

interface Props {
  mistakes?: Progress['errors']
  onHome: () => void
  onReview: (items: ReviewItem[]) => void
}
interface Entry {
  word: Word
  mistake?: Mistake
}

const dictionary = words.map((word) => ({ word }))

export function Library({ mistakes, onHome, onReview }: Props) {
  const [showMeaning, setShowMeaning] = useState(true)
  const [filter, setFilter] = useState(-1)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(40)

  const entries: Entry[] = mistakes
    ? Object.values(mistakes)
        .reverse()
        .map((mistake) => ({ word: words[mistake.id], mistake }))
    : dictionary
  const empty = entries.length === 0
  const search = query.trim().toLowerCase()
  const list = entries.filter(
    ({ word: w }) =>
      (filter === -1 || w.tier === filter) &&
      (!search || [w.word, w.meaning, w.syn, w.ant].some((s) => s.toLowerCase().includes(search))),
  )
  function reset() {
    setFilter(-1)
    setQuery('')
    setLimit(40)
  }

  return (
    <>
      <div className="lead">
        <div>
          <h1>{mistakes ? '오답 노트' : '단어장'}</h1>
          <p>
            {mistakes
              ? '다시 맞힌 문제는 오답 노트에서 빠져요.'
              : '단어를 누르면 유의어와 반의어, 출처를 볼 수 있어요.'}
          </p>
        </div>
        {!mistakes && (
          <button className="sub" onClick={() => setShowMeaning(!showMeaning)}>
            <Icon name={showMeaning ? 'hide' : 'eye'} />
            {showMeaning ? '뜻 가리기' : '뜻 보기'}
          </button>
        )}
      </div>
      {!empty && (
        <div className="filters">
          <div className="filterbar" role="group" aria-label="티어별 필터">
            {['전체', ...tiers].map((tier, i) => (
              <button
                className="option"
                key={tier}
                aria-pressed={filter === i - 1}
                onClick={() => {
                  setFilter(i - 1)
                  setLimit(40)
                }}
              >
                {tier}
              </button>
            ))}
          </div>
          <div className="search">
            <Icon name="search" />
            <input
              type="search"
              placeholder="영어 단어 또는 뜻 검색"
              aria-label="영어 단어 또는 뜻 검색"
              autoComplete="off"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setLimit(40)
              }}
            />
          </div>
        </div>
      )}
      {list.length === 0 ? (
        <div className="panel empty">
          <Mascot />
          <h2>{empty ? '아직 틀린 문제가 없어!' : '일치하는 단어가 없어'}</h2>
          <button className="primary" onClick={empty ? onHome : reset}>
            {empty ? '퀴즈 고르기' : '필터 초기화'}
          </button>
        </div>
      ) : (
        <section>
          <div className="listhead">
            <b>
              총 {fmt(list.length)}
              {mistakes ? '문제' : '개 단어'}
            </b>
            {mistakes ? (
              <button
                className="primary"
                onClick={() => onReview(list.flatMap((entry) => entry.mistake ?? []))}
              >
                <Icon name="repeat" size={18} />
                오답 다시 풀기
              </button>
            ) : (
              <span>최초 등장 티어 기준</span>
            )}
          </div>
          <div className="panel wordlist">
            {list.slice(0, limit).map(({ word: w, mistake: m }) => (
              <details key={m ? recordId(m) : w.id}>
                <summary>
                  <span className={'tiny t' + w.tier}>{tiers[w.tier]}</span>
                  <strong lang="en">{w.word}</strong>
                  <span>
                    {m
                      ? modes[m.mode] + ' · ' + m.miss + '회 틀림'
                      : showMeaning
                        ? w.meaning
                        : '뜻 확인'}
                  </span>
                  <i />
                </summary>
                <div className="inside">
                  {m && <p className="mistake">내가 고른 답 &nbsp; {m.last}</p>}
                  <Details word={w} />
                  {m && (
                    <button className="sub" onClick={() => onReview([m])}>
                      이 문제 다시 풀기
                    </button>
                  )}
                </div>
              </details>
            ))}
          </div>
          {list.length > limit && (
            <button className="sub more" onClick={() => setLimit(limit + 40)}>
              더 보기 ({limit} / {fmt(list.length)})
            </button>
          )}
        </section>
      )}
    </>
  )
}
