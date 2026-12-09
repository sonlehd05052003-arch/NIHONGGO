/**
 * Đánh giá học tập: gom tiến độ từ vựng, chữ Hán, bài học (đọc / viết / nghe chép),
 * luyện tập và kiểm tra theo dạng câu → điểm tổng quát, điểm mạnh / yếu, việc nên ôn.
 */
import { JLPT_SCALE, PRACTICE_TYPES, type PartId, type PracticeType } from '@/services/jlptExam'
import { LESSONS, UNITS, lessonStats, wordById } from '@/services/lessons'
import { isLearned, isMastered } from '@/services/srs'
import { MOCK_KEY, inCourse, inCourseScope, unitKey } from '@/services/course'
import type { Lesson, ProgressState, SkillStat, VocabularyItem, WordProgress } from '@/types'

export type ReportAction =
  | { kind: 'review' }
  | { kind: 'hard' }
  | { kind: 'kanji' }
  | { kind: 'lesson'; lessonId: string }
  | { kind: 'exam'; unitIndex: number | 'mock' }

export interface Advice {
  /** Càng nhỏ càng nên làm trước */
  priority: number
  tone: 'bad' | 'warn' | 'info'
  title: string
  detail: string
  action?: ReportAction
  actionLabel?: string
}

export interface Metric {
  key: string
  label: string
  /** 0..1, undefined = chưa có dữ liệu */
  value?: number
  note: string
}

export interface SkillRow {
  type: PracticeType
  part: PartId
  jp: string
  vi: string
  ok: number
  total: number
  /** Tỉ lệ đúng các lần gần đây (tối đa 20 câu) */
  recent?: number
}

export interface StudyReport {
  /** 0..100, undefined khi chưa học gì */
  overall?: number
  grade: { label: string; tone: 'good' | 'ok' | 'warn' | 'bad' | 'none' }
  summary: string
  metrics: Metric[]
  skills: SkillRow[]
  parts: { id: PartId; label: string; ok: number; total: number }[]
  advice: Advice[]
  hardWords: VocabularyItem[]
  /** Số bài đã học tới */
  reachedLessons: number
}

const PART_LABEL: Record<PartId, string> = { moji: '文字・語彙 (từ vựng)', bunpou: '文法・読解 (ngữ pháp, đọc)', choukai: '聴解 (nghe)' }
const pct = (x: number) => `${Math.round(x * 100)}%`
const rate = (ok: number, total: number) => (total ? ok / total : undefined)
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined)
const isHard = (p: WordProgress) => (p.wrong ?? 0) > 0 && (p.wrong ?? 0) > (p.correct ?? 0) / 2

