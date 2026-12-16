import { useEffect, useRef } from 'react'
import { Badge, Details } from '../components/Common'
import { Icon } from '../components/Icon'
import type { Round } from '../domain/model'
import { isCorrect, label } from '../domain/quiz'
import { examples, modes, prompts, tiers, words } from '../domain/words'

interface Props {
  round: Round
  onPause: () => void
  onAnswer: (index: number) => void
  onNext: () => void
}

export function Quiz({ round, onPause, onAnswer, onNext }: Props) {
  const { index, list } = round
  const q = list[index]
  const w = words[q.id]
  const answered = q.picked !== null
  const correct = isCorrect(q)
  const next = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const meaning = q.mode === 3 && w.ant.includes('②') ? 1 : 0
  const nuance =
    q.mode >= 2 && w.meaning.includes('①')
      ? w.meaning.split('②')[meaning]?.replace(/[①②]/g, '').trim()
      : ''
  const context = q.mode === 1 ? '' : examples[q.id] || nuance

  useEffect(() => {
    if (!answered) {
      heading.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    } else if (next.current && next.current.getBoundingClientRect().bottom > window.innerHeight) {
      next.current.scrollIntoView({
        block: 'end',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    }
  }, [answered, index])

  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || document.querySelector('dialog[open]'))
        return
      if (/^[1-5]$/.test(e.key)) {
        e.preventDefault()
        onAnswer(Number(e.key) - 1)
      }
      if (
        e.key === 'Enter' &&
        answered &&
        (!(e.target instanceof HTMLButtonElement) || e.target === next.current)
      ) {
        e.preventDefault()
        onNext()
      }
      if (e.key === 'Escape') onPause()
    }
    document.addEventListener('keydown', keyboard)
    return () => document.removeEventListener('keydown', keyboard)
  }, [answered, onAnswer, onPause, onNext])

  return (
    <section className="game">
      <div className="gamebar">
        <span>
          {round.source === 'note' ? <Icon name="note" size={26} /> : <Badge tier={round.tier} />}
          {round.title}
        </span>
        <span className="qidx">
          {index + 1} / {list.length}
        </span>
        <button className="pause" aria-label="나가기" title="저장하고 나가기" onClick={onPause}>
          <Icon name="close" size={23} />
        </button>
      </div>
      <progress aria-label="퀴즈 진행률" max={list.length} value={index + Number(answered)} />
      <div className="panel quiz">
        <div className="question">
          <div className="question-tags">
            <span className={'tiny t' + w.tier}>
              <Badge tier={w.tier} />
              {tiers[w.tier]} 단어
            </span>
            <span className="tag">{modes[q.mode]}</span>
          </div>
          <p>{prompts[q.mode]}</p>
          <h1
            tabIndex={-1}
            ref={heading}
            lang={q.mode === 1 ? 'ko' : 'en'}
            className={q.mode === 1 ? 'korean' : ''}
          >
            {label(q)}
          </h1>
          {context && (
            <p className="context" lang={examples[q.id] ? 'en' : 'ko'}>
              {context}
            </p>
          )}
        </div>
        <div className="answers">
          {q.options.map((text, i) => {
            const good = answered && i === q.correct
            const bad = answered && i === q.picked && !good
            return (
              <button
                key={i}
                className={'answer ' + (good ? 'right' : bad ? 'wrong' : '')}
                disabled={answered}
                onClick={() => onAnswer(i)}
              >
                <b>{i + 1}</b>
                <span>{text}</span>
                {good ? <Icon name="check" /> : bad ? <Icon name="close" /> : null}
              </button>
            )
          })}
        </div>
        {answered && (
          <>
            <div className={'feedback ' + (correct ? 'yes' : 'no')} role="status">
              <h3>
                <Icon name={correct ? 'check' : 'note'} size={18} />
                {correct ? '정답이야!' : '오답 노트에 저장했어'}
              </h3>
              <p className="keyAnswer">
                <b>{w.word}</b> · {q.mode === 1 ? w.meaning : w.answers[q.mode]}
              </p>
              <Details word={w} />
            </div>
            <button className="primary next" ref={next} onClick={onNext}>
              {index + 1 === list.length ? '결과 보기' : '다음 문제'}
            </button>
          </>
        )}
      </div>
      <p className="keyhint">
        {answered ? 'Enter로 계속하기' : '숫자 1~5로 답을 선택할 수 있어요.'}
      </p>
    </section>
  )
}
