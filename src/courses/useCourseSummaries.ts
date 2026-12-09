// Tóm tắt tiến độ từng khoá (cho danh mục khoá + menu chọn khoá).
// Bài học của khoá khác được tải lười; tiến độ từ dùng chung nên tính được cho mọi khoá.
import { useEffect, useMemo, useState } from 'react'
import { COURSES, isPlayable } from '@/courses/registry'
import { loadCourseFile } from '@/services/course'
import { lessonStats } from '@/services/lessons'
import { useProgress } from '@/hooks/useProgress'
import type { Lesson } from '@/types'

export interface CourseSummary {
  lessons: number
  units: number
  words: number
  done: number
  /** Bài học tiếp (bài đầu tiên chưa xong) */
  next?: { index: number; title: string }
}

let lessonsCache: Promise<Record<string, Lesson[]>> | null = null
const loadAllLessons = () =>
  (lessonsCache ??= Promise.all(
    COURSES.filter(isPlayable).map(async (c) => [c.id, await loadCourseFile<Lesson[]>(c.id, 'lessons')] as const),
  ).then(Object.fromEntries))

export function useCourseSummaries(): Record<string, CourseSummary> | null {
  const { get } = useProgress()
  const [all, setAll] = useState<Record<string, Lesson[]> | null>(null)

  useEffect(() => {
    let alive = true
    loadAllLessons().then((v) => alive && setAll(v))
    return () => {
      alive = false
    }
  }, [])

  return useMemo(() => {
    if (!all) return null
    const out: Record<string, CourseSummary> = {}
    for (const [id, lessons] of Object.entries(all)) {
      const doneFlags = lessons.map((l) => lessonStats(l, get).done)
      const nextIdx = doneFlags.findIndex((d) => !d)
      out[id] = {
        lessons: lessons.length,
        units: new Set(lessons.map((l) => l.unit)).size,
        words: new Set(lessons.flatMap((l) => l.words)).size,
        done: doneFlags.filter(Boolean).length,
        next: nextIdx >= 0 ? { index: nextIdx, title: lessons[nextIdx].title } : undefined,
      }
    }
    return out
  }, [all, get])
}
