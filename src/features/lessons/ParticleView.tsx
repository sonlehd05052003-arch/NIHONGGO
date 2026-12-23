import React, { useEffect, useMemo } from 'react'
import { Volume2, RotateCcw, ArrowRight, Lightbulb, Undo2 } from 'lucide-react'
import { Mascot } from '@/components/mascot/Mascot'
import { Ruby } from '@/components/ui/Ruby'
import { useSessionState } from '@/hooks/useSessionState'
import { useProgress } from '@/hooks/useProgress'
import { useFeedbackReveal } from '@/hooks/useFeedbackReveal'
import { rubySpeech } from '@/services/lessons'
import { sfx } from '@/services/sound'
import { speakSentence } from '@/services/vocabularyService'
import type { ParticleItem } from '@/types'
import { WpProgress, WpTip, type WpSquare } from './WritingView'
import './WritePractice.css'

type Part = { text: string } | { blank: number; answer: string }

/** "{私|わたし}[は]パン[を]…" → đoạn chữ và chỗ trống */
function parse(jp: string): { parts: Part[]; answers: string[]; full: string } {
  const parts: Part[] = []
  const answers: string[] = []
  let last = 0
  for (const m of jp.matchAll(/\[([^\]]+)\]/g)) {
    if (m.index! > last) parts.push({ text: jp.slice(last, m.index) })
    parts.push({ blank: answers.length, answer: m[1] })
    answers.push(m[1])
    last = m.index! + m[0].length
  }
  if (last < jp.length) parts.push({ text: jp.slice(last) })
  return { parts, answers, full: jp.replace(/\[([^\]]+)\]/g, '$1') }
}

