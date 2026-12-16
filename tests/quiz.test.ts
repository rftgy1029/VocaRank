import { describe, expect, it } from 'vitest'
import {
  initialProgress,
  progressSchema,
  recordId,
  type Config,
  type Progress,
} from '../src/domain/model'
import { advance, answer, changeConfig, eligible, startRound, streak } from '../src/domain/quiz'
import { inTier, questionModes, words } from '../src/domain/words'

function quiz(): Progress {
  const progress = initialProgress()
  return { ...progress, round: startRound(progress) }
}

describe('quiz generation', () => {
  it('preserves original word IDs, including homonyms and tier membership', () => {
    expect(words).toHaveLength(1000)
    expect([158, 159, 276, 277].map((i) => words[i].word)).toEqual([
      'claim',
      'claim',
      'disorder',
      'disorder',
    ])
    expect([0, 1, 2, 3, 4].map((t) => inTier(t, false).length)).toEqual([64, 226, 451, 228, 31])
    expect(inTier(4, true)).toHaveLength(1000)
  })

  it('provides five unique choices for every word and supported mode', () => {
    const progress = initialProgress()
    for (const mode of questionModes) {
      progress.cfg = { tier: 4, include: true, mode, size: 0 }
      const round = startRound(progress)
      expect(round.list.length).toBe(eligible(progress.cfg).length)
      expect(new Set(round.list.map((q) => q.id)).size).toBe(round.list.length)
      for (const q of round.list) {
        const w = words[q.id]
        expect(q.mode).toBe(mode)
        expect(w.available).toContain(mode)
        expect(new Set(q.options).size).toBe(5)
        expect(q.options[q.correct]).toBe(w.answers[mode])
        if (mode === 3) expect(w.related).toBe(false)
      }
    }
  })

  it('respects tiers, mixed types, prior exposure and size limits', () => {
    const progress = initialProgress()
    const cfg: Config = { tier: 4, include: false, mode: 4, size: 20 }
    progress.cfg = cfg
    const pool = eligible(cfg)
    const avoid = pool.slice(0, 10)
    for (const w of avoid) progress.records[w.id] = 1
    const round = startRound(progress)
    expect(round.list).toHaveLength(20)
    expect(round.list.every((q) => words[q.id].tier === 4 && !progress.records[q.id])).toBe(true)
    expect(new Set(round.list.map((q) => q.mode)).size).toBeGreaterThan(1)
    const next = changeConfig(cfg, { size: 30, mode: 3 })
    expect(next.size).toEqual(eligible(next).length < 30 ? 0 : 30)
  })
})

describe('answers and review', () => {
  it('counts an attempt once and removes only the matching word and mode on retry', () => {
    const state = quiz()
    const first = state.round!.list[0]
    const wrong = (first.correct + 1) % 5
    const attempt = answer(state, wrong, new Date(2026, 1, 3, 21))!
    expect(attempt.log).toMatchObject({
      word_id: first.id,
      mode: first.mode,
      picked: first.options[wrong],
      correct: false,
    })
    expect(attempt.progress.days['2026-2-3']).toEqual({ total: 1, hit: 0 })
    expect(attempt.progress.records[first.id]).toBe(1)
    expect(attempt.progress.errors[recordId(first)]).toMatchObject({
      miss: 1,
      last: first.options[wrong],
    })
    expect(answer(attempt.progress, first.correct)).toBeNull()
    expect(advance(state)).toBe(state)
    expect(advance(attempt.progress).round?.index).toBe(1)
    expect(first.picked).toBeNull()

    const retry = startRound(attempt.progress, Object.values(attempt.progress.errors))
    const [q] = retry.list
    expect(recordId(q)).toBe(recordId(first))
    const corrected = answer(
      { ...attempt.progress, round: retry },
      q.correct,
      new Date(2026, 1, 3, 22),
    )!
    expect(corrected.progress.errors).toEqual({})
    expect(corrected.progress.days['2026-2-3']).toEqual({ total: 2, hit: 1 })
    expect(corrected.progress.records[first.id]).toBe(2)
    expect(progressSchema.parse(advance(corrected.progress)).round?.index).toBe(1)
  })

  it('handles yesterday and year boundaries in local time', () => {
    const day = { total: 1, hit: 0 }
    const days = { '2025-12-31': day, '2026-1-1': day }
    expect(streak(days, new Date(2026, 0, 1))).toBe(2)
    expect(streak(days, new Date(2026, 0, 2))).toBe(2)
    expect(streak(days, new Date(2026, 0, 3))).toBe(0)
  })
})
