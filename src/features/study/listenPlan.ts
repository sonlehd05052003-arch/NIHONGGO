import type { StudyContent, VocabularyItem, WordProgress } from '@/types'
import type { ListenSettings } from './listenSettings'

/* =========================================================================
 * Kịch bản Ôn bằng tai: mỗi từ đọc những gì, theo thứ tự nào, dừng bao lâu.
 * Dùng chung cho hai cách phát: file âm thanh tạo sẵn và giọng đọc của trình duyệt.
 * ========================================================================= */

export type Phase = 'prompt' | 'think' | 'answer' | 'example' | 'gap'
export const PHASE_ORDER: Phase[] = ['prompt', 'think', 'answer', 'example', 'gap']

/** Các đoạn âm thanh tạo sẵn của một từ (xem scripts/gen-audio.py) */
export type { ClipKind } from '@/services/clips'
import type { ClipKind } from '@/services/clips'

export type Step =
  | { say: string; lang: 'ja' | 'vi'; /** tốc độ so với tốc độ đã chọn */ speed: number; clip: ClipKind; phase: Phase }
  | { wait: number; phase: Phase }

export interface QueueItem {
  w: VocabularyItem
  /** Từ yếu được nghe lại ở cuối lượt */
  again: boolean
}

export interface Example {
  jp: string
  vi: string
}

/** Từ hay sai / đã gắn sao */
export const isWeak = (p: WordProgress) => !!p.starred || ((p.wrong ?? 0) > 0 && (p.wrong ?? 0) > (p.correct ?? 0) / 2)

/** Số từ yếu tối đa được nghe lại ở cuối lượt */
const MAX_AGAIN = 10

export function buildQueue(deck: VocabularyItem[], progressOf: (id: string) => WordProgress): QueueItem[] {
  const weak = deck.filter((w) => isWeak(progressOf(w.id))).slice(0, MAX_AGAIN)
  return [...deck.map((w) => ({ w, again: false })), ...weak.map((w) => ({ w, again: true }))]
}

/** Nghĩa để đọc: bỏ phần ghi chú trong ngoặc, đổi ";" / "/" thành dấu phẩy để giọng đọc ngắt nghỉ */
export const viSpeech = (s: string) =>
  s
    .replace(/\([^)]*\)/g, '')
    .replace(/\s*[;/]\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()

/** Cách đọc đầu tiên (một số từ có nhiều cách đọc ngăn bởi "、") */
export const jaWord = (w: VocabularyItem) => w.kana.split('、')[0]

export const exampleOf = (w: VocabularyItem, content: StudyContent | null): Example | undefined =>
  content?.examples[w.id] ?? (w.example && { jp: w.example.japanese, vi: w.example.vietnamese })

/**
 * Các bước của một từ.
 * `exJpSpeech`: câu ví dụ dạng để giọng máy đọc (giọng trình duyệt cần kana; file tạo sẵn thì không dùng tới).
 * `hasVi`: có giọng tiếng Việt không — không có thì hiện nghĩa trên màn hình một lúc thay cho đọc.
 */
export function buildSteps(
  w: VocabularyItem,
  example: Example | undefined,
  exJpSpeech: string,
  settings: ListenSettings,
  hasVi: boolean,
): Step[] {
  const jpFirst = settings.direction === 'jp-vi'
  const jaPhase: Phase = jpFirst ? 'prompt' : 'answer'
  const viPhase: Phase = jpFirst ? 'answer' : 'prompt'
  const ja: Step[] = [
    { say: jaWord(w), lang: 'ja', speed: 1, clip: 'w', phase: jaPhase },
    { wait: 500, phase: jaPhase },
    { say: jaWord(w), lang: 'ja', speed: 0.8, clip: 'ws', phase: jaPhase },
  ]
  const vi: Step[] = hasVi
    ? [{ say: viSpeech(w.meaningVi), lang: 'vi', speed: 1, clip: 'm', phase: viPhase }]
    : [{ wait: 1800, phase: viPhase }]
  const think: Step = { wait: settings.pause * 1000, phase: 'think' }
  const out: Step[] = jpFirst ? [...ja, think, ...vi] : [...vi, think, ...ja]
  if (settings.example && example) {
    // Câu ví dụ đọc 2 lần (lần sau chậm hơn) rồi mới đọc nghĩa
    out.push(
      { wait: 700, phase: 'example' },
      { say: exJpSpeech, lang: 'ja', speed: 1, clip: 'e', phase: 'example' },
      { wait: 600, phase: 'example' },
      { say: exJpSpeech, lang: 'ja', speed: 0.85, clip: 'es', phase: 'example' },
    )
    if (hasVi) out.push({ wait: 400, phase: 'example' }, { say: example.vi, lang: 'vi', speed: 1, clip: 'ev', phase: 'example' })
    else out.push({ wait: 2000, phase: 'example' })
  }
  out.push({ wait: 1200, phase: 'gap' })
  return out
}

/** Bộ phát chung cho giao diện */
export interface ListenEngine {
  /** loading: đang chuẩn bị (progress 0..1); ready: phát được; unavailable: không dùng được cách phát này */
  status: 'loading' | 'ready' | 'unavailable'
  progress: number
  idx: number
  phase: Phase
  playing: boolean
  done: boolean
  setPlaying: (p: boolean | ((p: boolean) => boolean)) => void
  go: (delta: number) => void
}
