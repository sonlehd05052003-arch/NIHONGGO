import React, { useMemo, useState } from 'react'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useKanjiList } from '@/hooks/useKanjiList'
import { useProgress } from '@/hooks/useProgress'
import { useBackLayer } from '@/hooks/useBackLayer'
import { useSessionState } from '@/hooks/useSessionState'
import type { KanjiItem } from '@/services/kanji'
import { wordById } from '@/services/lessons'
import { shuffle } from '@/services/vocabularyService'
import type { QuizDirection, StudyMode, VocabularyItem } from '@/types'
import { StudySession, type Session } from '@/features/study/StudySession'
import { continueDeck } from '@/features/study/SessionSettings'
import { KanjiQuiz } from '@/features/kanji/KanjiQuiz'
import { ReviewList } from './ReviewList'
import './LessonsPage.css'

/**
 * Tab Ôn tập: các từ và chữ Hán đến hạn hôm nay theo lịch ôn ngắt quãng.
 * Dùng chung danh sách ôn với trang Giáo trình, nhưng là một mục riêng trên thanh điều hướng.
 */
export const ReviewPage: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const { dueIds, kanjiDue } = useProgress()
  const allKanji = useKanjiList()
  const [mode, setMode] = useLocalStorage<StudyMode>('nihongo_review_mode', 'quiz')
  const [session, setSession] = useState<(Session & { direction: QuizDirection }) | null>(null)
  const [kanjiReview, setKanjiReview] = useSessionState<string[] | null>('nihongo_review_tab_kanji', null)

  const words = useMemo(() => dueIds.map(wordById).filter((w): w is VocabularyItem => !!w), [dueIds])
  const kanji = useMemo(() => {
    const byChar = new Map((allKanji ?? []).map((k) => [k.c, k]))
    return kanjiDue.map((c) => byChar.get(c)).filter((k): k is KanjiItem => !!k)
  }, [allKanji, kanjiDue])

  const start = (m: StudyMode, deck: VocabularyItem[], fullDeck?: VocabularyItem[], direction: QuizDirection = 'mixed') => {
    if (deck.length < (m === 'match' ? 2 : 1)) return
    setSession({ mode: m, deck, fullDeck, direction, key: Date.now() })
    window.scrollTo({ top: 0 })
  }

  useBackLayer(!!kanjiReview, () => {
    setKanjiReview(null)
    window.scrollTo({ top: 0 })
  }, 3)
  useBackLayer(!!session, () => {
    setSession(null)
    window.scrollTo({ top: 0 })
  }, 4)

  if (session)
    return (
      <StudySession
        session={session}
        direction={session.direction}
        onExit={() => setSession(null)}
        onRestart={(deck, fullDeck) => start(session.mode, shuffle(deck), fullDeck, session.direction)}
        onChangeSettings={(v, remaining) => {
          const full = session.fullDeck ?? session.deck
          // Đổi cách luyện → học tiếp các từ còn lại; chỉ đổi chiều hỏi → lượt đang chạy tự đổi tại chỗ
          if (v.mode !== session.mode) start(v.mode, continueDeck(remaining, full, v.mode), full, v.direction)
          else setSession({ ...session, direction: v.direction })
        }}
      />
    )

  if (kanjiReview && allKanji) {
    const byChar = new Map(allKanji.map((k) => [k.c, k]))
    const set = kanjiReview.map((c) => byChar.get(c)).filter((k): k is KanjiItem => !!k)
    return (
      <div className="kj-container">
        <KanjiQuiz set={set} all={allKanji} title="Ôn chữ Hán" onExit={() => setKanjiReview(null)} />
      </div>
    )
  }

  return (
    <ReviewList
      words={words}
      kanji={kanji}
      mode={mode}
      onModeChange={setMode}
      onStart={(deck) => start(mode, shuffle(deck))}
      onStartKanji={(chars) => {
        setKanjiReview(shuffle(chars))
        window.scrollTo({ top: 0 })
      }}
      onBack={onExit}
      backLabel="Tổng quan"
    />
  )
}