export function buildStudyReport(
  progress: ProgressState,
  opts: {
    reachedIds: Set<string>
    dueCount: number
    kanjiDueCount: number
    kanjiTotal?: number
    /** Chữ Hán của khoá đang chọn (để không tính chữ của khoá khác) */
    kanjiChars?: Set<string>
  },
): StudyReport {
  // Chỉ tính từ của khoá đang chọn (N5 / N4)
  const words = Object.fromEntries(Object.entries(progress.words ?? {}).filter(([id]) => inCourse(id)))
  const get = (id: string) => words[id] ?? {}
  const reachedLessons = LESSONS.filter((l) => l.words.some((id) => opts.reachedIds.has(id)))
  const advice: Advice[] = []

  // ---------------------------------------------------------------- từ vựng
  const reachedWords = reachedLessons.flatMap((l) => l.words)
  const learned = reachedWords.filter((id) => isLearned(get(id))).length
  let wc = 0
  let ww = 0
  for (const w of Object.values(words)) {
    wc += w.correct ?? 0
    ww += w.wrong ?? 0
  }
  const vocabAcc = rate(wc, wc + ww)
  const hardWords = Object.entries(words)
    .filter(([, p]) => isHard(p))
    .sort(([, a], [, b]) => (b.wrong ?? 0) - (a.wrong ?? 0))
    .map(([id]) => wordById(id))
    .filter((w): w is VocabularyItem => !!w)

  if (opts.dueCount > 0)
    advice.push({
      priority: 1,
      tone: 'warn',
      title: `Ôn ${opts.dueCount} từ đến hạn hôm nay`,
      detail: 'Lịch ôn ngắt quãng: ôn đúng hạn giúp nhớ lâu, để lâu sẽ quên dần.',
      action: { kind: 'review' },
      actionLabel: 'Ôn ngay',
    })
  if (hardWords.length >= 3)
    advice.push({
      priority: 2,
      tone: 'bad',
      title: `${hardWords.length} từ hay sai`,
      detail: `Sai nhiều hơn đúng, ví dụ: ${hardWords
        .slice(0, 5)
        .map((w) => w.kanji || w.kana.split('、')[0])
        .join('、')}. Luyện riêng nhóm này cho chắc.`,
      action: { kind: 'hard' },
      actionLabel: 'Luyện từ hay sai',
    })

  // ---------------------------------------------------------------- chữ Hán
  const kanji = Object.fromEntries(
    Object.entries(progress.kanji ?? {}).filter(([c]) => !opts.kanjiChars || opts.kanjiChars.has(c)),
  )
  const kLearned = Object.values(kanji).filter(isLearned).length
  let kc = 0
  let kw = 0
  for (const k of Object.values(kanji)) {
    kc += k.correct ?? 0
    kw += k.wrong ?? 0
  }
  const kanjiAcc = rate(kc, kc + kw)
  if (opts.kanjiDueCount > 0)
    advice.push({
      priority: 3,
      tone: 'warn',
      title: `Ôn ${opts.kanjiDueCount} chữ Hán đến hạn`,
      detail: 'Các chữ Hán đã luyện đến lịch ôn lại, ôn cùng từ vựng ở mục Ôn tập hôm nay.',
      action: { kind: 'review' },
      actionLabel: 'Ôn ngay',
    })
  else if (reachedLessons.length >= 3 && kc + kw === 0)
    advice.push({
      priority: 8,
      tone: 'info',
      title: 'Chưa luyện chữ Hán',
      detail: 'Mỗi bài có bước Chữ Hán: học chữ ngay sau khi học từ giúp làm tốt dạng 漢字読み / 表記 trong đề thi.',
      action: { kind: 'kanji' },
      actionLabel: 'Vào bài học',
    })

  // ---------------------------------------------------------------- bài học: đọc / viết / nghe chép
  const lessonScores: number[] = []
  const weakLessons: { lesson: Lesson; parts: string[]; low: number }[] = []
  for (const l of reachedLessons) {
    const s: [string, number | undefined][] = [
      ['bài đọc', progress.readings?.[l.id]],
      ['viết câu', progress.writing?.[l.id]],
      ['nghe chép', progress.dictation?.[l.id]],
      ['ghép câu', progress.building?.[l.id]],
      ['dịch đoạn', progress.translation?.[l.id]],
      ['điền trợ từ', progress.particles?.[l.id]],
    ]
    const low: string[] = []
    let min = 1
    for (const [name, v] of s) {
      if (v === undefined) continue
      lessonScores.push(v)
      if (v < 0.7) {
        low.push(`${name} ${pct(v)}`)
        min = Math.min(min, v)
      }
    }
    if (low.length) weakLessons.push({ lesson: l, parts: low, low: min })
  }
  weakLessons.sort((a, b) => a.low - b.low)
  for (const w of weakLessons.slice(0, 3)) {
    const i = LESSONS.indexOf(w.lesson)
    advice.push({
      priority: 5 + w.low,
      tone: 'warn',
      title: `Bài ${i + 1} · ${w.lesson.title}: làm lại`,
      detail: `Điểm cao nhất còn thấp: ${w.parts.join(', ')}.`,
      action: { kind: 'lesson', lessonId: w.lesson.id },
      actionLabel: 'Mở bài',
    })
  }
  // Bài đã học xong từ vựng nhưng chưa làm bài đọc
  const noReading = reachedLessons.filter((l) => lessonStats(l, get).done && progress.readings?.[l.id] === undefined)
  if (noReading.length)
    advice.push({
      priority: 7,
      tone: 'info',
      title: `${noReading.length} bài đã thuộc từ nhưng chưa làm bài đọc`,
      detail: `Ví dụ: Bài ${LESSONS.indexOf(noReading[0]) + 1} · ${noReading[0].title}. Bài đọc giúp dùng từ trong câu thật.`,
      action: { kind: 'lesson', lessonId: noReading[0].id },
      actionLabel: 'Làm bài đọc',
    })

  // ---------------------------------------------------------------- dạng câu JLPT (luyện tập + kiểm tra)
  const skillsMap = Object.fromEntries(Object.entries(progress.skills ?? {}).filter(([k]) => inCourseScope(k)))
  const byType = new Map<string, { ok: number; total: number; recent: number[] }>()
  for (const [key, s] of Object.entries(skillsMap)) {
    const type = key.slice(key.indexOf(':') + 1)
    const t = byType.get(type) ?? { ok: 0, total: 0, recent: [] }
    t.ok += s.ok
    t.total += s.total
    t.recent.push(...(s.recent ?? []))
    byType.set(type, t)
  }
  const skills: SkillRow[] = PRACTICE_TYPES.map((p) => {
    const t = byType.get(p.key)
    return {
      type: p.key,
      part: p.part,
      jp: p.jp,
      vi: p.vi,
      ok: t?.ok ?? 0,
      total: t?.total ?? 0,
      recent: t && t.recent.length >= 5 ? avg(t.recent.slice(-20)) : undefined,
    }
  })
  const parts = (['moji', 'bunpou', 'choukai'] as const).map((id) => {
    const rows = skills.filter((s) => s.part === id)
    return { id, label: PART_LABEL[id], ok: rows.reduce((n, r) => n + r.ok, 0), total: rows.reduce((n, r) => n + r.total, 0) }
  })
  const allOk = skills.reduce((n, s) => n + s.ok, 0)
  const allTotal = skills.reduce((n, s) => n + s.total, 0)
  const skillAcc = rate(allOk, allTotal)

  // Dạng yếu ở từng chủ đề: ≥ 4 câu, đúng < 60%
  const weakSkills = Object.entries(skillsMap)
    .map(([key, s]: [string, SkillStat]) => {
      const [scope, type] = key.split(':')
      const r = avg((s.recent ?? []).slice(-10)) ?? s.ok / s.total
      return { scope, type, s, r }
    })
    .filter((x) => x.s.total >= 4 && x.r < 0.6)
    .sort((a, b) => a.r - b.r)
  for (const w of weakSkills.slice(0, 4)) {
    const p = PRACTICE_TYPES.find((t) => t.key === w.type)
    if (!p) continue
    const ui = w.scope === 'mock' ? 'mock' : Number(w.scope.slice(1)) - 1
    const where = ui === 'mock' ? 'thi thử' : `chủ đề ${UNITS[ui]?.unit ?? w.scope}`
    advice.push({
      priority: 3 + w.r,
      tone: 'bad',
      title: `Dạng ${p.jp} (${p.vi}) · ${where}`,
      detail: `Gần đây đúng ${pct(w.r)} (tổng ${w.s.ok}/${w.s.total} câu). Vào luyện riêng dạng này vài lượt.`,
      action: { kind: 'exam', unitIndex: ui },
      actionLabel: ui === 'mock' ? 'Mở thi thử' : 'Luyện dạng này',
    })
  }
  // Dạng chưa từng làm (chỉ nhắc khi đã học tới chủ đề thứ hai)
  const untried = skills.filter((s) => s.total === 0)
  if (reachedLessons.length >= 4 && untried.length && untried.length < skills.length)
    advice.push({
      priority: 9,
      tone: 'info',
      title: `${untried.length} dạng câu chưa luyện`,
      detail: untried.map((s) => s.jp).join('・') + '. Thử luyện để quen đủ dạng đề.',
    })

  // ---------------------------------------------------------------- kiểm tra chủ đề
  const testScores: number[] = []
  UNITS.forEach((u, ui) => {
    const score = progress.tests?.[unitKey(ui)]
    if (score !== undefined) testScores.push(score)
    const allDone = u.lessons.every((l) => lessonStats(l, get).done)
    const s180 = score !== undefined ? Math.round(score * 180) : undefined
    if (s180 !== undefined && s180 < JLPT_SCALE.pass)
      advice.push({
        priority: 4,
        tone: 'bad',
        title: `Kiểm tra "${u.unit}" chưa đạt (${s180}/180)`,
        detail: `Cần ≥ ${JLPT_SCALE.pass}/180. Ôn lại từ, luyện dạng yếu rồi làm lại bài kiểm tra.`,
        action: { kind: 'exam', unitIndex: ui },
        actionLabel: 'Làm lại',
      })
    else if (s180 === undefined && allDone)
      advice.push({
        priority: 6,
        tone: 'info',
        title: `Chưa làm kiểm tra chủ đề "${u.unit}"`,
        detail: 'Đã học xong các bài của chủ đề này, làm bài kiểm tra để biết mình nắm chắc tới đâu.',
        action: { kind: 'exam', unitIndex: ui },
        actionLabel: 'Làm kiểm tra',
      })
  })
  const mock = progress.tests?.[MOCK_KEY]
  if (mock !== undefined) testScores.push(mock)
  const testAvg = avg(testScores)

  // ---------------------------------------------------------------- tổng hợp
  const vocabCover = reachedWords.length ? learned / reachedWords.length : undefined
  const lessonAvg = avg(lessonScores)
  const metrics: Metric[] = [
    {
      key: 'vocab',
      label: 'Từ vựng',
      value: vocabAcc === undefined ? vocabCover : vocabCover === undefined ? vocabAcc : (vocabAcc + vocabCover) / 2,
      note: `Đã học ${learned}/${reachedWords.length} từ · thuộc chắc ${reachedWords.filter((id) => isMastered(get(id))).length}${vocabAcc !== undefined ? ` · trả lời đúng ${pct(vocabAcc)}` : ''}`,
    },
    {
      key: 'kanji',
      label: 'Chữ Hán',
      value: kanjiAcc,
      note:
        kc + kw
          ? `Đã nhớ ${kLearned}${opts.kanjiTotal ? `/${opts.kanjiTotal}` : ''} chữ · trả lời đúng ${pct(kanjiAcc!)}`
          : 'Chưa luyện',
    },
    {
      key: 'lessons',
      label: 'Đọc · viết · nghe chép',
      value: lessonAvg,
      note: lessonScores.length ? `${lessonScores.length} lượt có điểm · trung bình ${pct(lessonAvg!)}` : 'Chưa làm',
    },
    {
      key: 'skills',
      label: 'Dạng câu JLPT',
      value: skillAcc,
      note: allTotal ? `Đúng ${allOk}/${allTotal} câu (luyện tập + kiểm tra)` : 'Chưa luyện tập / kiểm tra',
    },
    {
      key: 'tests',
      label: 'Bài kiểm tra',
      value: testAvg,
      note: testScores.length
        ? `${testScores.length} bài · trung bình ${Math.round(testAvg! * 180)}/180 (đạt: ${JLPT_SCALE.pass})`
        : 'Chưa làm bài kiểm tra',
    },
  ]
  // Trọng số: kiểm tra và dạng câu phản ánh sát năng lực thi nhất
  const W: Record<string, number> = { vocab: 2, kanji: 1, lessons: 1.5, skills: 2.5, tests: 3 }
  const withData = metrics.filter((m) => m.value !== undefined && (m.key !== 'vocab' || reachedLessons.length > 0))
  const wsum = withData.reduce((n, m) => n + W[m.key], 0)
  const overall = wsum && (vocabAcc !== undefined || learned > 0 || withData.length > 1)
    ? Math.round((withData.reduce((n, m) => n + m.value! * W[m.key], 0) / wsum) * 100)
    : undefined

  const grade: StudyReport['grade'] =
    overall === undefined
      ? { label: 'Chưa đủ dữ liệu', tone: 'none' }
      : overall >= 85
        ? { label: 'Giỏi', tone: 'good' }
        : overall >= 70
          ? { label: 'Khá', tone: 'ok' }
          : overall >= 50
            ? { label: 'Trung bình', tone: 'warn' }
            : { label: 'Cần cố gắng', tone: 'bad' }

  const scored = metrics.filter((m) => m.value !== undefined)
  const best = [...scored].sort((a, b) => b.value! - a.value!)[0]
  const worst = [...scored].sort((a, b) => a.value! - b.value!)[0]
  const summary =
    overall === undefined
      ? 'Học vài bài, luyện tập hoặc làm kiểm tra để có đánh giá.'
      : scored.length >= 2 && best !== worst && best.value! - worst.value! >= 0.1
        ? `Mạnh nhất: ${best.label} (${pct(best.value!)}). Cần cải thiện: ${worst.label} (${pct(worst.value!)}).`
        : `Các mảng khá đồng đều, khoảng ${pct(overall / 100)}.`

  if (!advice.length && overall !== undefined)
    advice.push({
      priority: 10,
      tone: 'info',
      title: 'Không có gì tồn đọng 👍',
      detail: 'Học tiếp bài mới, hoặc làm thi thử để kiểm tra tổng thể.',
      action: { kind: 'exam', unitIndex: 'mock' },
      actionLabel: 'Thi thử',
    })
  advice.sort((a, b) => a.priority - b.priority)

  return { overall, grade, summary, metrics, skills, parts, advice, hardWords, reachedLessons: reachedLessons.length }
}
