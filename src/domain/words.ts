import rows from '../data/words.json'

export const tiers = ['브론즈', '실버', '골드', '플래티넘', '마스터'] as const
export const modes = ['뜻 맞히기', '영어 맞히기', '유의어', '반의어', '혼합'] as const
export const prompts = [
  '다음 단어의 뜻은 무엇일까?',
  '이 뜻에 맞는 영어는 무엇일까?',
  '의미가 가장 비슷한 표현은?',
  '의미가 가장 반대되는 표현은?',
] as const
export const questionModes = [0, 1, 2, 3] as const
export type QuestionMode = (typeof questionModes)[number]

// Same spelling, different entries. Original numeric IDs are used in saved quizzes.
export const examples: Record<number, string> = {
  158: 'claim a life',
  159: 'claim that …',
  276: 'a sleep disorder',
  277: 'in disorder',
}

function normalize(text: string) {
  return text
    .replace(/[①②③④]/g, ' ')
    .replace(/\([^()]*\)/g, '')
    .replace(/\[상대어\]/g, '')
    .replace(/[~.]/g, '')
    .toLowerCase()
    .trim()
}

function tokens(text: string) {
  return text
    .split(/,|[①②③④]/)
    .map(normalize)
    .filter(Boolean)
}

function partOfSpeech(meaning: string) {
  const first = meaning.split(/,|[②③]/)[0].trim()
  if (first.endsWith('다')) return 'verb'
  if (/[는은적한운의든된난긴큰진픈른던선인]$/.test(first)) return 'adjective'
  if (/[게히씩로지리에면이]$/.test(first)) return 'adverb'
  return 'other'
}

export const words = [...rows]
  .sort((a, b) => a.id - b.id)
  .map((row, index) => {
    const { id, word, meaning, syn, ant, tier } = row
    if (id !== index || !tiers[tier]) throw new Error('단어 ID 또는 티어를 확인하세요.')
    const related = ant.startsWith('[상대어]')
    const synonym = syn
      .split(/[,①②③]/)
      .map((s) => s.trim())
      .find((s) => s && normalize(s) !== normalize(word))
    const opposite = related ? '' : ant.split('(')[0].replace(/[①②③]/g, '').trim()
    const answers = [meaning, word, synonym || '', opposite] as const
    const available = questionModes.filter(
      (m) => answers[m] && (m < 2 || normalize(answers[m]) !== normalize(word)),
    )
    return {
      ...row,
      ant: ant.replace('[상대어] ', ''),
      related,
      answers,
      available,
      tokens: new Set([normalize(word), ...tokens(meaning), ...tokens(syn), ...tokens(ant)]),
      pos: partOfSpeech(meaning),
    }
  })

export type Word = (typeof words)[number]

export function inTier(tier: number, include: boolean) {
  return words.filter((w) => (include ? w.tier <= tier : w.tier === tier))
}

export function referenceLabel(ref: string) {
  return ref.includes('과') ? '교과서 ' + ref : '20' + ref.replace("'", '년 10월') + '번'
}
