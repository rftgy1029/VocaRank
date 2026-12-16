import { z } from 'zod'
import { questionModes, words } from './words'

const tier = z.literal([0, 1, 2, 3, 4])
const wordId = z
  .int()
  .min(0)
  .max(words.length - 1)
const option = z.literal([0, 1, 2, 3, 4])
const mode = z.literal(questionModes)
const count = z.int().nonnegative()
const indexKey = z
  .string()
  .regex(/^(0|[1-9]\d*)$/)
  .refine((v) => Number(v) < words.length)
const config = z.object({
  tier,
  include: z.boolean(),
  mode: z.literal([0, 1, 2, 3, 4]),
  size: z.literal([0, 10, 20, 30]),
})
const mistake = z
  .object({ id: wordId, mode, miss: z.int().positive(), last: z.string() })
  .refine((item) => words[item.id]?.available.includes(item.mode))
const question = z
  .object({
    id: wordId,
    mode,
    options: z.array(z.string()).length(5),
    correct: option,
    picked: option.nullable(),
  })
  .refine((q) => words[q.id]?.available.includes(q.mode))
const round = z
  .object({
    list: z
      .array(question)
      .min(1)
      .max(words.length * questionModes.length),
    index: count,
    title: z.string(),
    tier,
    source: z.enum(['home', 'note']),
  })
  .refine(
    (r) =>
      r.index <= r.list.length &&
      r.list.every(
        (q, i) => i === r.index || (i < r.index ? q.picked !== null : q.picked === null),
      ),
  )
const day = z.object({ total: count, hit: count }).refine((d) => d.hit <= d.total)

// Preserve the original fields and date format (e.g. 2026-2-3).
export const progressSchema = z.object({
  cfg: config,
  audio: z.boolean(),
  round: round.nullable(),
  errors: z
    .record(z.string(), mistake)
    .refine((errors) => Object.entries(errors).every(([key, m]) => key === recordId(m))),
  records: z.record(indexKey, count),
  days: z.record(z.string().regex(/^\d{4}-\d{1,2}-\d{1,2}$/), day),
})

export const logSchema = z.object({
  id: z.uuid(),
  word_id: wordId,
  mode,
  picked: z.string(),
  correct: z.boolean(),
  answered_at: z.iso.datetime(),
})
export type AnswerLog = z.infer<typeof logSchema>
export type Config = z.infer<typeof config>
export type Mistake = z.infer<typeof mistake>
export type Progress = z.infer<typeof progressSchema>
export type Question = z.infer<typeof question>
export type Round = z.infer<typeof round>
export type ReviewItem = Pick<Question, 'id' | 'mode'>

export function recordId(q: ReviewItem) {
  return q.id + '-' + q.mode
}

export function initialProgress(): Progress {
  return {
    cfg: { tier: 0, include: true, mode: 0, size: 10 },
    audio: true,
    round: null,
    errors: {},
    records: {},
    days: {},
  }
}
