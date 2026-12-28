import React from 'react'
import { Layers, ListChecks, Keyboard, Puzzle, Headphones } from 'lucide-react'
import type { DeckFilter, QuizDirection, StudyMode } from '@/types'

/** Các lựa chọn của Tự luyện — dùng chung cho trang chọn và hộp Cài đặt trong lượt học */
export const MODES: { id: StudyMode; label: string; desc: string; icon: React.ReactNode; tone: string }[] = [
  { id: 'flashcard', label: 'Thẻ ghi nhớ', desc: 'Lật thẻ, tự kiểm tra nhớ / chưa nhớ', icon: <Layers size={24} />, tone: 'red' },
  { id: 'quiz', label: 'Trắc nghiệm', desc: 'Chọn 1 trong 4 đáp án', icon: <ListChecks size={24} />, tone: 'indigo' },
  { id: 'typing', label: 'Gõ đáp án', desc: 'Gõ nghĩa tiếng Việt hoặc gõ kana / romaji', icon: <Keyboard size={24} />, tone: 'green' },
  { id: 'match', label: 'Ghép thẻ', desc: 'Ghép từ với nghĩa nhanh nhất có thể', icon: <Puzzle size={24} />, tone: 'gold' },
  { id: 'listen', label: 'Ôn bằng tai', desc: 'Nhắm mắt nghe, tự nhớ nghĩa trong khoảng dừng', icon: <Headphones size={24} />, tone: 'purple' },
]

export const FILTERS: { id: DeckFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'learned', label: 'Đã học' },
  { id: 'unknown', label: 'Chưa thuộc' },
  { id: 'starred', label: 'Đã gắn sao' },
  { id: 'hard', label: 'Hay sai' },
]

export const COUNTS = [10, 20, 50, 0]

export const DIRECTIONS: { id: QuizDirection; label: string }[] = [
  { id: 'jp-vi', label: 'Nhật → Việt' },
  { id: 'vi-jp', label: 'Việt → Nhật' },
  { id: 'mixed', label: 'Trộn lẫn' },
]

/** Ôn bằng tai: tối đa số từ mỗi lượt (~15 phút) để file âm thanh ghép trên máy không quá nặng */
export const LISTEN_MAX = 50

/** Đã bấm chọn bộ lọc lần nào chưa (chưa thì app được tự chọn "Đã học" khi đủ từ) */
export const FILTER_CHOSEN_KEY = 'nihongo_study_filter_chosen'

/** Chế độ có hỏi theo chiều Nhật → Việt / Việt → Nhật */
export const hasDirection = (m: StudyMode) => m === 'quiz' || m === 'typing'

/** Số cột khi xếp nút thành lưới trên điện thoại (xem .chip-grid trong StudyPage.css) */
export const cols = (n: number) => ({ '--cols': n }) as React.CSSProperties
