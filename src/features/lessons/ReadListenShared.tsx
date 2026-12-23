import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, X, Languages, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2 } from 'lucide-react'
import { Ruby } from '@/components/ui/Ruby'
import { useSessionState } from '@/hooks/useSessionState'
import { lessonOfWord, rubyKana, rubyPlain, rubySpeech } from '@/services/lessons'
import { speakerOf, stripSpeaker, stripSpeakerVi } from '@/services/sentenceBuild'
import { sfx } from '@/services/sound'
import { speakSentence } from '@/services/vocabularyService'
import { LEVEL } from '@/services/course'
import type { Reading } from '@/types'
import type { useReadingPlayer } from './useReadingPlayer'
import './ReadListen.css'

/* =========================================================================
 * Phần dùng chung của bước "Bài đọc" (đọc hiểu) và "Nghe" (nghe hiểu)
 * ========================================================================= */

export type RateId = 'slow' | 'normal' | 'fast'
export const RATES: Record<RateId, number> = { slow: 0.65, normal: 0.85, fast: 1.05 }
export const RATE_LABELS: [RateId, string][] = [
  ['slow', 'Chậm'],
  ['normal', 'Vừa'],
  ['fast', 'Nhanh'],
]

export const fmtTime = (s: number) => {
  const t = Math.max(0, Math.round(s))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

export type Player = ReturnType<typeof useReadingPlayer>

export interface DLine {
  /** Câu (có furigana), đã bỏ tên người nói */
  jp: string
  vi: string
  /** Tên người nói (có furigana) / bản tiếng Việt */
  speakerJp?: string
  speakerVi?: string
  /** Người nói thứ nhất bên trái, thứ hai bên phải; câu dẫn truyện ở giữa */
  side: 'left' | 'right' | 'center'
  initials: string
  /** Chữ đưa cho giọng đọc (giữ cả tên người nói như trước) */
  spoken: string
}

const initialsOf = (vi: string | undefined, jp: string) => {
  const words = (vi ?? '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return [...rubyPlain(jp)][0] ?? '?'
  if (words.length === 1) return [...words[0]].slice(0, words[0].length <= 2 ? 2 : 1).join('').toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

/**
 * Tách các dòng của bài đọc thành câu thoại: "名前：…" / "Tên: …" → người nói.
 * Bài không có người nói nào → đoạn văn thường (`dialogue` = false).
 */
export function parseReadingLines(reading: Reading): { lines: DLine[]; dialogue: boolean } {
  const order: string[] = []
  const lines = reading.lines.map((l): DLine => {
    const speakerJp = speakerOf(l.jp)
    const spoken = rubySpeech(l.jp)
    if (!speakerJp) return { jp: l.jp, vi: l.vi, side: 'center', initials: '', spoken }
    if (!order.includes(speakerJp)) order.push(speakerJp)
    const speakerVi = l.vi.match(/^([^:：]{1,20})[:：]\s+/)?.[1]
    return {
      jp: stripSpeaker(l.jp),
      vi: speakerVi ? stripSpeakerVi(l.vi) : l.vi,
      speakerJp,
      speakerVi,
      side: order.indexOf(speakerJp) % 2 === 0 ? 'left' : 'right',
      initials: initialsOf(speakerVi, speakerJp),
      spoken,
    }
  })
  return { lines, dialogue: order.length > 0 }
}

/* ---------------------------- Thanh phát ---------------------------- */

export const PlayerBar: React.FC<{
  player: Player
  count: number
  rate: RateId
  setRate: (r: RateId) => void
}> = ({ player, count, rate, setRate }) => {
  if (!player.canSpeak) return null
  const playing = player.state === 'playing'
  const active = player.state !== 'idle'
  const { starts, total, pos } = player

  /** Bấm vạch câu: nhảy tới câu đó và nghe tiếp từ đấy */
  const jump = (i: number) => {
    player.goLine(i)
    if (!playing) player.play()
  }

  return (
    <div className="rl-player" role="group" aria-label="Trình phát">
      <div className="rl-player-btns">
        <button
          type="button"
          className="rl-icon-btn"
          onClick={() => player.goLine(player.pos > starts[player.curLine] + 2 ? player.curLine : player.curLine - 1)}
          aria-label="Câu trước"
          title="Câu trước"
        >
          <SkipBack size={18} fill="currentColor" />
        </button>
        <button
          type="button"
          className="rl-play"
          onClick={playing ? player.pause : player.play}
          aria-label={playing ? 'Tạm dừng' : player.state === 'paused' ? 'Nghe tiếp' : 'Nghe cả bài'}
          title={playing ? 'Tạm dừng' : player.state === 'paused' ? 'Nghe tiếp' : 'Nghe cả bài'}
        >
          {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
        </button>
        <button
          type="button"
          className="rl-icon-btn"
          onClick={() => player.goLine(player.curLine + 1)}
          disabled={player.curLine >= count - 1}
          aria-label="Câu sau"
          title="Câu sau"
        >
          <SkipForward size={18} fill="currentColor" />
        </button>
      </div>

      <div className="rl-track">
        <div className="rl-ticks" role="group" aria-label="Các câu — bấm để nghe từ câu đó">
          {Array.from({ length: count }, (_, i) => {
            const len = Math.max(1, starts[i + 1] - starts[i])
            const fill = Math.max(0, Math.min(1, (pos - starts[i]) / len))
            const cur = active && player.curLine === i
            return (
              <button
                key={i}
                type="button"
                className={`rl-tick ${cur ? 'is-cur' : ''}`}
                style={{ flexGrow: len } as React.CSSProperties}
                onClick={() => jump(i)}
                aria-label={`Nghe từ câu ${i + 1}`}
                aria-current={cur ? 'true' : undefined}
                title={`Câu ${i + 1}`}
              >
                <span className="rl-tick-bar">
                  <i style={{ width: `${(total ? fill : 0) * 100}%` }} />
                </span>
              </button>
            )
          })}
        </div>
        <div className="rl-track-meta">
          <span aria-live="polite">
            {active
              ? `${player.single ? 'Đang đọc câu' : 'Câu'} ${player.curLine + 1}/${count}${player.state === 'paused' ? ' · tạm dừng' : ''}`
              : `${count} câu`}
          </span>
          <span>
            {fmtTime(player.elapsed)} / {fmtTime(player.duration)}
          </span>
        </div>
      </div>

      <div className="rl-seg" role="radiogroup" aria-label="Tốc độ đọc">
        {RATE_LABELS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={rate === id}
            className={rate === id ? 'on' : ''}
            onClick={() => setRate(id)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

/* ------------------------- Hội thoại / đoạn văn ------------------------- */

export const DialogueLines: React.FC<{
  lines: DLine[]
  dialogue: boolean
  player: Player
  /** Ẩn chữ (luyện nghe hiểu) */
  hidden?: boolean
  showAllVi: boolean
  openVi: number[]
  onToggleVi: (i: number) => void
  /** Điện thoại: tên người nói nằm trong bong bóng */
  compact?: boolean
}> = ({ lines, dialogue, player, hidden = false, showAllVi, openVi, onToggleVi, compact = false }) => {
  const refs = useRef<(HTMLDivElement | null)[]>([])
  const playing = player.state === 'playing'
  const active = player.state !== 'idle'

  // Câu đang đọc luôn nằm trong màn hình
  useEffect(() => {
    if (playing) refs.current[player.curLine]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [player.curLine, playing])

  return (
    <div className={`rl-lines ${dialogue ? 'is-dialogue' : 'is-passage'}`}>
      {lines.map((l, i) => {
        const cur = active && player.curLine === i
        const speaking = playing && player.curLine === i
        const showVi = !hidden && (showAllVi || openVi.includes(i))
        const say = player.canSpeak && (
          <button
            type="button"
            className={`rl-say ${l.side} ${speaking ? 'is-speaking' : ''}`}
            onClick={() => player.toggleLine(i)}
            aria-label={speaking ? 'Tạm dừng' : `Nghe câu ${i + 1}`}
            title={speaking ? 'Tạm dừng' : playing && !player.single ? 'Đọc tiếp từ câu này' : 'Nghe câu này'}
          >
            {speaking ? <Pause size={14} fill="currentColor" /> : <Volume2 size={16} />}
          </button>
        )
        const plain = l.speakerJp ? rubyPlain(l.speakerJp) : ''
        const who = l.speakerJp ? (
          <span className="rl-who">
            {l.speakerVi && l.speakerVi !== plain ? (
              <>
                {l.speakerVi} · <span lang="ja">{plain}</span>
              </>
            ) : (
              <span lang="ja">{plain}</span>
            )}
            {speaking && <b> · đang đọc</b>}
          </span>
        ) : null
        const inWho = compact ? who : null
        const body = hidden ? (
          <div className="rl-bubble rl-bubble-hidden" aria-label={`Câu ${i + 1} (đang ẩn chữ)`}>
            {inWho}
            <span>Câu {i + 1}</span>
            <span className="rl-hidden-bar" style={{ width: `${Math.min(100, 24 + l.spoken.length * 3)}%` }} />
          </div>
        ) : (
          <button
            type="button"
            className="rl-bubble"
            onClick={() => onToggleVi(i)}
            aria-expanded={showVi}
            title={showVi ? 'Ẩn nghĩa' : 'Xem nghĩa'}
          >
            {inWho}
            <Ruby text={l.jp} className="rl-jp" />
            {showVi && <span className="rl-vi">{l.vi}</span>}
          </button>
        )
        const ref = (el: HTMLDivElement | null) => {
          refs.current[i] = el
        }
        const cls = `${cur ? 'is-cur' : ''} ${speaking ? 'is-speaking' : ''}`

        if (l.speakerJp) {
          return (
            <div key={i} ref={ref} className={`rl-msg ${l.side} ${cls}`}>
              <span className="rl-ava" aria-hidden="true">
                {l.initials}
              </span>
              <div className="rl-msg-col">
                {!compact && who}
                {body}
              </div>
              {say}
            </div>
          )
        }
        return (
          <div key={i} ref={ref} className={`rl-pline ${dialogue ? 'narr' : ''} ${cls}`}>
            {say}
            {body}
          </div>
        )
      })}
    </div>
  )
}

/* ---------------------------- Câu hỏi ---------------------------- */

export const ComprehensionQuiz: React.FC<{
  reading: Reading
  /** Khoá sessionStorage (giữ câu đã trả lời khi chuyển bước) */
  storageKey: string
  title: string
  best?: number
  /** Gọi khi trả lời hết, với tỉ lệ đúng 0..1 */
  onFinish: (score: number) => void
  intro?: React.ReactNode
  className?: string
  /** Báo số câu đã trả lời (để hiện trên thanh chuyển của điện thoại) */
  onAnswered?: (answered: number) => void
}> = ({ reading, storageKey: k, title, best, onFinish, intro, className = '', onAnswered }) => {
  const total = reading.questions.length
  const [answers, setAnswers] = useSessionState<(number | null)[]>(
    `${k}_answers`,
    () => reading.questions.map(() => null),
    (a) => Array.isArray(a) && a.length === total,
  )
  /** Câu hỏi đang mở bản dịch tiếng Việt */
  const [qVi, setQVi] = useSessionState<number[]>(`${k}_qvi`, [])
  const toggleQVi = (i: number) => setQVi((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))

  const answered = answers.filter((a) => a !== null).length
  const correct = answers.filter((a, i) => a === reading.questions[i].answer).length
  const finished = answered === total

  useEffect(() => {
    onAnswered?.(answered)
  }, [answered, onAnswered])

  const choose = (qi: number, oi: number) => {
    if (answers[qi] !== null) return
    const next = answers.map((a, i) => (i === qi ? oi : a))
    setAnswers(next)
    if (oi === reading.questions[qi].answer) sfx.correct(1)
    else sfx.wrong()
    if (next.every((a) => a !== null)) {
      const score = next.filter((a, i) => a === reading.questions[i].answer).length / next.length
      onFinish(score)
      if (score === 1) window.setTimeout(() => sfx.complete(), 300)
    }
  }

  if (!total) return null

  return (
    <section className={`rl-card rl-sec rl-quiz ${className}`} aria-label={title}>
      <div className="rl-sec-head">
        <h3 className="rl-h3">{title}</h3>
        {answered > 0 ? (
          <span className="rl-tag green">
            {correct}/{total} đúng
          </span>
        ) : best !== undefined ? (
          <span className="rl-tag">Tốt nhất {Math.round(best * 100)}%</span>
        ) : (
          <span className="rl-tag">{total} câu</span>
        )}
      </div>
      {intro}
      {reading.questions.map((q, qi) => {
        const picked = answers[qi]
        const jp = !!q.jp && q.optionsJp?.length === q.options.length
        // Có bản tiếng Nhật: hiện tiếng Nhật; bản Việt hiện khi bấm "Nghĩa" hoặc sau khi đã trả lời
        const showVi = jp && (qVi.includes(qi) || picked !== null)
        return (
          <div key={qi} className="rl-q">
            {qi > 0 && <hr className="rl-divider" />}
            <span className="rl-q-num">CÂU {qi + 1}</span>
            <div className="rl-q-text">{jp ? <Ruby text={q.jp!} /> : q.q}</div>
            {showVi && <div className="rl-q-vi">{q.q}</div>}
            {jp && picked === null && (
              <button
                type="button"
                className={`rl-chip sm ${qVi.includes(qi) ? 'on' : ''}`}
                onClick={() => toggleQVi(qi)}
                aria-pressed={qVi.includes(qi)}
              >
                <Languages size={14} /> {qVi.includes(qi) ? 'Ẩn nghĩa câu hỏi' : 'Xem nghĩa câu hỏi'}
              </button>
            )}
            <div className="rl-opts">
              {q.options.map((o, oi) => {
                const state = picked === null ? '' : oi === q.answer ? 'right' : oi === picked ? 'wrong' : 'dim'
                return (
                  <button
                    key={oi}
                    type="button"
                    className={`rl-opt ${state}`}
                    onClick={() => choose(qi, oi)}
                    disabled={picked !== null}
                  >
                    <span className="rl-opt-n">{oi + 1}</span>
                    <span className="rl-opt-text">
                      {jp ? (
                        <>
                          <Ruby text={q.optionsJp![oi]} />
                          {showVi && <span className="rl-opt-vi">{o}</span>}
                        </>
                      ) : (
                        o
                      )}
                    </span>
                    {state === 'right' && <Check size={18} strokeWidth={3} aria-label="Đúng" />}
                    {state === 'wrong' && <X size={18} strokeWidth={3} aria-label="Sai" />}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
      {finished && (
        <div className={`rl-fb ${correct === total ? 'ok' : 'mid'}`} role="status">
          <span>
            Bạn trả lời đúng <b>{correct}</b>/{total} câu{correct === total ? ' — xuất sắc! 🎉' : ''}
          </span>
          <button
            type="button"
            className="rl-btn ghost sm"
            onClick={() => {
              setAnswers(reading.questions.map(() => null))
              setQVi([])
            }}
          >
            <RotateCcw size={15} /> Làm lại
          </button>
        </div>
      )}
    </section>
  )
}

/* ---------------------------- Từ mới ---------------------------- */

const GLOSS_PREVIEW = 8

export const GlossaryCard: React.FC<{
  reading: Reading
  lessonId: string
  beforeSpeak?: () => void
  className?: string
}> = ({ reading, lessonId, beforeSpeak, className = '' }) => {
  const [all, setAll] = useState(false)
  const words = useMemo(
    () =>
      (reading.glossary ?? []).map((g) => ({
        ...g,
        plain: rubyPlain(g.jp),
        kana: rubyKana(g.jp),
        lesson: lessonOfWord(rubyPlain(g.jp)) ?? lessonOfWord(rubyKana(g.jp)),
      })),
    [reading],
  )
  if (!words.length) return null
  const thisLesson = Number(lessonId.replace(/[^0-9]/g, ''))
  const shown = all ? words : words.slice(0, GLOSS_PREVIEW)
  return (
    <section className={`rl-card rl-sec ${className}`} aria-label="Từ mới trong đoạn">
      <div className="rl-sec-head">
        <h3 className="rl-h3">Từ mới trong đoạn</h3>
        <span className="rl-count">{words.length} từ</span>
      </div>
      <div className="rl-words">
        {shown.map((w) => (
          <button
            key={w.jp}
            type="button"
            className="rl-word"
            onClick={() => {
              beforeSpeak?.()
              speakSentence(rubySpeech(w.jp))
            }}
            title={`${w.kana !== w.plain ? w.kana + ' · ' : ''}${w.lesson ? `Từ ${LEVEL} — học ở Bài ${w.lesson}` : 'Bấm để nghe'}`}
          >
            <b lang="ja">{w.plain}</b>
            <span>{w.vi}</span>
            {w.lesson && w.lesson !== thisLesson && (
              <em className={w.lesson < thisLesson ? 'past' : ''}>Bài {w.lesson}</em>
            )}
          </button>
        ))}
        {words.length > GLOSS_PREVIEW && (
          <button type="button" className="rl-word more" onClick={() => setAll((v) => !v)} aria-expanded={all}>
            {all ? 'Thu gọn' : `+${words.length - GLOSS_PREVIEW} từ`}
          </button>
        )}
      </div>
    </section>
  )
}

/* ------------------- Điện thoại: mỗi lần một phần ------------------- */

export type ViewId = 'dlg' | 'quiz' | 'words'

export interface ViewTab {
  id: ViewId
  label: React.ReactNode
}

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Cuộn để đầu khung (thanh chuyển phần) hiện ra, nếu nó đã khuất lên trên */
export const scrollToTop = (el: HTMLElement | null, force = false) => {
  if (!el) return
  if (!force && el.getBoundingClientRect().top >= 0) return
  el.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' })
}

/** Thanh chuyển phần dạng "segmented" (chỉ dùng trên điện thoại) */
export const ViewSwitch: React.FC<{
  views: ViewTab[]
  value: ViewId
  onChange: (v: ViewId) => void
  label: string
}> = ({ views, value, onChange, label }) => (
  <div className="rl-vswitch" role="tablist" aria-label={label}>
    {views.map((v) => (
      <button
        key={v.id}
        type="button"
        role="tab"
        aria-selected={value === v.id}
        className={value === v.id ? 'on' : ''}
        onClick={() => onChange(v.id)}
      >
        {v.label}
      </button>
    ))}
  </div>
)

/** Nhãn "Câu hỏi 0/3" — số đỏ cho tới khi trả lời hết */
export const quizTabLabel = (answered: number, total: number) => (
  <>
    Câu hỏi{' '}
    <span className={`rl-vs-badge ${answered >= total ? 'ok' : ''}`}>
      {answered}/{total}
    </span>
  </>
)

/** Nút vàng cuối hội thoại: sang phần câu hỏi */
export const ToQuizButton: React.FC<{ count: number; onClick: () => void }> = ({ count, onClick }) => (
  <button type="button" className="rl-btn gold rl-to-quiz" onClick={onClick}>
    Trả lời {count} câu hỏi <ArrowRight size={18} />
  </button>
)
