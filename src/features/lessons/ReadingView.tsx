import React, { useMemo, useRef, useState } from 'react'
import { BookOpen, Eye, EyeOff, MessagesSquare } from 'lucide-react'
import { Ruby } from '@/components/ui/Ruby'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useSessionState } from '@/hooks/useSessionState'
import { useProgress } from '@/hooks/useProgress'
import { PHONE_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'
import type { Reading } from '@/types'
import { useReadingPlayer } from './useReadingPlayer'
import {
  ComprehensionQuiz,
  DialogueLines,
  GlossaryCard,
  PlayerBar,
  RATES,
  ToQuizButton,
  ViewSwitch,
  parseReadingLines,
  quizTabLabel,
  scrollToTop,
  type RateId,
  type ViewId,
  type ViewTab,
} from './ReadListenShared'

/** Bước "Bài đọc" — phần Đọc hiểu: hội thoại dạng bong bóng chat + trình phát + câu hỏi */
export const ReadingView: React.FC<{
  lessonId: string
  reading: Reading
}> = ({ lessonId, reading }) => {
  const { progress, setReadingScore } = useProgress()
  // Lưu tạm theo bài để chuyển sang bước khác rồi quay lại vẫn còn câu đã trả lời
  const k = `nihongo_read_${lessonId}`
  const [showAllVi, setShowAllVi] = useSessionState(`${k}_allvi`, false)
  const [openVi, setOpenVi] = useSessionState<number[]>(`${k}_vi`, [])
  const [rate, setRate] = useLocalStorage<RateId>('nihongo_reading_rate', 'normal')
  /** Điện thoại: chỉ hiện một phần mỗi lần (hội thoại / câu hỏi / từ mới) */
  const phone = useMediaQuery(PHONE_QUERY)
  const [view, setView] = useSessionState<ViewId>(`${k}_view`, 'dlg')
  const [answered, setAnswered] = useState(0)
  const topRef = useRef<HTMLDivElement>(null)

  const { lines, dialogue } = useMemo(() => parseReadingLines(reading), [reading])
  const spoken = useMemo(() => lines.map((l) => l.spoken), [lines])
  const player = useReadingPlayer(spoken, RATES[rate])
  const best = progress.readings?.[lessonId]

  const toggleVi = (i: number) => setOpenVi((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))

  const nQ = reading.questions.length
  const nW = reading.glossary?.length ?? 0
  const views: ViewTab[] = [
    { id: 'dlg', label: dialogue ? 'Hội thoại' : 'Bài đọc' },
    ...(nQ ? [{ id: 'quiz' as const, label: quizTabLabel(answered, nQ) }] : []),
    ...(nW ? [{ id: 'words' as const, label: `Từ mới · ${nW}` }] : []),
  ]
  const cur = views.some((v) => v.id === view) ? view : 'dlg'
  /** Lớp ẩn phần không được chọn (chỉ trên điện thoại) */
  const off = (id: ViewId) => (phone && cur !== id ? 'rl-pv-off' : '')
  const switchView = (v: ViewId, force = false) => {
    setView(v)
    requestAnimationFrame(() => scrollToTop(topRef.current, force))
  }

  const titleRow = (
    <div className="rl-title-row">
      <span className="rl-title-ico" aria-hidden="true">
        {dialogue ? <MessagesSquare size={phone ? 22 : 26} /> : <BookOpen size={phone ? 22 : 26} />}
      </span>
      <div className="rl-title-txt">
        <h2 className="rl-title">
          <Ruby text={reading.title} />
        </h2>
        <span className="rl-sub">
          {reading.titleVi} · {dialogue ? 'hội thoại' : 'đoạn văn'} {lines.length} câu
        </span>
      </div>
      <button
        type="button"
        className={`rl-chip ${showAllVi ? 'on' : ''}`}
        aria-pressed={showAllVi}
        onClick={() => setShowAllVi((v) => !v)}
      >
        {showAllVi ? <EyeOff size={16} /> : <Eye size={16} />}
        {phone ? (showAllVi ? 'Ẩn dịch' : 'Hiện dịch') : showAllVi ? 'Ẩn bản dịch' : 'Hiện bản dịch'}
      </button>
    </div>
  )

  return (
    <div className="rl">
      {phone && (
        <div ref={topRef} className="rl-phone-top">
          {titleRow}
          {views.length > 1 && <ViewSwitch views={views} value={cur} onChange={(v) => switchView(v)} label="Xem" />}
        </div>
      )}
      <div className="rl-grid">
        <section className={`rl-card rl-main ${off('dlg')}`} aria-label="Bài đọc">
          <div className="rl-main-head">
            {!phone && titleRow}
            <PlayerBar player={player} count={lines.length} rate={rate} setRate={setRate} />
          </div>

          <div className="rl-main-body">
            <DialogueLines
              lines={lines}
              dialogue={dialogue}
              player={player}
              showAllVi={showAllVi}
              openVi={openVi}
              onToggleVi={toggleVi}
              compact={phone}
            />
          </div>
          <p className="rl-main-foot">
            {phone ? 'Chạm câu để xem nghĩa · nút loa để nghe riêng câu đó' : 'Bấm vào câu để xem nghĩa · bấm nút loa để nghe riêng câu đó'}
          </p>
          {phone && nQ > 0 && <ToQuizButton count={nQ} onClick={() => switchView('quiz', true)} />}
        </section>

        <div className={`rl-side ${phone && cur === 'dlg' ? 'rl-pv-off' : ''}`}>
          <ComprehensionQuiz
            className={off('quiz')}
            reading={reading}
            storageKey={k}
            title="Câu hỏi đọc hiểu"
            best={best}
            onFinish={(score) => setReadingScore(lessonId, score)}
            onAnswered={setAnswered}
          />
          <GlossaryCard
            className={off('words')}
            reading={reading}
            lessonId={lessonId}
            beforeSpeak={() => {
              if (player.state === 'playing') player.pause()
            }}
          />
        </div>
      </div>
    </div>
  )
}
