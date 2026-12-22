import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, Play, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Mascot } from '@/components/mascot/Mascot'
import { Confetti } from '@/components/ui/Confetti'
import { StrokeOrder } from '@/features/kanji/StrokeOrder'
import { AnswerSheet, SessionHeader } from '@/features/study/shared'
import { useSessionGame } from '@/features/study/useSessionGame'
import { speak } from '@/services/vocabularyService'
import { sfx } from '@/services/sound'
import { ROMAJI, ROMAJI_ALT, ALL_HIRA, confusables, inScript, kanaInfo, toKata, type Script } from './kanaData'
import { KanaTrace } from './KanaTrace'
import '@/features/study/StudyPage.css'

export type KanaStep = 'look' | 'trace' | 'listen' | 'type'

export const STEP_INFO: Record<KanaStep, { label: string; sub: string }> = {
  look: { label: 'Nhìn & nghe', sub: 'Hình nhớ + giọng đọc' },
  trace: { label: 'Tập viết', sub: 'Tô theo thứ tự nét trên màn hình' },
  listen: { label: 'Nhận diện', sub: 'Nghe âm, chọn đúng chữ' },
  type: { label: 'Gõ romaji', sub: 'Thấy chữ, gõ cách đọc' },
}

/** Đọc một âm: dùng Katakana để máy đọc đúng âm đơn (は đọc "ha" chứ không phải trợ từ "wa") */
export const sayKana = (h: string) => speak(toKata(h))

const shuffle = <T,>(a: T[]) => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

const accepts = (h: string, typed: string) => {
  const t = typed.trim().toLowerCase()
  return t === ROMAJI[h] || (ROMAJI_ALT[h] ?? []).includes(t)
}

interface ListenQ {
  h: string
  options: string[]
}

function listenQs(chars: string[], pool: string[], script: Script): ListenQ[] {
  return shuffle(chars).map((h) => {
    const near = confusables(h, script)
    const rest = shuffle([...chars, ...pool].filter((x) => x !== h && !near.includes(x)))
    const opts = [h, ...near.slice(0, 2), ...rest].filter((x, i, a) => a.indexOf(x) === i).slice(0, 4)
    return { h, options: shuffle(opts) }
  })
}

interface Props {
  script: Script
  /** Chữ (Hiragana gốc) của lượt học */
  chars: string[]
  /** Chữ đã thuộc (để làm đáp án nhiễu và ôn xen) */
  learned: string[]
  steps: KanaStep[]
  title: string
  /** Bước bắt đầu (học tiếp hàng đang dở) */
  startStep?: number
  onStepDone: (stepIndex: number) => void
  onExit: () => void
  onNext?: { label: string; go: () => void }
}

