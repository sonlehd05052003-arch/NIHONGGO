/* =========================================================================
 * Đọc bằng file âm thanh tạo sẵn (giọng neural, scripts/gen-audio.py) thay cho
 * giọng máy của trình duyệt khi chữ cần đọc trùng với một từ / câu ví dụ đã có file.
 * Giọng máy có sẵn của Windows đọc trường âm (ー, おう…) rất khó nghe.
 * ========================================================================= */
import { courseVocab } from '@/services/course'
import type { StudyContent } from '@/types'

export type AudioManifest = Record<string, string>
export type ClipKind = 'w' | 'ws' | 'm' | 'e' | 'es' | 'ev'

let manifestPromise: Promise<AudioManifest> | null = null
/** Danh sách từ đã có file âm thanh (src/data/audio.json, tải lười) */
export const loadAudioManifest = () =>
  (manifestPromise ??= import('@/data/audio.json').then((m) => m.default as AudioManifest).catch((): AudioManifest => ({})))

export const clipUrl = (id: string, kind: ClipKind, ver: string) =>
  `${import.meta.env.BASE_URL}audio/${id}.${kind}.mp3?v=${ver}`

/** Chữ tiếng Nhật (bỏ khoảng trắng, dấu câu cuối) → mã từ */
const key = (s: string) => s.replace(/[\s　]/g, '').replace(/[。．.！!？?]+$/, '')

let manifest: AudioManifest | null = null
let words: Map<string, string> | null = null
let examples: Map<string, string> | null = null
let started = false
let examplesStarted = false

/** Nạp danh sách file + bảng tra từ vựng (nhẹ; gọi sớm để lần bấm nghe đầu tiên đã có file) */
export function prepareClips() {
  if (started) return
  started = true
  loadAudioManifest().then((m) => {
    if (!Object.keys(m).length) return
    const map = new Map<string, string>()
    for (const w of courseVocab<{ id: string; kana: string }>()) {
      const k = key(w.kana.split('、')[0])
      if (m[w.id] && !map.has(k)) map.set(k, w.id)
    }
    words = map
    manifest = m
  })
}

/** Bảng tra câu ví dụ: nằm trong content.json (nặng) → chỉ tải khi đã có người bấm nghe */
function prepareExamples(m: AudioManifest) {
  if (examplesStarted) return
  examplesStarted = true
  // Import động để tránh vòng import với lessons.ts (lessons.ts dùng vocabularyService)
  import('@/services/lessons')
    .then(({ loadContent, rubySpeech }) =>
      loadContent().then((c: StudyContent) => {
        const ex = new Map<string, string>()
        for (const [id, e] of Object.entries(c.examples ?? {})) if (m[id]) ex.set(key(rubySpeech(e.jp)), id)
        examples = ex
      }),
    )
    .catch(() => {})
}

let player: HTMLAudioElement | null = null

export function stopClip() {
  if (player && !player.paused) player.pause()
}

/**
 * Phát file nếu `text` (dạng giọng máy đọc: kana / rubySpeech) là một từ hoặc câu ví dụ đã có file.
 * `rate`: tốc độ như giọng máy (0.9 = thường). Trả về false nếu không có file → dùng giọng máy.
 * `onFail`: file không phát được (mất mạng…) → đọc bằng giọng máy.
 */
export function playClipFor(text: string, rate: number, onFail: () => void): boolean {
  prepareClips()
  if (!manifest) return false
  prepareExamples(manifest)
  const k = key(text)
  let id = words?.get(k)
  let kind: ClipKind = 'w'
  if (!id) {
    id = examples?.get(k)
    kind = 'e'
  }
  if (!id) return false
  // Đọc chậm hẳn (nghe chép) → dùng bản đọc chậm có sẵn
  const slow = rate <= 0.7
  const clip: ClipKind = slow ? (kind === 'w' ? 'ws' : 'es') : kind
  const playbackRate = slow ? Math.max(0.5, rate / 0.68) : Math.min(1.5, Math.max(0.7, rate / 0.9))

  player ??= new Audio()
  const a = player
  a.pause()
  a.src = clipUrl(id, clip, manifest[id])
  a.playbackRate = playbackRate
  let failed = false
  const fail = () => {
    if (failed || player !== a || !a.src.includes(`/${id}.${clip}.`)) return
    failed = true
    onFail()
  }
  a.onerror = fail
  a.play().catch((e: unknown) => {
    // Bị lần phát sau ngắt thì bỏ qua; lỗi thật (không tải được, không được phép phát) → giọng máy
    if (!(e instanceof DOMException && e.name === 'AbortError')) fail()
  })
  return true
}
