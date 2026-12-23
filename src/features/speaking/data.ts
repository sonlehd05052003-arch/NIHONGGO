import INDEX from '@/data/speaking/index.json'
import type { SpeakingTopic, SpeakingVideo, SpeakingVideoMeta } from '@/types'

export const VIDEOS = INDEX as SpeakingVideoMeta[]

/** short: tên gọn cho ô chủ đề trên điện thoại */
export const TOPICS: { id: SpeakingTopic; label: string; short?: string }[] = [
  { id: 'hang-ngay', label: 'Hằng ngày' },
  { id: 'cong-so', label: 'Công sở' },
  { id: 'nha-xuong', label: 'Nhà xưởng' },
  { id: 'phong-van', label: 'Phỏng vấn' },
  { id: 'combini-nha-hang', label: 'Combini & nhà hàng', short: 'Combini' },
  { id: 'truong-hoc', label: 'Trường học' },
]

/** Mỗi video một file JSON, tải khi mở để không làm nặng app */
const FILES = import.meta.glob<{ default: SpeakingVideo }>(['/src/data/speaking/*.json', '!/src/data/speaking/index.json'])

export async function loadVideo(id: string): Promise<SpeakingVideo | null> {
  const key = Object.keys(FILES).find((k) => k.endsWith(`/${id}.json`))
  if (!key) return null
  return (await FILES[key]()).default
}

/* ---------- Tiến độ (localStorage) ---------- */

export interface VideoProgress {
  /** Điểm cao nhất của từng câu, khoá "hộiThoại.câu" (đánh số từ 0) */
  best: Record<string, number>
  conv: number
  line: number
  at: number
}
export type SpeakingProgress = Record<string, VideoProgress>

export const PROGRESS_KEY = 'nihongo_speaking'
/** Video đang mở (giữ khi tải lại trang) */
export const OPEN_KEY = 'nihongo_speaking_open'

export const lineKey = (conv: number, line: number) => `${conv}.${line}`

export function readProgress(): SpeakingProgress {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? '{}') as SpeakingProgress
  } catch {
    return {}
  }
}

export function saveProgress(p: SpeakingProgress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p))
  } catch {
    /* bỏ qua */
  }
}

/** Số câu đã nói hôm nay (đếm lượt chấm) */
const TODAY_KEY = 'nihongo_speaking_today'
const today = () => new Date().toISOString().slice(0, 10)
export function readToday(): number {
  try {
    const v = JSON.parse(localStorage.getItem(TODAY_KEY) ?? 'null') as { d: string; n: number } | null
    return v && v.d === today() ? v.n : 0
  } catch {
    return 0
  }
}
export function bumpToday() {
  try {
    localStorage.setItem(TODAY_KEY, JSON.stringify({ d: today(), n: readToday() + 1 }))
  } catch {
    /* bỏ qua */
  }
}

export const scoreTone = (s: number) => (s >= 80 ? 'g' : s >= 50 ? 'y' : 'r')