export const KanaSession: React.FC<Props> = ({ script, chars, learned, steps, title, startStep = 0, onStepDone, onExit, onNext }) => {
  const game = useSessionGame()
  const [stepIdx, setStepIdx] = useState(Math.min(startStep, steps.length - 1))
  const [i, setI] = useState(0)
  const step = steps[stepIdx]
  const k = (h: string) => inScript(h, script)

  // Câu hỏi các bước luyện (tạo một lần cho lượt học)
  const pool = useMemo(() => (learned.length >= 3 ? learned : ALL_HIRA), [learned])
  const [listen, setListen] = useState<ListenQ[]>(() => listenQs(chars, pool, script))
  const [typing, setTyping] = useState<string[]>(() =>
    shuffle([...chars, ...shuffle(learned.filter((x) => !chars.includes(x))).slice(0, chars.length > 6 ? 0 : 4)]),
  )
  const [picked, setPicked] = useState<number | null>(null)
  const [typed, setTyped] = useState('')
  const [checked, setChecked] = useState<boolean | null>(null)
  const [traceDone, setTraceDone] = useState(false)
  const [traceMsg, setTraceMsg] = useState<{ msg: React.ReactNode; ok: boolean | null }>({ msg: '', ok: null })
  const [showStroke, setShowStroke] = useState(false)
  const [right, setRight] = useState(0)
  const [asked, setAsked] = useState(0)
  const [finished, setFinished] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const len = step === 'listen' ? listen.length : step === 'type' ? typing.length : chars.length
  const h = step === 'listen' ? listen[i]?.h : step === 'type' ? typing[i] : chars[i]

  // Thanh tiến độ: tính trên cả lượt
  const sizes = steps.map((s) => (s === 'listen' ? listen.length : s === 'type' ? typing.length : chars.length))
  const totalAll = sizes.reduce((a, b) => a + b, 0)
  const doneAll = sizes.slice(0, stepIdx).reduce((a, b) => a + b, 0) + i

  // Tự đọc âm khi sang chữ / câu mới
  useEffect(() => {
    if (finished || !h) return
    if (step === 'look' || step === 'listen') {
      const t = window.setTimeout(() => sayKana(h), 250)
      return () => window.clearTimeout(t)
    }
    if (step === 'type') inputRef.current?.focus()
  }, [h, step, i, finished])

  const nextStep = () => {
    onStepDone(stepIdx)
    setI(0)
    setPicked(null)
    setChecked(null)
    setTyped('')
    setShowStroke(false)
    if (stepIdx + 1 >= steps.length) {
      setFinished(true)
      sfx.complete()
    } else setStepIdx(stepIdx + 1)
  }

  const advance = () => {
    setPicked(null)
    setChecked(null)
    setTyped('')
    setShowStroke(false)
    setTraceDone(false)
    if (i + 1 >= len) nextStep()
    else setI(i + 1)
  }

  const choose = (idx: number) => {
    if (picked !== null) return
    const q = listen[i]
    setPicked(idx)
    setAsked((n) => n + 1)
    if (q.options[idx] === q.h) {
      setRight((n) => n + 1)
      game.hit(5)
    } else {
      game.miss()
      // Hỏi lại chữ này ở cuối bước
      setListen((ls) => [...ls, { h: q.h, options: shuffle(q.options) }])
    }
  }

  const check = () => {
    if (checked !== null) return advance()
    if (!typed.trim()) return
    const ok = accepts(h, typed)
    setChecked(ok)
    setAsked((n) => n + 1)
    sayKana(h)
    if (ok) {
      setRight((n) => n + 1)
      game.hit(5)
    } else {
      game.miss()
      setTyping((ts) => [...ts, h])
    }
  }

  // Phím tắt: 1-4 chọn đáp án, Enter đi tiếp, Esc thoát
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onExit()
      if (finished) return
      if (step === 'listen') {
        const n = Number(e.key)
        if (picked === null && n >= 1 && n <= 4) choose(n - 1)
        else if (picked !== null && e.key === 'Enter') advance()
        else if (e.key === ' ' && picked === null) {
          e.preventDefault()
          sayKana(h)
        }
      } else if (step === 'look') {
        if (e.key === 'Enter' || e.key === 'ArrowRight') advance()
        if (e.key === 'ArrowLeft' && i > 0) setI(i - 1)
      } else if (step === 'trace' && traceDone && e.key === 'Enter') advance()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (finished) {
    const acc = asked ? right / asked : 1
    return (
      <div className="kn-result">
        {acc >= 0.8 && <Confetti />}
        <Mascot mood={acc >= 0.6 ? 'happy' : 'hello'} size={140} />
        <h2>{title}: xong!</h2>
        <div className="kn-result-chars jp">{chars.map(k).join(' ')}</div>
        <div className="result-stats">
          <div className="result-stat acc">
            <b>{Math.round(acc * 100)}%</b>
            <span>chính xác</span>
          </div>
          <div className="result-stat">
            <b>{chars.length}</b>
            <span>chữ</span>
          </div>
          <div className="result-stat xp">
            <b>+{game.earned}</b>
            <span>XP{game.bestCombo >= 2 && <> · combo {game.bestCombo}</>}</span>
          </div>
        </div>
        <div className="kn-result-actions">
          {onNext && (
            <Button variant="primary" onClick={onNext.go}>
              {onNext.label} <ArrowRight size={18} />
            </Button>
          )}
          <Button variant="outline" onClick={onExit}>
            Về bảng chữ
          </Button>
        </div>
      </div>
    )
  }

  const info = kanaInfo(h, script)
  const isLast = i + 1 >= len

  return (
    <div className="kn-session">
      <SessionHeader
        title={`${title} · ${STEP_INFO[step].label}`}
        current={doneAll}
        total={totalAll}
        onExit={onExit}
        game={game}
        right={`${Math.min(i + 1, len)}/${len}`}
      />
      <ol className="kn-steps" aria-label="Các bước">
        {steps.map((s, n) => (
          <li key={s} className={n < stepIdx ? 'done' : n === stepIdx ? 'now' : ''}>
            <span>{n < stepIdx ? <Check size={14} strokeWidth={3} /> : n + 1}</span>
            {STEP_INFO[s].label}
          </li>
        ))}
      </ol>

      {step === 'look' && (
        <div key={h} className="kn-look enter">
          <div className="kn-big-box">
            {showStroke ? (
              <StrokeOrder char={k(h)} size={190} onPress={() => sayKana(h)} />
            ) : (
              <button className="kn-big jp" onClick={() => sayKana(h)} title="Nghe lại">
                {k(h)}
              </button>
            )}
          </div>
          <div className="kn-look-read">
            <b>{ROMAJI[h]}</b>
            <button className="kn-say" onClick={() => sayKana(h)} title="Nghe">
              <Volume2 size={20} />
            </button>
            <button className={`kn-chip ${showStroke ? 'on' : ''}`} onClick={() => setShowStroke((s) => !s)}>
              <Play size={14} /> Nét viết
            </button>
          </div>
          {info.tip && (
            <p className="kn-tip">
              <b>Hình nhớ:</b> {info.tip}
            </p>
          )}
          {info.ex.length > 0 && (
            <div className="kn-ex">
              {info.ex.map(([w, vi]) => {
                return (
                  <button key={w} onClick={() => speak(w)} title="Nghe">
                    <b className="jp">
                      {[...w].map((c, n) => (
                        <span key={n} className={c === k(h) ? 'hl' : ''}>
                          {c}
                        </span>
                      ))}
                    </b>
                    <span>{vi}</span>
                  </button>
                )
              })}
            </div>
          )}
          <div className="kn-actions">
            {i > 0 && (
              <Button variant="outline" onClick={() => setI(i - 1)}>
                Chữ trước
              </Button>
            )}
            <Button variant="primary" onClick={advance}>
              {isLast ? `Sang bước ${STEP_INFO[steps[stepIdx + 1]]?.label ?? 'cuối'}` : `Tiếp: chữ ${k(chars[i + 1])}`} <ArrowRight size={18} />
            </Button>
          </div>
        </div>
      )}

      {step === 'trace' && (
        <div className="kn-trace-wrap">
          <div className="kn-trace-head">
            <b>
              Viết chữ <span className="jp hl">{k(h)}</span> · {ROMAJI[h]}
            </b>
            <button className="kn-say sm" onClick={() => sayKana(h)} title="Nghe">
              <Volume2 size={17} />
            </button>
          </div>
          <KanaTrace
            key={h}
            char={k(h)}
            onStatus={(d, msg, ok) => {
              setTraceDone(d)
              setTraceMsg({ msg, ok })
            }}
          />
          <p className={`kn-say-box ${traceMsg.ok === true ? 'ok' : traceMsg.ok === false ? 'bad' : ''}`} role="status">
            {traceMsg.msg}
          </p>
          <div className="kn-actions">
            <Button variant="ghost" onClick={advance}>
              Bỏ qua
            </Button>
            <Button variant="primary" className={traceDone ? 'kn-go' : ''} disabled={!traceDone} onClick={advance}>
              {isLast ? `Sang bước ${STEP_INFO[steps[stepIdx + 1]]?.label ?? 'cuối'}` : 'Chữ tiếp theo'} <ArrowRight size={18} />
            </Button>
          </div>
        </div>
      )}

      {step === 'listen' && listen[i] && (
        <div key={i} className="kn-listen enter">
          <span className="kn-prompt">Nghe rồi chọn đúng chữ</span>
          <button className="kn-speaker" onClick={() => sayKana(h)} title="Nghe lại (phím cách)">
            <Volume2 size={46} />
          </button>
          <div className="kn-opts">
            {listen[i].options.map((o, n) => {
              let cls = ''
              if (picked !== null) cls = o === h ? 'correct' : n === picked ? 'incorrect' : 'dim'
              return (
                <button key={o} className={`kn-opt jp ${cls}`} onClick={() => choose(n)} disabled={picked !== null}>
                  <span className="kn-key">{n + 1}</span>
                  {k(o)}
                  {picked !== null && (o === h || n === picked) && <small>{ROMAJI[o]}</small>}
                </button>
              )
            })}
          </div>
          {picked !== null && (
            <AnswerSheet
              ok={listen[i].options[picked] === h}
              title={
                listen[i].options[picked] === h ? (
                  <>
                    Chính xác! <span className="jp">{k(h)}</span> đọc là {ROMAJI[h]}
                  </>
                ) : (
                  <>
                    Đây là {ROMAJI[h]}, không phải {ROMAJI[listen[i].options[picked]]}!
                  </>
                )
              }
              action={
                <Button variant={listen[i].options[picked] === h ? 'secondary' : 'primary'} className={`ans-next ${listen[i].options[picked] === h ? 'ok' : ''}`} onClick={advance}>
                  {listen[i].options[picked] === h ? 'Tiếp tục' : 'Đã hiểu'} <ArrowRight size={18} />
                </Button>
              }
            >
              {listen[i].options[picked] !== h && (
                <>
                  <span className="jp">{k(h)}</span> và <span className="jp">{k(listen[i].options[picked])}</span>
                  {confusables(h, script).includes(listen[i].options[picked]) ? ' là cặp dễ nhầm.' : ' khác nhau.'} Mình sẽ hỏi lại chữ này sau.
                </>
              )}
            </AnswerSheet>
          )}
        </div>
      )}

      {step === 'type' && h && (
        <div key={i} className="kn-type enter">
          <span className="kn-prompt">Gõ cách đọc (romaji)</span>
          <div className={`kn-type-char jp ${checked === true ? 'ok' : checked === false ? 'bad' : ''}`}>{k(h)}</div>
          <form
            className="kn-type-form"
            onSubmit={(e) => {
              e.preventDefault()
              check()
            }}
          >
            <input
              ref={inputRef}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              readOnly={checked !== null}
              placeholder="vd. ka"
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              aria-label="Cách đọc"
            />
            {checked === null && (
              <Button type="submit" variant="primary" disabled={!typed.trim()}>
                Kiểm tra
              </Button>
            )}
          </form>
          {checked !== null && (
            <AnswerSheet
              ok={checked}
              title={checked ? 'Chính xác!' : <>Đáp án: {ROMAJI[h]}</>}
              action={
                <Button variant={checked ? 'secondary' : 'primary'} className={`ans-next ${checked ? 'ok' : ''}`} onClick={advance}>
                  {checked ? 'Tiếp tục' : 'Đã hiểu'} <ArrowRight size={18} />
                </Button>
              }
            >
              {!checked && (
                <>
                  Bạn gõ “{typed.trim()}”. {kanaInfo(h, script).tip}
                </>
              )}
            </AnswerSheet>
          )}
        </div>
      )}

    </div>
  )
}
