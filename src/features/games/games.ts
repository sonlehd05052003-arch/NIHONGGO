import { optionMeaning, shuffle } from '@/services/vocabularyService'
import type { VocabularyItem } from '@/types'

export type GameId = 'fish' | 'rain' | 'cards' | 'tf'

export interface GameMeta {
  id: GameId
  title: string
  desc: string
  /** Nền nhạt và màu chữ đậm của thẻ trò chơi */
  bg: string
  fg: string
  /** Kỷ lục càng thấp càng tốt (Lật thẻ: số lượt) */
  lowerBetter?: boolean
  unit: string
  /** Số từ tối thiểu cần có trong bộ */
  minWords: number
}

export const GAMES: GameMeta[] = [
  { id: 'fish', title: 'Tama câu cá', desc: 'Cá bơi mang chữ. Thả câu đúng con cá có nghĩa Tama đang hỏi.', bg: '#DFF1FA', fg: '#1D6E99', unit: 'con cá', minWords: 4 },
  { id: 'rain', title: 'Mưa kana', desc: 'Chữ rơi từ trên xuống, gõ romaji trước khi chạm đất.', bg: '#E9EBF7', fg: '#2F3E8F', unit: 'chữ', minWords: 0 },
  { id: 'cards', title: 'Lật thẻ trí nhớ', desc: 'Lật hai thẻ: từ tiếng Nhật và nghĩa của nó. Càng ít lượt càng giỏi.', bg: '#E2F4EA', fg: '#1F7A50', lowerBetter: true, unit: 'lượt', minWords: 6 },
  { id: 'tf', title: 'Đúng hay sai 60 giây', desc: 'Từ và nghĩa hiện ra. Bấm Đúng / Sai thật nhanh trong 60 giây.', bg: '#FFF1D6', fg: '#8A5A00', unit: 'câu đúng', minWords: 4 },
]

export const gameMeta = (id: GameId) => GAMES.find((g) => g.id === id)!

export const BEST_KEY = 'nihongo_game_best'
export type Bests = Partial<Record<GameId, number>>

export const isBetter = (id: GameId, score: number, best: number | undefined) =>
  best === undefined ? true : gameMeta(id).lowerBetter ? score < best : score > best

export const bestText = (id: GameId, best: number | undefined) =>
  best === undefined ? '—' : id === 'cards' ? `${best} lượt` : String(best)

export interface GameResult {
  game: GameId
  score: number
  /** Từ trả lời sai (đã đưa vào Ôn tập) */
  wrong: VocabularyItem[]
  /** Mưa kana: chữ để rơi xuống đất */
  missed?: string[]
  /** Dòng phụ dưới điểm, vd. "trong 42 giây" */
  note?: string
}

export interface GameProps {
  words: VocabularyItem[]
  onEnd: (r: Omit<GameResult, 'game'>) => void
  onExit: () => void
}

/** XP thưởng sau ván (giới hạn để chơi không lấn át học) */
export function gameXp(id: GameId, score: number, pairs = 6) {
  const raw = id === 'cards' ? Math.max(10, 40 - (score - pairs) * 2) : id === 'fish' ? score * 3 : score * 2
  return Math.max(0, Math.min(80, raw))
}

/** Nghĩa ngắn để hỏi trong trò chơi: bỏ mọi phần trong ngoặc */
export const shortMeaning = (w: VocabularyItem) =>
  optionMeaning(w).replace(/\s*[（(][^）)]*[）)]/g, '').trim() || optionMeaning(w)

/** Lấy n từ có nghĩa (rút gọn) khác nhau, không lấy từ trong `avoid` */
export function pickDistinct(words: VocabularyItem[], n: number, avoid: VocabularyItem[] = []): VocabularyItem[] {
  const seen = new Set(avoid.map(shortMeaning))
  const ids = new Set(avoid.map((w) => w.id))
  const out: VocabularyItem[] = []
  for (const w of shuffle(words)) {
    const m = shortMeaning(w)
    if (ids.has(w.id) || seen.has(m)) continue
    seen.add(m)
    out.push(w)
    if (out.length === n) break
  }
  return out
}

