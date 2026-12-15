import React, { useEffect, useMemo } from 'react'
import { CheckCircle2, XCircle, Volume2, RotateCcw, ArrowRight, Lightbulb } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Ruby } from '@/components/ui/Ruby'
import { useSessionState } from '@/hooks/useSessionState'
import { useProgress } from '@/hooks/useProgress'
import { useFeedbackReveal } from '@/hooks/useFeedbackReveal'
import { rubySpeech } from '@/services/lessons'
import { sfx } from '@/services/sound'
import { speakSentence } from '@/services/vocabularyService'
import type { ParticleItem } from '@/types'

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

  const header =
    best !== undefined ? (
      <div className="wr-top">
        <span />
        <span className="reading-best">Tốt nhất: {Math.round(best * 100)}%</span>
      </div>
    ) : null

  if (done) {
    const correct = queue.filter((i) => results[i]?.ok).length
    const wrong = queue.filter((i) => !results[i]?.ok)
    return (
      <div className="writing">
        {header}
        <div className={`wr-result ${correct === queue.length ? 'perfect' : ''}`}>
          <span className="pt-result-icon" lang="ja">
            は
          </span>
          <h3>
            Đúng {correct}/{queue.length} câu{correct === queue.length ? ' — xuất sắc! 🎉' : ''}
          </h3>
          <div className="wr-result-actions">
            {wrong.length > 0 && (
              <Button icon={<RotateCcw size={16} />} onClick={() => start(wrong)}>
                Làm lại {wrong.length} câu sai
              </Button>
            )}
            <Button variant="outline" icon={<RotateCcw size={16} />} onClick={() => start()}>
              Làm lại từ đầu
            </Button>
          </div>
        </div>
        {wrong.length > 0 && (
          <div className="wr-review">
            <h4>Xem lại câu sai</h4>
            {wrong.map((i) => (
              <div key={i} className="wr-review-item">
                <p className="wr-ans" lang="ja">
                  <Ruby text={parsed[i].full} />
                </p>
                <p className="wr-yours">Bạn chọn: {results[i]?.picks.join('、') || '—'}</p>
                <p className="pt-explain">
                  <Lightbulb size={14} /> {items[i].explain}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="writing">
      {header}
      <div className="wr-progress">
        <span>
          Câu {pos + 1}/{queue.length}
        </span>
        <span className="wr-bar">
          <span style={{ width: `${(pos / queue.length) * 100}%` }} />
        </span>
      </div>

      <div className="wr-card">
        <span className="wr-dir jv">Chọn trợ từ đúng</span>
        <p className="pt-sentence" lang="ja">
          {p.parts.map((part, i) =>
            'text' in part ? (
              <Ruby key={i} text={part.text} />
            ) : (
              <span
                key={i}
                className={`pt-blank ${part.blank === active ? 'active' : ''} ${
                  result ? (result.picks[part.blank] === part.answer ? 'ok' : 'bad') : filled[part.blank] ? 'filled' : ''
                }`}
              >
                {filled[part.blank] ?? '?'}
                {result && result.picks[part.blank] !== part.answer && <b className="pt-correct">{part.answer}</b>}
              </span>
            ),
          )}
        </p>
        <p className="pt-vi">{item.vi}</p>

        {!result && (
          <div className="pt-options" lang="ja">
            {item.options.map((o, i) => (
              <button key={o} type="button" className="bd-tile pt-option" onClick={() => choose(o)}>
                <span className="bd-key">{i + 1}</span>
                {o}
              </button>
            ))}
          </div>
        )}
        {!result && p.answers.length > 1 && (
          <p className="reading-help pt-note">
            Câu này có {p.answers.length} chỗ trống — điền lần lượt từ trái sang phải.
            {filled.length > 0 && (
              <>
                {' '}
                <button type="button" className="ad-link" onClick={undo}>
                  Bỏ chỗ vừa điền
                </button>
              </>
            )}
          </p>
        )}

        {result && (
          <div ref={feedbackRef} className={`wr-feedback ${result.ok ? 'ok' : 'bad'}`} role="status">
            <p className="wr-verdict">
              {result.ok ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
              {result.ok ? 'Chính xác!' : 'Chưa đúng'}
              <button
                type="button"
                className="icon-btn sm"
                onClick={() => speakSentence(rubySpeech(p.full), 0.85)}
                title="Nghe câu"
              >
                <Volume2 size={16} />
              </button>
            </p>
            <p className="pt-explain">
              <Lightbulb size={14} /> {item.explain}
            </p>
            <div className="wr-actions">
              <Button ref={nextRef} icon={<ArrowRight size={16} />} onClick={next}>
                {pos + 1 >= queue.length ? 'Xem kết quả' : <>Câu tiếp <span className="kbd-hint">(Enter)</span></>}
              </Button>
            </div>
          </div>
        )}
      </div>
      <p className="reading-help">Phím tắt: số 1–4 chọn trợ từ, Backspace bỏ chỗ vừa điền, Enter sang câu tiếp.</p>
    </div>
  )
}
