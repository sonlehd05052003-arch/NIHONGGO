import type { ProgressState } from '@/types'
import { addDays, isMastered } from '@/services/srs'
import { JLPT_SCALE } from '@/services/jlptExam'
import { MOCK_KEY } from '@/services/course'

/** Chuỗi ngày học liên tiếp dài nhất từng có */
export function longestStreak(days: string[]): number {
  const sorted = [...new Set(days)].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of sorted) {
    run = prev && addDays(1, new Date(`${prev}T12:00:00`)) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

/** Lịch học n ngày gần nhất (cũ → mới): ngày nào có học */
export function studyCalendar(days: string[], n = 90): { day: string; studied: boolean }[] {
  const set = new Set(days)
  const today = new Date()
  return Array.from({ length: n }, (_, i) => {
    const d = addDays(i - (n - 1), today)
    return { day: d, studied: set.has(d) }
  })
}

export interface Badge {
  id: string
  group: string
  icon: string
  title: string
  /** Mô tả điều kiện */
  goal: string
  /** Đã đạt bao nhiêu / cần bao nhiêu */
  value: number
  target: number
  /** Đơn vị để nói "còn N …" (ngày, từ, bài…) */
  unit: string
}

export const badgeDone = (b: Badge) => b.value >= b.target

/** Huy hiệu "Vua câu cá": đạt từ chừng này con cá trong một ván Tama câu cá */
export const FISH_KING = 30

/** Huy hiệu tính thẳng từ tiến độ đang lưu, không cần lưu thêm gì */
export function computeBadges(
  progress: ProgressState,
  opts: {
    knownCount: number
    lessonsDone: number
    lessonsTotal: number
    wordsTotal: number
    /** Số chữ Kana đã thuộc (khoá Bảng chữ cái); bỏ trống thì không tính nhóm Kana */
    kana?: { h: number; k: number; total: number }
    /** Kỷ lục Tama câu cá (trò chơi trong Tự luyện) */
    fishBest?: number
  },
): Badge[] {
  const streakBest = longestStreak(progress.studyDays ?? [])
  const kanjiKnown = Object.values(progress.kanji ?? {}).filter(isMastered).length
  const mock = progress.tests?.[MOCK_KEY]
  const mockScore = mock === undefined ? 0 : Math.round(mock * (JLPT_SCALE.language + JLPT_SCALE.listening))
  const { knownCount, lessonsDone, lessonsTotal, wordsTotal, kana } = opts
  // Bài viết câu đạt từ 80%
  const writingGood = Object.values(progress.writing ?? {}).filter((v) => v >= 0.8).length

  const UNITS: Record<string, string> = {
    'Chuỗi ngày': 'ngày',
    'Từ vựng': 'từ',
    'Bài học': 'bài',
    'Chữ Hán & thi': '',
    'Kana & viết': '',
  }
  const b = (
    group: string,
    icon: string,
    id: string,
    title: string,
    goal: string,
    value: number,
    target: number,
    unit = UNITS[group] ?? '',
  ): Badge => ({
    id,
    group,
    icon,
    title,
    goal,
    value: Math.min(value, target),
    target,
    unit,
  })
  const kanaBadges = kana
    ? [
        b('Kana & viết', 'あ', 'kana-h', 'Hiragana', `Thuộc ${kana.total} chữ Hiragana`, kana.h, kana.total, 'chữ'),
        b('Kana & viết', 'ア', 'kana-k', 'Katakana', `Thuộc ${kana.total} chữ Katakana`, kana.k, kana.total, 'chữ'),
        b('Kana & viết', '✍️', 'write-5', 'Cây bút', 'Viết câu đạt 80% ở 5 bài', writingGood, 5, 'bài'),
        b('Kana & viết', '🖋️', 'write-20', 'Nhà văn nhí', 'Viết câu đạt 80% ở 20 bài', writingGood, 20, 'bài'),
      ]
    : []
  return [
    b('Chuỗi ngày', '🔥', 'streak-3', 'Chuỗi 3', 'Học 3 ngày liền', streakBest, 3),
    b('Chuỗi ngày', '🔥', 'streak-7', 'Chuỗi 7', 'Học 7 ngày liền', streakBest, 7),
    b('Chuỗi ngày', '🔥', 'streak-30', 'Chuỗi 30', 'Học 30 ngày liền', streakBest, 30),
    b('Chuỗi ngày', '🔥', 'streak-100', 'Chuỗi 100', 'Học 100 ngày liền', streakBest, 100),
    b('Từ vựng', '十', 'words-10', '10 từ', 'Thuộc 10 từ', knownCount, 10),
    b('Từ vựng', '百', 'words-100', '100 từ', 'Thuộc 100 từ', knownCount, 100),
    b('Từ vựng', '三百', 'words-300', '300 từ', 'Thuộc 300 từ', knownCount, 300),
    b('Từ vựng', '🏅', 'words-all', 'Trọn khoá', `Thuộc cả ${wordsTotal} từ`, knownCount, wordsTotal),
    b('Bài học', '📗', 'lessons-1', 'Bài đầu tiên', 'Xong 1 bài', lessonsDone, 1),
    b('Bài học', '📚', 'lessons-10', '10 bài', 'Xong 10 bài', lessonsDone, 10),
    b('Bài học', '🎒', 'lessons-half', 'Nửa chặng', `Xong ${Math.ceil(lessonsTotal / 2)} bài`, lessonsDone, Math.ceil(lessonsTotal / 2)),
    b('Bài học', '🎓', 'lessons-all', 'Về đích', `Xong cả ${lessonsTotal} bài`, lessonsDone, lessonsTotal),
    b('Chữ Hán & thi', '字', 'kanji-10', '10 chữ Hán', 'Thuộc 10 chữ Hán', kanjiKnown, 10, 'chữ'),
    b('Chữ Hán & thi', '漢', 'kanji-50', '50 chữ Hán', 'Thuộc 50 chữ Hán', kanjiKnown, 50, 'chữ'),
    b('Chữ Hán & thi', '🎯', 'mock-pass', 'Đỗ thi thử', `Từ ${JLPT_SCALE.pass}/180 điểm`, mockScore, JLPT_SCALE.pass, 'điểm'),
    b('Chữ Hán & thi', '⭐', 'mock-150', '150 điểm', 'Thi thử đạt 150/180', mockScore, 150, 'điểm'),
    b('Chữ Hán & thi', '🐟', 'fish-king', 'Vua câu cá', `Đạt ${FISH_KING} trong Tama câu cá`, opts.fishBest ?? 0, FISH_KING, 'con cá'),
    ...kanaBadges,
  ]
}

/** Lịch học có độ đậm: 0 = không học, 1..4 = ít → nhiều (theo số lượt ôn trong ngày) */
export function studyHeat(
  days: string[],
  log: Record<string, number> | undefined,
  n = 91,
): { day: string; level: number; count: number }[] {
  return studyCalendar(days, n).map(({ day, studied }) => {
    const count = log?.[day] ?? 0
    const level = !studied && !count ? 0 : count >= 40 ? 4 : count >= 20 ? 3 : count >= 8 ? 2 : 1
    return { day, level, count }
  })
}

/** Số ngày đã học trong khoá này (để hiện cạnh lịch) */
export const studiedDayCount = (days: string[]) => new Set(days).size

