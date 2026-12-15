// Khoá học đang chọn. Dữ liệu từng khoá nằm ở src/data/courses/<id>/ và chỉ tải khoá đang học:
// từ vựng + bài học nạp trước khi dựng app (main.tsx gọi initCourse), nội dung / chữ Hán / đề thi tải lười.
// Đổi khoá thì lưu lựa chọn rồi tải lại trang để mọi dữ liệu nạp lại theo khoá mới.
import { COURSES, DEFAULT_COURSE_ID, courseById, isPlayable, type CourseDef } from '@/courses/registry'

const STORAGE_KEY = 'nihongo_course'
/** Khoá cũ trước khi có danh mục khoá ('N5' | 'N4') */
const LEGACY_KEY = 'nihongo_level'

function readCourseId(): string {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    const c = typeof v === 'string' ? courseById(v) : undefined
    if (c && isPlayable(c)) return c.id
    const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? 'null')
    if (legacy === 'N4') return 'n4'
  } catch {
    /* bỏ qua */
  }
  return DEFAULT_COURSE_ID
}

export const COURSE: CourseDef = courseById(readCourseId()) ?? COURSES[0]
/** Nhãn cấp độ của khoá đang học (N5, N4…) */
export const LEVEL = COURSE.badge

// ---------------------------------------------------------------------------
// Dữ liệu khoá: src/data/courses/<id>/<tên>.json, mỗi file một chunk tải khi cần
// ---------------------------------------------------------------------------
export type CourseFile = 'vocab' | 'lessons' | 'content' | 'jlpt' | 'kanji'

const FILES = import.meta.glob<{ default: unknown }>('../data/courses/*/*.json')

export async function loadCourseFile<T>(courseId: string, name: CourseFile): Promise<T> {
  const load = FILES[`../data/courses/${courseId}/${name}.json`]
  if (!load) throw new Error(`Thiếu dữ liệu khoá ${courseId}: ${name}.json`)
  return (await load()).default as T
}

/** Tải lười một file của khoá đang học (nạp một lần) */
const cache = new Map<CourseFile, Promise<unknown>>()
export const loadActiveFile = <T>(name: CourseFile) => {
  if (!cache.has(name)) cache.set(name, loadCourseFile<T>(COURSE.id, name))
  return cache.get(name) as Promise<T>
}

let vocabRaw: unknown[] | null = null
let lessonsRaw: unknown[] | null = null

/** Nạp từ vựng + bài học của khoá đang học. Phải xong trước khi import các service dùng dữ liệu. */
export async function initCourse() {
  ;[vocabRaw, lessonsRaw] = await Promise.all([
    loadActiveFile<unknown[]>('vocab'),
    loadActiveFile<unknown[]>('lessons'),
  ])
}

export function courseVocab<T>(): T[] {
  if (!vocabRaw) throw new Error('Chưa gọi initCourse()')
  return vocabRaw as T[]
}

export function courseLessons<T>(): T[] {
  if (!lessonsRaw) throw new Error('Chưa gọi initCourse()')
  return lessonsRaw as T[]
}

let vocabIds: Set<string> | null = null
/** Từ có thuộc khoá đang học không */
export const inCourse = (wordId: string) =>
  (vocabIds ??= new Set(courseVocab<{ id: string }>().map((w) => w.id))).has(wordId)

// ---------------------------------------------------------------------------
// Khoá tiến độ bài kiểm tra / dạng câu: N5 giữ nguyên (u1, mock) để không mất dữ liệu cũ
// ---------------------------------------------------------------------------
const SCOPE_PREFIXES = COURSES.map((c) => c.scopePrefix).filter(Boolean)
export const scopeKey = (course: CourseDef, key: string) => `${course.scopePrefix}${key}`
export const unitKey = (unitIndex: number) => scopeKey(COURSE, `u${unitIndex + 1}`)
export const MOCK_KEY = scopeKey(COURSE, 'mock')
/** Khoá (bài kiểm tra / dạng câu) có thuộc khoá học đang chọn không */
export const inCourseScope = (key: string) =>
  COURSE.scopePrefix ? key.startsWith(COURSE.scopePrefix) : !SCOPE_PREFIXES.some((p) => key.startsWith(p))

/** Người học đã chọn khoá lần nào chưa (chưa thì mở app vào trang Giáo trình để chọn khoá) */
export const hasChosenCourse = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null || localStorage.getItem(LEGACY_KEY) !== null
  } catch {
    return false
  }
}

/** Vừa bấm "Bắt đầu học" một khoá mới (trước khi tải lại trang): mở thẳng Bài 1 */
const START_FIRST_LESSON_KEY = 'nihongo_start_first_lesson'
export function takeStartFirstLesson() {
  try {
    const v = sessionStorage.getItem(START_FIRST_LESSON_KEY) !== null
    sessionStorage.removeItem(START_FIRST_LESSON_KEY)
    return v
  } catch {
    return false
  }
}

/**
 * Chọn khoá để học. Khoá đang học: chỉ ghi nhận lựa chọn (trả về true để mở trang đích luôn).
 * Khoá khác: lưu rồi tải lại trang để nạp dữ liệu khoá mới, sau đó mở trang đích
 * (Tổng quan, hoặc tab Giáo trình — đã chọn khoá thì tab này mở thẳng lộ trình).
 */
export function chooseCourse(id: string, dest: 'home' | 'roadmap' | 'start' = 'home'): boolean {
  const target = courseById(id)
  if (!target || !isPlayable(target)) return false
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(id))
    localStorage.removeItem(LEGACY_KEY)
  } catch {
    /* bỏ qua */
  }
  if (id === COURSE.id) return true
  try {
    localStorage.removeItem('nihongo_course_view')
    localStorage.setItem('nihongo_tab', JSON.stringify(dest === 'home' ? 'home' : 'lessons'))
    // Trang đang mở (bài học, bài kiểm tra…) thuộc khoá cũ: bỏ đi
    localStorage.removeItem('nihongo_open_lesson')
    if (dest === 'start') sessionStorage.setItem(START_FIRST_LESSON_KEY, '1')
    sessionStorage.removeItem('nihongo_open_exam')
    sessionStorage.removeItem('nihongo_review_open')
    sessionStorage.removeItem('nihongo_review_kanji')
  } catch {
    /* bỏ qua */
  }
  location.reload()
  return false
}
