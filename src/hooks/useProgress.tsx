import React, { createContext, useCallback, useContext, useMemo } from 'react'
import { CloudProvider } from '@/hooks/useCloud'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { reachedWordIds } from '@/services/lessons'
import { inCourse } from '@/services/course'
import { EMPTY_PROGRESS, mergeProgress } from '@/services/progressMerge'
import { dayKey as today, isDue, isMastered, nextSrs } from '@/services/srs'
import type { ProgressState, SkillStat, WordProgress } from '@/types'

/** Cộng một lượt vào nhật ký ngày, chỉ giữ 120 ngày gần nhất */
function bumpLog(log: Record<string, number> | undefined, d: string): Record<string, number> {
  const next = { ...log, [d]: (log?.[d] ?? 0) + 1 }
  const keys = Object.keys(next).sort()
  for (const k of keys.slice(0, Math.max(0, keys.length - 120))) delete next[k]
  return next
}

function computeStreak(days: string[]): number {
  const set = new Set(days)
  const d = new Date()
  const key = (x: Date) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  // Chưa học hôm nay thì vẫn giữ chuỗi tính tới hôm qua
  if (!set.has(key(d))) d.setDate(d.getDate() - 1)
  let streak = 0
  while (set.has(key(d))) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  return streak
}

interface ProgressContextValue {
  progress: ProgressState
  streak: number
  knownCount: number
  xp: number
  todayCount: number
  addXp: (amount: number) => void
  get: (id: string) => WordProgress
  toggleStar: (id: string) => void
  recordAnswer: (id: string, correct: boolean) => void
  /** Các từ đến hạn ôn hôm nay theo lịch ôn ngắt quãng (chỉ từ của các bài đã học tới) */
  dueIds: string[]
  /** Từ của các bài đã học tới */
  reachedIds: Set<string>
  setReadingScore: (lessonId: string, score: number) => void
  setWritingScore: (lessonId: string, score: number) => void
  setDictationScore: (lessonId: string, score: number) => void
  setBuildScore: (lessonId: string, score: number) => void
  setTranslationScore: (lessonId: string, score: number) => void
  setParticleScore: (lessonId: string, score: number) => void
  setCompositionScore: (lessonId: string, score: number) => void
  setTestScore: (unitKey: string, score: number) => void
  /** Tiến độ một chữ Hán */
  getKanji: (c: string) => WordProgress
  recordKanji: (c: string, correct: boolean) => void
  /** Chữ Hán đến hạn ôn hôm nay */
  kanjiDue: string[]
  /** Ghi kết quả một lượt kiểm tra / luyện tập theo dạng câu (scope: u1…, mock) */
  recordSkills: (scope: string, results: { type: string; ok: boolean }[]) => void
  resetProgress: () => void
  /** Thay tiến độ bằng dữ liệu khác (vd. từ file sao lưu); merge = gộp với tiến độ hiện có */
  replaceProgress: (p: ProgressState, merge?: boolean) => void
}

const EMPTY = EMPTY_PROGRESS
const ProgressContext = createContext<ProgressContextValue | null>(null)

