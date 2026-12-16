import { newId } from './id'
import {
  recordId,
  type AnswerLog,
  type Config,
  type Progress,
  type Question,
  type ReviewItem,
  type Round,
} from './model'
import { inTier, questionModes, tiers, words, type QuestionMode, type Word } from './words'

function shuffle<T>(items: readonly T[]) {
  const list = [...items]
  for (let n = list.length - 1; n > 0; n--) {
    const k = Math.floor(Math.random() * (n + 1))
    ;[list[n], list[k]] = [list[k], list[n]]
  }
  return list
}

export function eligible({ tier, include, mode }: Config) {
  return inTier(tier, include).filter((w) => mode === 4 || w.available.includes(mode))
}

export function changeConfig(cfg: Config, patch: Partial<Config>): Config {
  const next = { ...cfg, ...patch }
  return next.size > eligible(next).length ? { ...next, size: 0 } : next
}

// A distractor must not overlap another sense of the same word or a previous choice.
const homonyms = new Map<string, Set<string>>()
for (const word of words) {
  const tokens = homonyms.get(word.word) ?? new Set<string>()
  word.tokens.forEach((token) => tokens.add(token))
  homonyms.set(word.word, tokens)
}

function question(item: Word, mode: QuestionMode, pool: Word[]): Question {
  const answer = item.answers[mode]
  const options = [answer]
  const banned = new Set(homonyms.get(item.word))
  function addFrom(candidates: Word[]) {
    for (const other of candidates) {
      const text = other.answers[mode]
      if (other.word === item.word || !other.available.includes(mode) || options.includes(text))
        continue
      if ([...other.tokens].some((token) => banned.has(token))) continue
      options.push(text)
      other.tokens.forEach((token) => banned.add(token))
      if (options.length === 5) return true
    }
    return false
  }

  const sample = shuffle(pool)
  if (
    !addFrom(sample.filter((w) => w.pos === item.pos)) &&
    !addFrom(sample) &&
    !addFrom(shuffle(words))
  ) {
    throw new Error('퀴즈 선택지 부족')
  }
  const ordered = shuffle(options)
  return {
    id: item.id,
    mode,
    options: ordered,
    correct: ordered.indexOf(answer) as Question['correct'],
    picked: null,
  }
}

export function startRound({ cfg, records }: Progress, review?: ReviewItem[]): Round {
  if (review?.length) {
    const list = shuffle(review).map(({ id, mode }) =>
      question(words[id], mode, inTier(words[id].tier, true)),
    )
    const tier = words[list[0].id].tier as Config['tier']
    return { list, index: 0, tier, title: '오답 다시 풀기', source: 'note' }
  }

  const pool = inTier(cfg.tier, cfg.include)
  // Stable sort after shuffling randomizes ties among the least-studied words.
  const order = shuffle(eligible(cfg)).sort((a, b) => (records[a.id] || 0) - (records[b.id] || 0))
  const mix = shuffle(questionModes)
  let m = 0
  const list = order.slice(0, cfg.size || order.length).map((item) => {
    let mode = cfg.mode
    if (mode === 4) {
      do {
        mode = mix[m++ % mix.length]
      } while (!item.available.includes(mode))
    }
    return question(item, mode, pool)
  })
  return { list, index: 0, tier: cfg.tier, title: tiers[cfg.tier] + ' 퀴즈', source: 'home' }
}

export function label(q: Question) {
  const w = words[q.id]
  return q.mode === 1 ? w.meaning : w.word
}

export function isCorrect(q: Question) {
  return q.picked === q.correct
}

export function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-')
}

export function streak(days: Progress['days'], now = new Date()) {
  const cursor = new Date(now)
  if (!days[localDate(cursor)]) cursor.setDate(cursor.getDate() - 1)
  let count = 0
  while (days[localDate(cursor)]) {
    count++
    cursor.setDate(cursor.getDate() - 1)
  }
  return count
}

export function answer(
  progress: Progress,
  index: number,
  now = new Date(),
): { progress: Progress; log: AnswerLog } | null {
  const { round, records, days } = progress
  const q = round?.list[round.index]
  if (
    !round ||
    !q ||
    q.picked !== null ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= q.options.length
  )
    return null
  const list = round.list.slice()
  list[round.index] = { ...q, picked: index as Question['picked'] }
  const correct = index === q.correct
  const key = recordId(q)
  const errors = { ...progress.errors }
  if (correct) delete errors[key]
  else
    errors[key] = {
      id: q.id,
      mode: q.mode,
      miss: (errors[key]?.miss || 0) + 1,
      last: q.options[index],
    }

  const date = localDate(now)
  const day = days[date] || { total: 0, hit: 0 }
  return {
    progress: {
      ...progress,
      round: { ...round, list },
      errors,
      days: { ...days, [date]: { total: day.total + 1, hit: day.hit + Number(correct) } },
      records: { ...records, [q.id]: (records[q.id] || 0) + 1 },
    },
    log: {
      id: newId(),
      word_id: q.id,
      mode: q.mode,
      picked: q.options[index],
      correct,
      answered_at: now.toISOString(),
    },
  }
}

export function advance(progress: Progress): Progress {
  const { round } = progress
  if (!round || round.list[round.index]?.picked == null) return progress
  return { ...progress, round: { ...round, index: round.index + 1 } }
}
