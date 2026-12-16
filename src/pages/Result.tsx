import { Badge, Details } from '../components/Common'
import { recordId, type ReviewItem, type Round } from '../domain/model'
import { isCorrect, label } from '../domain/quiz'
import { words } from '../domain/words'

interface Props {
  round: Round
  onHome: () => void
  onAgain: (items?: ReviewItem[]) => void
}

export function Result({ round, onHome, onAgain }: Props) {
  const wrong = round.list.filter((q) => !isCorrect(q))
  const total = round.list.length
  const hit = total - wrong.length
  const review = wrong.length ? wrong : round.source === 'note' ? round.list : undefined
  return (
    <section className="game">
      <div className="panel report">
        <Badge tier={round.tier} />
        <p>{round.title} 완료</p>
        <h1>
          {hit}
          <small> / {total}문제 정답</small>
        </h1>
        <p>
          정답률 {Math.round((100 * hit) / total)}% ·{' '}
          {wrong.length ? '오답 ' + wrong.length + '개' : '모두 맞혔어!'}
        </p>
        <div className="actions">
          <button className="sub" onClick={onHome}>
            처음으로
          </button>
          <button className="primary" onClick={() => onAgain(review)}>
            {wrong.length ? '틀린 문제 다시 풀기' : '한 번 더 풀기'}
          </button>
        </div>
      </div>
      {wrong.length > 0 && (
        <>
          <div className="listhead">
            <b>틀린 문제</b>
          </div>
          <div className="panel wordlist">
            {wrong.map((q, i) => (
              <details key={recordId(q)}>
                <summary>
                  <span className="tag">{i + 1}</span>
                  <strong>{label(q)}</strong>
                  <span>{q.options[q.correct]}</span>
                  <i />
                </summary>
                <div className="inside">
                  <p className="mistake">
                    내가 고른 답 &nbsp; {q.picked !== null && q.options[q.picked]}
                  </p>
                  <Details word={words[q.id]} />
                </div>
              </details>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