/** Bước "Điền trợ từ": chọn は／が／を／に… cho đúng chỗ — phần người Việt hay sai nhất */
export const ParticleView: React.FC<{ lessonId: string; items: ParticleItem[] }> = ({ lessonId, items }) => {
  const { progress, setParticleScore, addXp } = useProgress()
  const k = `nihongo_pt_${lessonId}_${items.length}`
  const parsed = useMemo(() => items.map((it) => parse(it.jp)), [items])
  const valid = (q: number[]) => Array.isArray(q) && q.every((i) => i >= 0 && i < items.length)
  const [queue, setQueue] = useSessionState<number[]>(`${k}_queue`, () => items.map((_, i) => i), valid)
  const [pos, setPos] = useSessionState(`${k}_pos`, 0)
  /** Trợ từ người học đã chọn cho từng chỗ trống của câu hiện tại */
  const [filled, setFilled] = useSessionState<string[]>(`${k}_filled`, [])
  /** Kết quả từng câu (theo chỉ số câu): đúng hết mọi chỗ trống không */
  const [results, setResults] = useSessionState<Record<number, { ok: boolean; picks: string[] }>>(`${k}_res`, {})
  const best = progress.particles?.[lessonId]

  const done = pos >= queue.length
  const idx = queue[pos]
  const item = items[idx]
  const p = parsed[idx]
  const result = idx !== undefined ? results[idx] : undefined
  const { feedbackRef, nextRef } = useFeedbackReveal(!!result)
  const active = result ? -1 : filled.length

  const choose = (opt: string) => {
    if (!p || result) return
    const picks = [...filled, opt]
    if (picks.length < p.answers.length) {
      sfx.tap()
      setFilled(picks)
      return
    }
    const ok = picks.every((x, i) => x === p.answers[i])
    setFilled(picks)
    setResults((r) => ({ ...r, [idx]: { ok, picks } }))
    if (ok) {
      sfx.correct(1)
      addXp(2)
    } else sfx.wrong()
    speakSentence(rubySpeech(p.full), 0.85)
  }

  const undo = () => {
    if (!result && filled.length) setFilled(filled.slice(0, -1))
  }

  const start = (only?: number[]) => {
    setQueue(only ?? items.map((_, i) => i))
    setPos(0)
    setFilled([])
    setResults({})
  }

  const next = () => {
    const nextPos = pos + 1
    setPos(nextPos)
    setFilled([])
    if (nextPos >= queue.length) {
      const correct = queue.filter((i) => results[i]?.ok).length
      if (queue.length === items.length) setParticleScore(lessonId, correct / queue.length)
      if (correct === queue.length) window.setTimeout(() => sfx.complete(), 250)
    }
  }

  // Phím tắt: số 1–4 chọn trợ từ, Backspace bỏ chỗ vừa điền, Enter câu tiếp
  useEffect(() => {
    if (done || !item) return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'Enter' && result && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        next()
      } else if (e.key === 'Backspace' && !result) {
        e.preventDefault()
        undo()
      } else if (/^[1-4]$/.test(e.key) && !result) {
        const opt = item.options[Number(e.key) - 1]
        if (opt) choose(opt)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!items.length) return <p className="ld-hint">Bài này chưa có câu điền trợ từ.</p>

  const squares: WpSquare[] = queue.map((i, q) => {
    const r = results[i]
    return { state: !r ? 'todo' : r.ok ? 'ok' : 'bad', cur: !done && q === pos }
  })
  const side = (
    <div className="wpx-aside">
      <WpProgress title="Trợ từ · tiến độ" squares={squares} best={best} />
      <WpTip title="Đọc kỹ giải thích">
        Trợ từ quyết định nghĩa của câu. Sau mỗi câu, đọc phần giải thích vì sao dùng trợ từ đó.
        <span className="wpx-tip-keys"> Phím tắt: số 1–4 chọn trợ từ, Backspace bỏ chỗ vừa điền, Enter sang câu tiếp.</span>
      </WpTip>
    </div>
  )

  if (done) {
    const correct = queue.filter((i) => results[i]?.ok).length
    const wrong = queue.filter((i) => !results[i]?.ok)
    const perfect = correct === queue.length
    return (
      <div className="wpx">
        <div className="wpx-grid">
          <section className="wpx-card wpx-main wpx-result" aria-label="Kết quả">
            <Mascot mood={perfect ? 'happy' : correct / queue.length >= 0.5 ? 'hello' : 'oops'} size={110} />
            <h3 className="wpx-h2">
              Đúng {correct}/{queue.length} câu{perfect ? ' — xuất sắc! 🎉' : ''}
            </h3>
            <div className="wpx-actions center">
              {wrong.length > 0 && (
                <button type="button" className="wpx-btn red" onClick={() => start(wrong)}>
                  <RotateCcw size={18} aria-hidden="true" /> Làm lại {wrong.length} câu sai
                </button>
              )}
              <button type="button" className="wpx-btn ghost" onClick={() => start()}>
                <RotateCcw size={18} aria-hidden="true" /> Làm lại từ đầu
              </button>
            </div>
            {wrong.length > 0 && (
              <div className="wpx-review">
                <h4 className="wpx-h3">Xem lại câu sai</h4>
                {wrong.map((i) => (
                  <div key={i} className="wpx-review-item">
                    <p className="wpx-review-q jp" lang="ja">
                      <Ruby text={parsed[i].full} />
                    </p>
                    <div className="wpx-review-row">
                      <span className="wpx-label">Bạn chọn</span>
                      <span className="jp" lang="ja">
                        {results[i]?.picks.join('、') || '—'}
                      </span>
                    </div>
                    <p className="wpx-explain">
                      <Lightbulb size={16} aria-hidden="true" /> {items[i].explain}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
          {side}
        </div>
      </div>
    )
  }

  return (
    <div className="wpx">
      <div className="wpx-grid">
        <section className="wpx-card wpx-main" aria-label="Câu đang làm">
          <div className="wpx-tags">
            <span className="wpx-tag dir">Chọn trợ từ</span>
            {p.answers.length > 1 && <span className="wpx-tag lv l1">{p.answers.length} chỗ trống</span>}
            <span className="wpx-grow" />
            <span className="wpx-count">
              Câu {pos + 1}/{queue.length}
            </span>
          </div>
          <span className="wpx-direction">Điền trợ từ đúng vào chỗ trống</span>
          <p className="wpx-prompt jp wpx-pt-sentence" lang="ja">
            {p.parts.map((part, i) =>
              'text' in part ? (
                <Ruby key={i} text={part.text} />
              ) : (
                <span
                  key={i}
                  className={`wpx-blank ${part.blank === active ? 'active' : ''} ${
                    result
                      ? result.picks[part.blank] === part.answer
                        ? 'ok'
                        : 'bad'
                      : filled[part.blank]
                        ? 'filled'
                        : ''
                  }`}
                >
                  {result && result.picks[part.blank] !== part.answer ? (
                    <>
                      <del className="wpx-del">
                        <span className="wpx-sr">bạn chọn </span>
                        {filled[part.blank] ?? '?'}
                      </del>
                      <ins className="wpx-ins">
                        <span className="wpx-sr">đúng là </span>
                        {part.answer}
                      </ins>
                    </>
                  ) : (
                    (filled[part.blank] ?? '?')
                  )}
                </span>
              ),
            )}
          </p>
          <p className="wpx-sub">{item.vi}</p>

          {!result && (
            <div className="wpx-opts" lang="ja">
              {item.options.map((o, i) => (
                <button key={o} type="button" className="wpx-opt" onClick={() => choose(o)}>
                  <span className="wpx-opt-n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="jp">{o}</span>
                </button>
              ))}
            </div>
          )}
          {!result && p.answers.length > 1 && (
            <div className="wpx-actions">
              <span className="wpx-note">
                Câu này có {p.answers.length} chỗ trống — điền lần lượt từ trái sang phải.
              </span>
              <span className="wpx-grow" />
              {filled.length > 0 && (
                <button type="button" className="wpx-btn ghost" onClick={undo}>
                  <Undo2 size={18} aria-hidden="true" /> Bỏ chỗ vừa điền
                </button>
              )}
            </div>
          )}

          {result && (
            <div ref={feedbackRef} className="wpx-feedback">
              <div className={`wpx-fb ${result.ok ? 'ok' : 'no'}`} role="status">
                <Mascot mood={result.ok ? 'happy' : 'oops'} size={48} still className="wpx-fb-mascot" />
                <div className="wpx-fb-body">
                  <b className="wpx-fb-title">{result.ok ? 'Chính xác!' : 'Chưa đúng'}</b>
                  <span className="wpx-fb-explain">
                    <Lightbulb size={16} aria-hidden="true" /> {item.explain}
                  </span>
                </div>
              </div>
              <div className="wpx-answer">
                <span className="wpx-label">{result.ok ? 'Câu hoàn chỉnh' : 'Đáp án'}</span>
                <div className="wpx-answer-row">
                  <span className="wpx-answer-main jp" lang="ja">
                    <Ruby text={p.full} />
                  </span>
                  <button
                    type="button"
                    className="wpx-play"
                    onClick={() => speakSentence(rubySpeech(p.full), 0.85)}
                    aria-label="Nghe câu"
                    title="Nghe câu"
                  >
                    <Volume2 size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="wpx-actions">
                <span className="wpx-grow" />
                <button type="button" ref={nextRef} className="wpx-btn red" onClick={next}>
                  {pos + 1 >= queue.length ? (
                    'Xem kết quả'
                  ) : (
                    <>
                      Câu tiếp <span className="wpx-kbd">Enter</span>
                    </>
                  )}
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
        {side}
      </div>
    </div>
  )
}
