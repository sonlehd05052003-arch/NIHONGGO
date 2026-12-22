import type { ProgressState, SkillStat, SrsState, WordProgress } from '@/types'

export const EMPTY_PROGRESS: ProgressState = { words: {}, studyDays: [] }

/**
 * Gộp tiến độ của hai thiết bị (máy này + cloud) khi đăng nhập.
 * Nguyên tắc: không bao giờ làm mất công học — lấy phần "tiến xa hơn" của mỗi bên.
 * Hàm có tính giao hoán và gộp lại nhiều lần vẫn cho cùng kết quả.
 */
export function mergeProgress(a: ProgressState, b: ProgressState): ProgressState {
  const words: Record<string, WordProgress> = { ...a.words }
  for (const [id, w] of Object.entries(b.words ?? {})) words[id] = id in words ? mergeWord(words[id], w) : w

  const readings: Record<string, number> = { ...a.readings }
  for (const [id, s] of Object.entries(b.readings ?? {})) readings[id] = Math.max(readings[id] ?? 0, s)

  const out: ProgressState = {
    words,
    studyDays: [...new Set([...(a.studyDays ?? []), ...(b.studyDays ?? [])])].sort().slice(-400),
    xp: Math.max(a.xp ?? 0, b.xp ?? 0),
    readings,
  }
  const writing = maxMap(a.writing, b.writing)
  if (writing) out.writing = writing
  const dictation = maxMap(a.dictation, b.dictation)
  if (dictation) out.dictation = dictation
  const building = maxMap(a.building, b.building)
  if (building) out.building = building
  const translation = maxMap(a.translation, b.translation)
  if (translation) out.translation = translation
  const particles = maxMap(a.particles, b.particles)
  if (particles) out.particles = particles
  const compositions = maxMap(a.compositions, b.compositions)
  if (compositions) out.compositions = compositions
  const tests = maxMap(a.tests, b.tests)
  if (tests) out.tests = tests
  if (a.kanji || b.kanji) {
    const kanji: Record<string, WordProgress> = { ...a.kanji }
    for (const [c, k] of Object.entries(b.kanji ?? {})) kanji[c] = c in kanji ? mergeWord(kanji[c], k) : k
    out.kanji = kanji
  }
  if (a.skills || b.skills) {
    const skills: Record<string, SkillStat> = { ...a.skills }
    for (const [k, v] of Object.entries(b.skills ?? {})) skills[k] = k in skills ? mergeSkill(skills[k], v) : v
    out.skills = skills
  }
  const daily = mergeDaily(a.daily, b.daily)
  if (daily) out.daily = daily
  const dayLog = maxMap(a.dayLog, b.dayLog)
  if (dayLog) out.dayLog = dayLog
  return out
}

/** Gộp hai bảng điểm: mỗi khoá lấy giá trị lớn hơn */
function maxMap(a?: Record<string, number>, b?: Record<string, number>) {
  if (!a && !b) return undefined
  const out: Record<string, number> = { ...a }
  for (const [k, v] of Object.entries(b ?? {})) out[k] = Math.max(out[k] ?? 0, v)
  return out
}

/** Hai máy cùng ghi một dạng câu: lấy bản đã làm nhiều câu hơn (bằng nhau thì bản mới hơn) */
function mergeSkill(a: SkillStat, b: SkillStat): SkillStat {
  if (a.total !== b.total) return a.total > b.total ? a : b
  return (a.last ?? '') >= (b.last ?? '') ? a : b
}

function mergeWord(a: WordProgress, b: WordProgress): WordProgress {
  const w: WordProgress = {}
  if (a.known || b.known) w.known = true
  if (a.starred || b.starred) w.starred = true
  const correct = Math.max(a.correct ?? 0, b.correct ?? 0)
  const wrong = Math.max(a.wrong ?? 0, b.wrong ?? 0)
  if (correct) w.correct = correct
  if (wrong) w.wrong = wrong
  const srs = mergeSrs(a.srs, b.srs)
  if (srs) w.srs = srs
  return w
}

/** Lấy lịch ôn ở hộp cao hơn; cùng hộp thì lấy ngày đến hạn muộn hơn */
function mergeSrs(a?: SrsState, b?: SrsState): SrsState | undefined {
  if (!a || !b) return a ?? b
  if (a.box !== b.box) return a.box > b.box ? a : b
  return a.due >= b.due ? a : b
}

function mergeDaily(a?: ProgressState['daily'], b?: ProgressState['daily']) {
  if (!a || !b) return a ?? b
  if (a.date !== b.date) return a.date > b.date ? a : b
  return { date: a.date, count: Math.max(a.count, b.count) }
}
