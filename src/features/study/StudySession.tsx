import React, { useMemo, useRef, useState } from 'react'
import type { QuizDirection, StudyMode, VocabularyItem } from '@/types'
import { FlashcardMode } from './FlashcardMode'
import { QuizMode } from './QuizMode'
import { TypingMode } from './TypingMode'
import { MatchMode } from './MatchMode'
import { ListenMode } from './ListenMode'
import type { ModeProps } from './shared'
import { SessionSettingsContext, SessionSettingsDialog, type SessionChoice } from './SessionSettings'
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
  /**
   * Có thì hiện nút ⋮ Cài đặt trên thanh trên cùng: đổi cách luyện / chiều hỏi (và bộ từ nếu `deckSettings`)
   * mà không phải thoát ra. `remaining`: các từ chưa học của lượt này, để đổi cách luyện thì học tiếp
   * (đổi chiều hỏi thì chỉ cần truyền direction mới vào, lượt đang chạy tự đổi tại chỗ).
   */
  onChangeSettings?: (v: SessionChoice, remaining: VocabularyItem[]) => void
  /** Cài đặt bộ từ hiện tại (chỉ Tự luyện) — có thì hộp Cài đặt cho chọn lại loại từ, nhóm từ, số từ */
  deckSettings?: SessionChoice['deck']
}> = ({ session, direction, onExit, onRestart, onQuiz, onChangeSettings, deckSettings }) => {
  const [settingsOpen, setSettingsOpen] = useState(false)
  /** Số từ đầu bộ đã làm xong (thanh trên cùng báo lên) */
  const done = useRef({ key: session.key, n: 0 })
  const ctx = useMemo(
    () =>
      onChangeSettings
        ? {
            open: () => setSettingsOpen(true),
            report: (n: number) => (done.current = { key: session.key, n }),
          }
        : null,
    [onChangeSettings, session.key],
  )
  const remaining = () => {
    const n = done.current.key === session.key ? done.current.n : 0
    return session.deck.slice(Math.min(n, session.deck.length))
  }
  const fullDeck = session.fullDeck ?? session.deck
  const common: ModeProps = {
    deck: session.deck,
    fullDeck,
    onExit,
    onRestart: (deck) => onRestart(deck, fullDeck),
  }
  const k = session.key
  return (
    <SessionSettingsContext.Provider value={ctx}>
      <div className="study-container study-session">
        {session.mode === 'flashcard' && <FlashcardMode key={k} {...common} />}
        {session.mode === 'quiz' && <QuizMode key={k} {...common} direction={direction} />}
        {session.mode === 'typing' && <TypingMode key={k} {...common} direction={direction} />}
        {session.mode === 'match' && <MatchMode key={k} {...common} />}
        {session.mode === 'listen' && <ListenMode key={k} deck={session.deck} onExit={onExit} onRestart={common.onRestart} onQuiz={onQuiz} />}
      </div>
      {settingsOpen && onChangeSettings && (
        <SessionSettingsDialog
          value={{ mode: session.mode, direction, deck: deckSettings }}
          onApply={(v) => onChangeSettings(v, remaining())}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </SessionSettingsContext.Provider>
  )
}
