export type ThemeMode = 'light' | 'dark'

export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'

export type WordCategory = 'Danh từ' | 'Động từ' | 'Tính từ い' | 'Tính từ な' | 'Từ khác'

export interface VocabularyItem {
  id: string
  /** Có thể rỗng nếu từ thường viết bằng kana */
  kanji: string
  /** Nhiều cách đọc được ngăn bởi "、" */
  kana: string
  romaji: string
  meaningVi: string
  level: JlptLevel
  category: WordCategory
  image?: WordImage
  example?: {
    japanese: string
    vietnamese: string
  }
}

export interface WordImage {
  src: string
  /** Chỉ ảnh Wikimedia Commons mới có: trang mô tả, tác giả, giấy phép */
  page?: string
  credit?: string
  license?: string
}

export interface WordProgress {
  known?: boolean
  starred?: boolean
  correct?: number
  wrong?: number
  /** Lịch ôn ngắt quãng (Leitner): hộp càng cao thì càng lâu mới phải ôn lại */
  srs?: SrsState
}

export interface SrsState {
  box: number
  /** Ngày đến hạn ôn, dạng YYYY-MM-DD */
  due: string
}

export interface ProgressState {
  words: Record<string, WordProgress>
  /** Các ngày có học, dạng YYYY-MM-DD */
  studyDays: string[]
  xp?: number
  /** Số lượt ôn trong ngày, để tính mục tiêu hằng ngày */
  daily?: { date: string; count: number }
  /** Số lượt ôn từng ngày (giữ ~120 ngày gần nhất), để vẽ lịch học đậm / nhạt */
  dayLog?: Record<string, number>
  /** Điểm cao nhất phần đọc hiểu của từng bài (0..1) */
  readings?: Record<string, number>
  /** Điểm cao nhất phần viết câu của từng bài (0..1) */
  writing?: Record<string, number>
  /** Điểm cao nhất phần nghe chép chính tả của từng bài (0..1) */
  dictation?: Record<string, number>
  /** Điểm cao nhất phần ghép câu (sắp xếp thẻ từ) của từng bài (0..1) */
  building?: Record<string, number>
  /** Điểm cao nhất phần dịch đoạn văn của từng bài (0..1) */
  translation?: Record<string, number>
  /** Điểm cao nhất phần điền trợ từ của từng bài (0..1) */
  particles?: Record<string, number>
  /** Tỉ lệ tiêu chí đạt cao nhất của bài viết đoạn văn từng bài (0..1) */
  compositions?: Record<string, number>
  /** Điểm cao nhất bài kiểm tra của từng chủ đề (khoá u1, u2…; 0..1) */
  tests?: Record<string, number>
  /** Tiến độ từng chữ Hán (khoá là chữ), cùng dạng với từ vựng: đúng/sai, lịch ôn */
  kanji?: Record<string, WordProgress>
  /** Kết quả từng dạng câu JLPT (khoá "u1:grammar", "mock:read"…), gồm cả kiểm tra lẫn luyện tập */
  skills?: Record<string, SkillStat>
}

export interface SkillStat {
  ok: number
  total: number
  /** Kết quả gần nhất (1 đúng / 0 sai), tối đa 20, cũ trước mới sau */
  recent?: number[]
  /** Ngày làm gần nhất, dạng YYYY-MM-DD */
  last?: string
}

export interface Lesson {
  id: string
  unit: string
  title: string
  words: string[]
}

export interface WordExample {
  /** Câu ví dụ, kanji có furigana dạng {漢字|かな} */
  jp: string
  vi: string
  tip: string
}

export interface ReadingQuestion {
  /** Câu hỏi tiếng Việt (dùng làm bản dịch khi có bản tiếng Nhật) */
  q: string
  options: string[]
  answer: number
  /** Câu hỏi tiếng Nhật (có furigana) */
  jp?: string
  /** Phương án tiếng Nhật, cùng thứ tự với `options` */
  optionsJp?: string[]
}

export interface GlossaryItem {
  /** Từ (dạng từ điển, có furigana) */
  jp: string
  vi: string
}

export interface Reading {
  title: string
  titleVi: string
  lines: { jp: string; vi: string }[]
  questions: ReadingQuestion[]
  /** Từ mới trong đoạn văn (không thuộc từ vựng của bài) */
  glossary?: GlossaryItem[]
}

export interface GrammarPoint {
  /** Mẫu ngữ pháp, vd. "N1 は N2 です" */
  pattern: string
  meaning: string
  structure?: string
  explain: string
  note?: string
  examples: { jp: string; vi: string }[]
}

export interface WritingExercise {
  /** jv = Nhật → Việt, vj = Việt → Nhật */
  dir: 'jv' | 'vj'
  /** Câu tiếng Nhật (có furigana dạng {漢字|かな}) — đề bài (jv) hoặc đáp án (vj) */
  jp: string
  /** Câu tiếng Việt — đáp án (jv) hoặc đề bài (vj) */
  vi: string
  /** Các cách dịch tiếng Việt khác cũng đúng */
  acceptVi?: string[]
  /** Các đáp án tiếng Nhật khác cũng đúng (không furigana) */
  acceptJp?: string[]
  hint?: string
  /** Độ khó của câu luyện thêm: 1 câu ngắn, 2 câu dài hơn, 3 ghép với kiến thức bài trước */
  level?: 1 | 2 | 3
}

/** Câu điền trợ từ: chỗ trống viết [trợ từ đúng] trong `jp` */
export interface ParticleItem {
  jp: string
  vi: string
  options: string[]
  explain: string
}

/** Tiêu chí máy kiểm tra được trong bài viết: có một trong `any` / có đủ `all` */
export interface CompositionCheck {
  label: string
  any?: string[]
  all?: string[]
}

export interface Composition {
  topic: string
  task: string
  minSentences: number
  frame: string[]
  checks: CompositionCheck[]
  model: { jp: string; vi: string }[]
  tips?: string[]
}

/** Luyện viết mở rộng của một bài */
export interface LessonPractice {
  sentences: WritingExercise[]
  particles: ParticleItem[]
  composition: Composition
}

export interface LessonGrammar {
  points: GrammarPoint[]
  exercises: WritingExercise[]
}

export interface StudyContent {
  examples: Record<string, WordExample>
  readings: Record<string, Reading>
  grammar?: Record<string, LessonGrammar>
  practice?: Record<string, LessonPractice>
}

export type StudyMode = 'flashcard' | 'quiz' | 'typing' | 'match' | 'listen'
export type DeckFilter = 'all' | 'learned' | 'unknown' | 'starred' | 'hard'
export type QuizDirection = 'jp-vi' | 'vi-jp' | 'mixed'

export interface StudySettings {
  categories: WordCategory[]
  filter: DeckFilter
  count: number // 0 = tất cả
  direction: QuizDirection
}
