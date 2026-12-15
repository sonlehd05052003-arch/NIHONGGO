import React from 'react'
import type { QuizDirection, StudyMode, VocabularyItem } from '@/types'
import { FlashcardMode } from './FlashcardMode'
import { QuizMode } from './QuizMode'
import { TypingMode } from './TypingMode'
import { MatchMode } from './MatchMode'
import { ListenMode } from './ListenMode'
import type { ModeProps } from './shared'
import './StudyPage.css'

export interface Session {
  mode: StudyMode
  deck: VocabularyItem[]
  /** Bộ ban đầu của lượt học; giữ nguyên khi "Học lại từ sai" để "Làm lại cả bộ" vẫn làm đủ bộ */
  fullDeck?: VocabularyItem[]
  key: number
}

/** Chạy một lượt học với chế độ + bộ thẻ cho trước (dùng chung cho Luyện tập, Bài học và Ôn tập) */
export const StudySession: React.FC<{
  session: Session
  direction: QuizDirection
  onExit: () => void
  /** deck: bộ của lượt mới; fullDeck: bộ ban đầu, cần lưu vào Session mới */
  onRestart: (deck: VocabularyItem[], fullDeck: VocabularyItem[]) => void
  /** Ôn bằng tai xong → kiểm tra nhanh bộ vừa nghe bằng trắc nghiệm */
  onQuiz?: (deck: VocabularyItem[]) => void
}> = ({ session, direction, onExit, onRestart, onQuiz }) => {
  const fullDeck = session.fullDeck ?? session.deck
  const common: ModeProps = {
    deck: session.deck,
    fullDeck,
    onExit,
    onRestart: (deck) => onRestart(deck, fullDeck),
  }
  const k = session.key
  return (
    <div className="study-container study-session">
      {session.mode === 'flashcard' && <FlashcardMode key={k} {...common} />}
      {session.mode === 'quiz' && <QuizMode key={k} {...common} direction={direction} />}
      {session.mode === 'typing' && <TypingMode key={k} {...common} direction={direction} />}
      {session.mode === 'match' && <MatchMode key={k} {...common} />}
      {session.mode === 'listen' && <ListenMode key={k} deck={session.deck} onExit={onExit} onRestart={common.onRestart} onQuiz={onQuiz} />}
    </div>
  )
}