export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`

/** Hình minh hoạ thẻ trò chơi (theo bản thiết kế) */
export const GAME_ART: Record<GameId, string> = {
  fish: `<svg viewBox="0 0 240 120" width="100%" height="120" aria-hidden="true"><path d="M0 70 Q30 60 60 70 T120 70 T180 70 T240 70 V120 H0z" fill="#9FD6EE"/><g transform="translate(40 82)"><ellipse rx="26" ry="14" fill="#F27985"/><path d="M22 0 l16 -12 v24z" fill="#F27985"/><circle cx="-12" cy="-3" r="3" fill="#23202E"/><text x="2" y="5" font-size="13" text-anchor="middle" font-family="Noto Sans JP" font-weight="700" fill="#fff">肉</text></g><g transform="translate(150 96)"><ellipse rx="26" ry="14" fill="#F5B700"/><path d="M22 0 l16 -12 v24z" fill="#F5B700"/><circle cx="-12" cy="-3" r="3" fill="#23202E"/><text x="2" y="5" font-size="13" text-anchor="middle" font-family="Noto Sans JP" font-weight="700" fill="#3D2E00">魚</text></g><path d="M200 0 V50" stroke="#23202E" stroke-width="2"/><path d="M200 50 q0 10 -8 8" stroke="#23202E" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`,
  rain: `<svg viewBox="0 0 240 120" width="100%" height="120" aria-hidden="true">${(
    [
      ['か', 30, 20],
      ['す', 100, 50],
      ['ね', 170, 10],
      ['ろ', 210, 70],
      ['み', 60, 85],
    ] as const
  )
    .map(
      ([c, x, y]) =>
        `<g transform="translate(${x} ${y})"><rect x="-17" y="-17" width="34" height="34" rx="9" fill="#fff" stroke="#2F3E8F" stroke-width="2"/><text y="7" font-size="20" text-anchor="middle" font-family="Noto Sans JP" font-weight="700" fill="#2F3E8F">${c}</text></g>`,
    )
    .join('')}<rect x="0" y="112" width="240" height="8" rx="4" fill="#2F3E8F" opacity=".3"/></svg>`,
  cards: `<svg viewBox="0 0 240 120" width="100%" height="120" aria-hidden="true">${(
    [
      [20, '魚', 1],
      [80, '', 0],
      [140, 'cá', 1],
      [190, '', 0],
    ] as const
  )
    .map(
      ([x, t, o], i) =>
        `<g transform="translate(${x} ${i % 2 ? 22 : 14}) rotate(${i % 2 ? 5 : -4})"><rect width="48" height="66" rx="10" fill="${o ? '#fff' : '#2E9E6A'}" stroke="#1F7A50" stroke-width="2"/>${
          t
            ? `<text x="24" y="42" font-size="${t.length > 1 ? 16 : 24}" text-anchor="middle" font-family="Noto Sans JP,Be Vietnam Pro" font-weight="700" fill="#1F7A50">${t}</text>`
            : '<circle cx="24" cy="33" r="8" fill="#BFE6D0"/>'
        }</g>`,
    )
    .join('')}</svg>`,
  tf: `<svg viewBox="0 0 240 120" width="100%" height="120" aria-hidden="true"><circle cx="120" cy="60" r="44" fill="#fff" stroke="#F5B700" stroke-width="8"/><path d="M120 16 A44 44 0 1 1 82 82" fill="none" stroke="#B98900" stroke-width="8" stroke-linecap="round"/><text x="120" y="70" font-size="30" text-anchor="middle" font-family="Baloo 2" font-weight="800" fill="#3D2E00">42</text><g transform="translate(36 60)"><circle r="20" fill="#2E9E6A"/><path d="M-8 0 l5 6 l11 -12" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/></g><g transform="translate(204 60)"><circle r="20" fill="#E63946"/><path d="M-7 -7 l14 14 M7 -7 l-14 14" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g></svg>`,
}
