// Dữ liệu chữ Hán theo bài (src/data/kanji.json, tải lười) + sinh câu hỏi luyện tập
import { LOOKALIKE } from '@/services/jlptExam'
import { wordById } from '@/services/lessons'
import { shuffle } from '@/services/vocabularyService'
import { isMastered } from '@/services/srs'
import type { VocabularyItem, WordProgress } from '@/types'

export interface KanjiItem {
  c: string
  /** Âm Hán Việt (VIẾT HOA) */
  hv: string
  vi: string
  /** Âm On (katakana) */
  on: string[]
  /** Âm Kun, okurigana trong ngoặc: ひと(つ) */
  kun: string[]
  strokes: number
  /** Bài đầu tiên có chữ này (1..48) */
  lesson: number
  /** Id các từ N5 trong app có chữ này */
  words: string[]
  n5?: boolean
  tip?: string
  /** Từ ví dụ thêm (furigana {漢字|かな}) */
  ex?: { jp: string; vi: string }[]
}

let cache: Promise<KanjiItem[]> | null = null
export const loadKanji = () =>
  (cache ??= import('@/data/kanji.json').then((m) => m.default as KanjiItem[]))

export type KanjiStatus = 'new' | 'learning' | 'good'
export const kanjiStatus = (p: WordProgress): KanjiStatus =>
  isMastered(p) ? 'good' : p.srs || p.correct || p.wrong ? 'learning' : 'new'

export const kanjiWords = (k: KanjiItem) =>
  k.words.map(wordById).filter((w): w is VocabularyItem => !!w)

// ---------------------------------------------------------------------------
// Luyện tập
// ---------------------------------------------------------------------------
export type KanjiQType = 'meaning' | 'kanji' | 'reading'

export interface KanjiQuestion {
  kanji: KanjiItem
  type: KanjiQType
  /** Câu hỏi đọc: từ có chữ này */
  word?: VocabularyItem
  options: string[]
  answer: number
}

/** Bỏ ngoặc okurigana: ひと(つ) → ひとつ */
export const plainReading = (r: string) => r.replace(/[()]/g, '')

/** Cách đọc tiêu biểu để phát âm chữ: từ trong bài viết đúng bằng chữ này → âm Kun → âm On */
export function kanjiReading(k: KanjiItem): string {
  const same = kanjiWords(k).find((w) => w.kanji === k.c)
  if (same) return same.kana.split('、')[0]
  return plainReading(k.kun[0] ?? k.on[0] ?? k.c)
}

export const kanjiLabel = (k: KanjiItem) => `${k.hv} – ${k.vi}`
const kanaOf = (w: VocabularyItem) => w.kana.split('、')[0]

/** Chọn n phương án nhiễu khác nhau, ưu tiên nhóm trước */
function pickFrom(pools: string[][], avoid: Set<string>, n: number): string[] {
  const out: string[] = []
  for (const pool of pools)
    for (const x of shuffle(pool)) {
      if (out.length >= n) return out
      if (!avoid.has(x) && !out.includes(x)) out.push(x)
    }
  return out
}

function makeQuestion(k: KanjiItem, type: KanjiQType, all: KanjiItem[], set: KanjiItem[]): KanjiQuestion | null {
  const byChar = new Map(all.map((x) => [x.c, x]))
  if (type === 'meaning') {
    const right = kanjiLabel(k)
    // Nhiễu: chữ giống hình → chữ cùng bộ luyện → chữ N5 khác
    const look = (LOOKALIKE.get(k.c) ?? []).map((c) => byChar.get(c)).filter((x): x is KanjiItem => !!x)
    const wrong = pickFrom(
      [look.map(kanjiLabel), set.map(kanjiLabel), all.filter((x) => x.n5).map(kanjiLabel)],
      new Set([right, ...all.filter((x) => x.hv === k.hv || x.vi === k.vi).map(kanjiLabel)]),
      3,
    )
    const options = shuffle([right, ...wrong])
    return { kanji: k, type, options, answer: options.indexOf(right) }
  }
  if (type === 'kanji') {
    const wrong = pickFrom(
      [LOOKALIKE.get(k.c)?.filter((c) => byChar.has(c)) ?? [], set.map((x) => x.c), all.filter((x) => x.n5).map((x) => x.c)],
      new Set([k.c, ...all.filter((x) => x.hv === k.hv && x.vi === k.vi).map((x) => x.c)]),
      3,
    )
    const options = shuffle([k.c, ...wrong])
    return { kanji: k, type, options, answer: options.indexOf(k.c) }
  }
  // Đọc từ: chọn một từ có chữ này
  const words = kanjiWords(k).filter((w) => w.kanji && !w.kana.includes('、'))
  if (!words.length) return null
  const word = words[Math.floor(Math.random() * words.length)]
  const right = kanaOf(word)
  // Nhiễu: cách đọc của các từ khác có cùng chữ / cùng độ dài
  const same = all.flatMap((x) => (x === k ? kanjiWords(x) : [])).map(kanaOf)
  const others = set.flatMap(kanjiWords).map(kanaOf)
  const near = all.flatMap(kanjiWords).map(kanaOf).filter((r) => Math.abs(r.length - right.length) <= 1)
  const wrong = pickFrom([same, others.filter((r) => Math.abs(r.length - right.length) <= 1), near], new Set([right]), 3)
  if (wrong.length < 3) return null
  const options = shuffle([right, ...wrong])
  return { kanji: k, type, word, options, answer: options.indexOf(right) }
}

/** Mỗi chữ một câu, dạng câu hỏi xoay vòng ngẫu nhiên */
export function buildKanjiQuiz(set: KanjiItem[], all: KanjiItem[]): KanjiQuestion[] {
  const types: KanjiQType[] = ['meaning', 'kanji', 'reading']
  return shuffle(set).flatMap((k) => {
    for (const t of shuffle(types)) {
      const q = makeQuestion(k, t, all, set)
      if (q) return [q]
    }
    return []
  })
}