export const ProgressProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [progress, setProgress] = useLocalStorage<ProgressState>('nihongo_progress_v1', EMPTY)

  const update = useCallback(
    (id: string, fn: (p: WordProgress) => WordProgress, markStudy = true) => {
      setProgress((prev) => {
        const t = today()
        return {
          ...prev,
          words: { ...prev.words, [id]: fn(prev.words[id] ?? {}) },
          studyDays:
            markStudy && !prev.studyDays.includes(t) ? [...prev.studyDays, t].slice(-400) : prev.studyDays,
        }
      })
    },
    [setProgress],
  )

  const value = useMemo<ProgressContextValue>(() => {
    const words = progress.words ?? {}
    const t = today()
    const reached = reachedWordIds((id) => words[id] ?? {})
    const dueIds = Object.keys(words).filter((id) => reached.has(id) && isDue(words[id], t))
    return {
      progress,
      streak: computeStreak(progress.studyDays ?? []),
      knownCount: Object.entries(words).filter(([id, p]) => inCourse(id) && isMastered(p)).length,
      xp: progress.xp ?? 0,
      todayCount: progress.daily?.date === today() ? progress.daily.count : 0,
      addXp: (amount) => setProgress((prev) => ({ ...prev, xp: (prev.xp ?? 0) + amount })),
      get: (id) => words[id] ?? {},
      toggleStar: (id) => update(id, (p) => ({ ...p, starred: !p.starred }), false),
      dueIds,
      reachedIds: reached,
      setReadingScore: (lessonId, score) =>
        setProgress((prev) => {
          const best = Math.max(prev.readings?.[lessonId] ?? 0, score)
          return { ...prev, readings: { ...prev.readings, [lessonId]: best } }
        }),
      setWritingScore: (lessonId, score) =>
        setProgress((prev) => {
          const best = Math.max(prev.writing?.[lessonId] ?? 0, score)
          return { ...prev, writing: { ...prev.writing, [lessonId]: best } }
        }),
      setDictationScore: (lessonId, score) =>
        setProgress((prev) => {
          const best = Math.max(prev.dictation?.[lessonId] ?? 0, score)
          return { ...prev, dictation: { ...prev.dictation, [lessonId]: best } }
        }),
      setBuildScore: (lessonId, score) =>
        setProgress((prev) => {
          const best = Math.max(prev.building?.[lessonId] ?? 0, score)
          return { ...prev, building: { ...prev.building, [lessonId]: best } }
        }),
      setTranslationScore: (lessonId, score) =>
        setProgress((prev) => {
          const best = Math.max(prev.translation?.[lessonId] ?? 0, score)
          return { ...prev, translation: { ...prev.translation, [lessonId]: best } }
        }),
      setParticleScore: (lessonId, score) =>
        setProgress((prev) => {
          const best = Math.max(prev.particles?.[lessonId] ?? 0, score)
          return { ...prev, particles: { ...prev.particles, [lessonId]: best } }
        }),
      setCompositionScore: (lessonId, score) =>
        setProgress((prev) => {
          const best = Math.max(prev.compositions?.[lessonId] ?? 0, score)
          return { ...prev, compositions: { ...prev.compositions, [lessonId]: best } }
        }),
      setTestScore: (unitKey, score) =>
        setProgress((prev) => {
          const best = Math.max(prev.tests?.[unitKey] ?? 0, score)
          return { ...prev, tests: { ...prev.tests, [unitKey]: best } }
        }),
      getKanji: (c) => progress.kanji?.[c] ?? {},
      kanjiDue: Object.keys(progress.kanji ?? {}).filter((c) => isDue(progress.kanji![c], t)),
      recordKanji: (c, correct) =>
        setProgress((prev) => {
          const p = prev.kanji?.[c] ?? {}
          const d = today()
          const count = prev.daily?.date === d ? prev.daily.count : 0
          return {
            ...prev,
            kanji: {
              ...prev.kanji,
              [c]: {
                ...p,
                ...(correct ? { correct: (p.correct ?? 0) + 1 } : { wrong: (p.wrong ?? 0) + 1 }),
                srs: nextSrs(p.srs, correct),
              },
            },
            studyDays: prev.studyDays.includes(d) ? prev.studyDays : [...prev.studyDays, d].slice(-400),
            daily: { date: d, count: count + 1 },
            dayLog: bumpLog(prev.dayLog, d),
          }
        }),
      recordAnswer: (id, correct) => {
        update(id, (p) => ({
          ...p,
          ...(correct ? { correct: (p.correct ?? 0) + 1 } : { wrong: (p.wrong ?? 0) + 1 }),
          srs: nextSrs(p.srs, correct),
        }))
        setProgress((prev) => {
          const t = today()
          const count = prev.daily?.date === t ? prev.daily.count : 0
          return { ...prev, daily: { date: t, count: count + 1 }, dayLog: bumpLog(prev.dayLog, t) }
        })
      },
      recordSkills: (scope, results) =>
        setProgress((prev) => {
          if (!results.length) return prev
          const d = today()
          const skills: Record<string, SkillStat> = { ...prev.skills }
          for (const r of results) {
            const k = `${scope}:${r.type}`
            const s = skills[k] ?? { ok: 0, total: 0 }
            skills[k] = {
              ok: s.ok + (r.ok ? 1 : 0),
              total: s.total + 1,
              recent: [...(s.recent ?? []), r.ok ? 1 : 0].slice(-20),
              last: d,
            }
          }
          return {
            ...prev,
            skills,
            studyDays: prev.studyDays.includes(d) ? prev.studyDays : [...prev.studyDays, d].slice(-400),
          }
        }),
      resetProgress: () => setProgress(EMPTY),
      replaceProgress: (p, merge = false) => setProgress((prev) => (merge ? mergeProgress(prev, p) : p)),
    }
  }, [progress, update, setProgress])

  return (
    <ProgressContext.Provider value={value}>
      <CloudProvider progress={progress} setProgress={setProgress}>
        {children}
      </CloudProvider>
    </ProgressContext.Provider>
  )
}

// eslint-disable-next-line react/only-export-components
export function useProgress() {
  const ctx = useContext(ProgressContext)
  if (!ctx) throw new Error('useProgress phải được dùng trong ProgressProvider')
  return ctx
}
