import React, { useEffect, useRef } from 'react'
import { Lightbulb, Volume2, RotateCcw, ArrowRight, Check, ChevronDown } from 'lucide-react'
import { Mascot } from '@/components/mascot/Mascot'
import { Ruby } from '@/components/ui/Ruby'
import { useSessionState } from '@/hooks/useSessionState'
import { useKanjiReadings } from '@/hooks/useKanjiReadings'
import { useProgress } from '@/hooks/useProgress'
import { useFeedbackReveal } from '@/hooks/useFeedbackReveal'
import { parseRuby, rubyKana, rubySpeech, rubyPlain } from '@/services/lessons'
import { checkJapanese, checkVietnamese, romajiToHira, viSkipWord } from '@/services/sentenceCheck'
import { sfx } from '@/services/sound'
import { foldVi, speakSentence } from '@/services/vocabularyService'
import type { WritingExercise } from '@/types'
import './WritePractice.css'

type Filter = 'all' | 'jv' | 'vj'
const FILTERS: [Filter, string][] = [
  ['all', 'Tất cả'],
  ['jv', 'Nhật → Việt'],
  ['vj', 'Việt → Nhật'],
]

const LEVEL_DESC: Record<number, string> = {
  1: 'Câu ngắn với từ và mẫu câu của bài',
  2: 'Câu dài hơn: thêm thời gian, địa điểm, người cùng…',
  3: 'Câu ghép với kiến thức các bài trước',
}

interface Answer {
  input: string
  ok: boolean
  /** Người học tự xác nhận là đúng */
  overridden?: boolean
  close?: boolean
}

/* =========================================================================
 * Dùng chung cho cả 4 phần "Viết câu": ô tiến độ, so khác biệt, nút bấm
 * ========================================================================= */

export type WpSquareState = 'ok' | 'bad' | 'close' | 'todo'
export interface WpSquare {
  state: WpSquareState
  cur?: boolean
}

const SQUARE_LABEL: Record<WpSquareState, string> = {
  ok: 'đúng',
  bad: 'sai',
  close: 'gần đúng',
  todo: 'chưa làm',
}

/** Thẻ tiến độ bên phải: thanh %, mỗi câu một ô vuông, chú thích, (tuỳ) các mức độ khó */
export const WpProgress: React.FC<{
  title: string
  squares: WpSquare[]
  best?: number
  showClose?: boolean
  levels?: { level: number; count: number; desc: string }[]
  children?: React.ReactNode
}> = ({ title, squares, best, showClose, levels, children }) => {
  const doneCount = squares.filter((s) => s.state !== 'todo').length
  const pct = squares.length ? Math.round((doneCount / squares.length) * 100) : 0
  return (
    <section className="wpx-card wpx-side wpx-prog" aria-label={title}>
      <div className="wpx-side-head">
        <h2 className="wpx-h3">
          <span className="wpx-only-wide">{title}</span>
          {/* Điện thoại: tiêu đề gọn kèm số câu đã làm */}
          <span className="wpx-only-phone">
            Tiến độ · {doneCount}/{squares.length} câu
          </span>
        </h2>
        {best !== undefined && <span className="wpx-best">Tốt nhất {Math.round(best * 100)}%</span>}
      </div>
      <div
        className="wpx-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={squares.length}
        aria-valuenow={doneCount}
        aria-label={`Đã làm ${doneCount}/${squares.length} câu`}
      >
        <i style={{ width: `${pct}%` }} />
      </div>
      <ol className="wpx-squares" aria-label={`${squares.length} câu`}>
        {squares.map((s, i) => (
          <li key={i} className={`wpx-sq ${s.state} ${s.cur ? 'cur' : ''}`} aria-current={s.cur ? 'step' : undefined}>
            <span className="wpx-sr">
              Câu {i + 1}: {s.cur && s.state === 'todo' ? 'đang làm' : SQUARE_LABEL[s.state]}
            </span>
          </li>
        ))}
      </ol>
      <div className="wpx-legend" aria-hidden="true">
        <span>
          <i className="wpx-sq ok" />
          Đúng
        </span>
        {showClose && (
          <span>
            <i className="wpx-sq close" />
            Gần đúng
          </span>
        )}
        <span>
          <i className="wpx-sq bad" />
          Sai
        </span>
        <span>
          <i className="wpx-sq todo cur" />
          Đang làm
        </span>
      </div>
      {levels && levels.length > 0 && (
        <dl className="wpx-levels">
          {levels.map((l) => (
            <React.Fragment key={l.level}>
              <dt>
                <span className={`wpx-lv l${l.level}`}>Mức {l.level}</span>
                <span className="wpx-lv-count">{l.count} câu</span>
              </dt>
              <dd>{l.desc}</dd>
            </React.Fragment>
          ))}
        </dl>
      )}
      {children}
    </section>
  )
}

/** Thẻ mẹo màu vàng với linh vật; trên điện thoại thu lại thành một dòng "Mẹo" bấm để mở */
export const WpTip: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <>
    <section className="wpx-card wpx-tip">
      <Mascot mood="think" size={44} still />
      <div>
        <b>{title}</b>
        <div>{children}</div>
      </div>
    </section>
    <details className="wpx-card wpx-tip-m">
      <summary>
        <Lightbulb size={16} aria-hidden="true" />
        <b>Mẹo</b>
        <span className="wpx-tip-m-title">{title}</span>
        <ChevronDown size={18} aria-hidden="true" className="wpx-tip-m-chev" />
      </summary>
      <div className="wpx-tip-m-body">{children}</div>
    </details>
  </>
)

export interface DiffUnit {
  /** Các cách viết được chấp nhận cho đơn vị này (mỗi cách là một dãy token) */
  alts: string[][]
  /** Chữ hiển thị khi người học thiếu đơn vị này */
  show: string
}
type DiffOp = { t: 'eq' | 'del' | 'ins'; s: string }

const SAME_SOUND: Record<string, string> = { は: 'わ', へ: 'え', を: 'お' }
const sameTok = (x: string, y: string) => x === y || SAME_SOUND[x] === y || SAME_SOUND[y] === x

/** So dãy token người học với đáp án (mỗi đơn vị đáp án khớp được nhiều cách viết, vd. kanji hoặc kana) */
function diffTokens(a: string[], units: DiffUnit[], joiner: string): { ops: DiffOp[]; cost: number } {
  const n = a.length
  const m = units.length
  const matches = (i: number, u: DiffUnit) =>
    u.alts
      .filter((alt) => alt.length > 0 && i + alt.length <= n && alt.every((t, k) => sameTok(a[i + k], t)))
      .map((alt) => alt.length)
  const cost = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n; i >= 0; i--)
    for (let j = m; j >= 0; j--) {
      if (i === n && j === m) continue
      let best = Infinity
      if (j < m) for (const L of matches(i, units[j])) best = Math.min(best, cost[i + L][j + 1])
      if (i < n) best = Math.min(best, 1 + cost[i + 1][j])
      if (j < m) best = Math.min(best, 1 + cost[i][j + 1])
      cost[i][j] = best
    }
  const ops: DiffOp[] = []
  const push = (t: DiffOp['t'], s: string) => {
    const last = ops[ops.length - 1]
    if (last && last.t === t) last.s += joiner + s
    else ops.push({ t, s })
  }
  let i = 0
  let j = 0
  while (i < n || j < m) {
    if (j < m) {
      const L = matches(i, units[j]).find((len) => cost[i + len][j + 1] === cost[i][j])
      if (L !== undefined) {
        push('eq', a.slice(i, i + L).join(joiner))
        i += L
        j++
        continue
      }
    }
    if (i < n && 1 + cost[i + 1][j] === cost[i][j]) {
      push('del', a[i])
      i++
    } else {
      push('ins', units[j].show)
      j++
    }
  }
  return { ops, cost: cost[0][0] }
}

const JA_PUNCT = /[\s。、．，,.!！?？「」『』（）()・…〜~"'“”：:―—–]/g
const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
const jaChars = (s: string) => [...toHira(s.normalize('NFKC')).replace(JA_PUNCT, '')]

/** Câu đáp án có furigana → các đơn vị so sánh: mỗi chữ thường là một đơn vị, mỗi chữ có furigana khớp kanji hoặc kana */
function jaUnits(ruby: string): DiffUnit[] {
  const units: DiffUnit[] = []
  for (const p of parseRuby(ruby)) {
    if (typeof p === 'string') {
      for (const c of p) {
        const t = jaChars(c)
        if (t.length) units.push({ alts: [t], show: c })
      }
    } else units.push({ alts: [jaChars(p.base), jaChars(p.rt)], show: p.base })
  }
  return units
}

/** Chữ người học gõ → token so sánh (romaji đổi sang hiragana) */
function jaInput(raw: string): string[] {
  const s = raw.trim().replace(/[a-z][a-z'-]*/gi, (m) => romajiToHira(m.toLowerCase()))
  return jaChars(s)
}

const viWords = (s: string) =>
  s
    .toLowerCase()
    .replace(/[.,!?;:"'“”…()\-–—]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

/** So câu người học viết với đáp án gần nhất (Nhật: từng chữ; Việt: từng từ) */
function diffAnswer(input: string, ex: WritingExercise): DiffOp[] {
  if (ex.dir === 'vj') {
    const a = jaInput(input)
    const targets = [jaUnits(ex.jp), ...(ex.acceptJp ?? []).map(jaUnits)]
    return targets.map((u) => diffTokens(a, u, '')).sort((x, y) => x.cost - y.cost)[0].ops
  }
  const noAccent = foldVi(input) === input.toLowerCase()
  const norm = (w: string) => (noAccent ? foldVi(w) : w)
  // Bỏ qua đại từ / từ đệm không bắt buộc ("Tôi", "có" trong "có được không"…) để không tô nhầm là thiếu
  const skip = viSkipWord(ex.jp)
  const keep = (ws: string[]) => ws.filter((w, k) => !skip(w, ws[k + 1], ws[k + 2]))
  const a = keep(viWords(input)).map(norm)
  const targets = [ex.vi, ...(ex.acceptVi ?? [])].map((ans) => {
    const words = ans.split(/\s+/).filter((w) => viWords(w).length)
    const lower = words.map((w) => viWords(w).join(' '))
    return words
      .filter((_, k) => !skip(lower[k], lower[k + 1], lower[k + 2]))
      .map((w) => ({ alts: [viWords(w).map(norm)], show: w.replace(/^[“"'(]+|[.,!?;:"“”…)]+$/g, '') }))
  })
  return targets.map((u) => diffTokens(a, u, ' ')).sort((x, y) => x.cost - y.cost)[0].ops
}

/** Hiển thị khác biệt: phần sai gạch đỏ, phần thiếu chèn xanh */
export const WpDiff: React.FC<{
  tokens: string[]
  units: DiffUnit[]
  joiner?: string
  lang?: string
}> = ({ tokens, units, joiner = '', lang }) => <WpDiffOps ops={diffTokens(tokens, units, joiner).ops} joiner={joiner} lang={lang} />

const WpDiffOps: React.FC<{ ops: DiffOp[]; joiner: string; lang?: string }> = ({ ops, joiner, lang }) => (
  <div className={`wpx-diff ${lang === 'ja' ? 'jp' : ''}`} lang={lang}>
    {ops.map((o, i) => (
      <React.Fragment key={i}>
        {i > 0 && joiner}
        {o.t === 'eq' ? (
          <span>{o.s}</span>
        ) : o.t === 'del' ? (
          <del className="wpx-del">
            <span className="wpx-sr">bỏ </span>
            {o.s}
          </del>
        ) : (
          <ins className="wpx-ins">
            <span className="wpx-sr">thêm </span>
            {o.s}
          </ins>
        )}
      </React.Fragment>
    ))}
  </div>
)

const editCount = (ops: DiffOp[]) => ops.filter((o) => o.t !== 'eq').length

/** Bước "Viết câu": dịch cả câu Nhật → Việt và Việt → Nhật */
export const WritingView: React.FC<{ lessonId: string; exercises: WritingExercise[] }> = ({ lessonId, exercises }) => {
  const { progress, setWritingScore, addXp } = useProgress()
  // Lưu tạm theo bài để chuyển sang bước khác rồi quay lại vẫn làm tiếp được
  const k = `nihongo_wr_${lessonId}_${exercises.length}`
  const [filter, setFilter] = useSessionState<Filter>(`${k}_filter`, 'all')
  /** Danh sách chỉ số câu của lượt hiện tại */
  const [queue, setQueue] = useSessionState<number[]>(
    `${k}_queue`,
    () => exercises.map((_, i) => i),
    (q) => Array.isArray(q) && q.every((i) => i >= 0 && i < exercises.length),
  )
  const [pos, setPos] = useSessionState(`${k}_pos`, 0)
  const [input, setInput] = useSessionState(`${k}_input`, '')
  const [answers, setAnswers] = useSessionState<Record<number, Answer>>(`${k}_answers`, {})
  const [showHint, setShowHint] = useSessionState(`${k}_hint`, false)
  const inputRef = useRef<HTMLInputElement>(null)
  const best = progress.writing?.[lessonId]

  const readings = useKanjiReadings()

  const done = pos >= queue.length
  const idx = queue[pos]
  const ex = exercises[idx]
  const answer = idx !== undefined ? answers[idx] : undefined
  const { feedbackRef, nextRef } = useFeedbackReveal(!!answer)

  useEffect(() => {
    if (!done && !answer) inputRef.current?.focus()
  }, [pos, done, answer])

  const start = (f: Filter, only?: number[]) => {
    setFilter(f)
    setQueue(only ?? exercises.map((_, i) => i).filter((i) => f === 'all' || exercises[i].dir === f))
    setPos(0)
    setInput('')
    setAnswers({})
    setShowHint(false)
  }

  const check = () => {
    if (!ex || answer || !input.trim()) return
    let ok: boolean
    let close = false
    if (ex.dir === 'vj') ok = checkJapanese(input, ex, readings)
    else {
      const r = checkVietnamese(input, ex)
      ok = r.ok
      close = !ok && r.similarity >= 0.5
    }
    setAnswers((a) => ({ ...a, [idx]: { input, ok, close } }))
    if (ok) {
      sfx.correct(1)
      addXp(4)
    } else sfx.wrong()
  }

  const override = () => {
    setAnswers((a) => ({ ...a, [idx]: { ...a[idx], ok: true, overridden: true } }))
    addXp(4)
    sfx.correct(1)
  }

  const next = () => {
    const nextPos = pos + 1
    setPos(nextPos)
    setInput('')
    setShowHint(false)
    if (nextPos >= queue.length) {
      const correct = queue.filter((i) => answers[i]?.ok).length
      // Chỉ lưu điểm khi làm trọn bộ câu của bài
      if (filter === 'all' && queue.length === exercises.length) setWritingScore(lessonId, correct / queue.length)
      if (correct === queue.length) window.setTimeout(() => sfx.complete(), 250)
    }
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (answer) next()
    else check()
  }

  // Enter ở bất kỳ đâu khi đã chấm → câu tiếp theo
  useEffect(() => {
    if (!answer) return
    const onKey = (e: KeyboardEvent) => {
      // Trong ô nhập thì form tự xử lý; trên nút thì để nút tự bấm
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        next()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /** Câu sai nhưng chỉ lệch 1–2 chỗ → coi là "gần đúng" khi hiển thị (không đổi điểm) */
  const isNear = (i: number) => {
    const a = answers[i]
    if (!a || a.ok) return false
    if (a.close) return true
    if (exercises[i].dir !== 'vj') return false
    const ops = diffAnswer(a.input, exercises[i])
    return editCount(ops) <= 2 && ops.some((o) => o.t === 'eq')
  }

  const squares: WpSquare[] = queue.map((i, p) => {
    const a = answers[i]
    return {
      state: !a ? 'todo' : a.ok ? 'ok' : isNear(i) ? 'close' : 'bad',
      cur: !done && p === pos,
    }
  })
  const levels = [1, 2, 3]
    .map((level) => ({
      level,
      count: queue.filter((i) => exercises[i].level === level).length,
      desc: LEVEL_DESC[level],
    }))
    .filter((l) => l.count > 0)

  const filterBar = (
    <div className="wpx-top">
      <div className="wpx-chips" role="radiogroup" aria-label="Chiều dịch">
        {FILTERS.map(([f, label]) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={filter === f}
            className={`wpx-chip ${filter === f ? 'on' : ''}`}
            onClick={() => start(f)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )

  const side = (
    <div className="wpx-aside">
      <WpProgress title="Dịch câu · tiến độ" squares={squares} best={best} showClose levels={levels} />
      <WpTip title={!ex || ex.dir === 'vj' ? 'Gõ thế nào cũng được' : 'Chấm gần đúng'}>
        {!ex || ex.dir === 'vj' ? (
          <>
            Gõ kana, kanji hay romaji đều chấm được: <span lang="ja" className="jp">kore wa hon desu</span> tự thành{' '}
            <span lang="ja" className="jp">これは ほんです</span>. Không cần dấu câu.
          </>
        ) : (
          <>Câu dịch tiếng Việt được chấm gần đúng — nếu ý bạn đúng mà máy chấm sai, bấm “Tôi đúng mà”.</>
        )}
      </WpTip>
    </div>
  )

  if (done) {
    const correct = queue.filter((i) => answers[i]?.ok).length
    const wrong = queue.filter((i) => !answers[i]?.ok)
    const perfect = correct === queue.length
    return (
      <div className="wpx">
        {filterBar}
        <div className="wpx-grid">
          <section className="wpx-card wpx-main wpx-result" aria-label="Kết quả">
            <Mascot mood={perfect ? 'happy' : correct / queue.length >= 0.5 ? 'hello' : 'oops'} size={110} />
            <h3 className="wpx-h2">
              Đúng {correct}/{queue.length} câu{perfect ? ' — xuất sắc! 🎉' : ''}
            </h3>
            <div className="wpx-actions center">
              {wrong.length > 0 && (
                <button type="button" className="wpx-btn red" onClick={() => start(filter, wrong)}>
                  <RotateCcw size={18} aria-hidden="true" /> Làm lại {wrong.length} câu sai
                </button>
              )}
              <button type="button" className="wpx-btn ghost" onClick={() => start(filter)}>
                <RotateCcw size={18} aria-hidden="true" /> Làm lại từ đầu
              </button>
            </div>
            {wrong.length > 0 && (
              <div className="wpx-review">
                <h4 className="wpx-h3">Xem lại câu sai</h4>
                {wrong.map((i) => {
                  const e = exercises[i]
                  return (
                    <div key={i} className="wpx-review-item">
                      <p className={`wpx-review-q ${e.dir === 'jv' ? 'jp' : ''}`}>
                        {e.dir === 'vj' ? e.vi : <Ruby text={e.jp} />}
                      </p>
                      <div className="wpx-review-row">
                        <span className="wpx-label">Bạn viết</span>
                        {answers[i]?.input ? (
                          <WpDiffOps
                            ops={diffAnswer(answers[i].input, e)}
                            joiner={e.dir === 'vj' ? '' : ' '}
                            lang={e.dir === 'vj' ? 'ja' : 'vi'}
                          />
                        ) : (
                          '—'
                        )}
                      </div>
                      <div className="wpx-review-row">
                        <span className="wpx-label">Đáp án</span>
                        <span className={e.dir === 'vj' ? 'jp' : ''}>
                          {e.dir === 'vj' ? <Ruby text={e.jp} /> : e.vi}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
          {side}
        </div>
      </div>
    )
  }

  const isVJ = ex.dir === 'vj'
  const ops = answer && !answer.ok ? diffAnswer(answer.input, ex) : null
  const near = !!answer && !answer.ok && isNear(idx)

  return (
    <div className="wpx">
      {filterBar}
      <div className="wpx-grid">
        <section className="wpx-card wpx-main" aria-label="Câu đang làm">
          <div className="wpx-tags">
            <span className="wpx-tag dir">{isVJ ? 'Việt → Nhật' : 'Nhật → Việt'}</span>
            {ex.level && (
              <span className={`wpx-tag lv l${ex.level}`} title={LEVEL_DESC[ex.level]}>
                Mức {ex.level}
              </span>
            )}
            <span className="wpx-grow" />
            <span className="wpx-count">
              Câu {pos + 1}/{queue.length}
            </span>
          </div>

          <span className="wpx-direction">{isVJ ? 'Dịch sang tiếng Nhật' : 'Dịch sang tiếng Việt'}</span>
          {isVJ ? (
            <p className="wpx-prompt">{ex.vi}</p>
          ) : (
            <div className="wpx-prompt jp" lang="ja">
              <Ruby text={ex.jp} />
              <button
                type="button"
                className="wpx-play sm"
                onClick={() => speakSentence(rubySpeech(ex.jp), 0.85)}
                aria-label="Nghe câu"
                title="Nghe câu"
              >
                <Volume2 size={18} aria-hidden="true" />
              </button>
            </div>
          )}

          {ex.hint && !answer && (
            <div className="wpx-hint">
              {showHint ? (
                <p>
                  <Lightbulb size={16} aria-hidden="true" /> {ex.hint}
                </p>
              ) : (
                <button type="button" className="wpx-link" onClick={() => setShowHint(true)}>
                  <Lightbulb size={16} aria-hidden="true" /> Xem gợi ý
                </button>
              )}
            </div>
          )}

          <form onSubmit={onSubmit} className="wpx-form">
            <label className="wpx-label" htmlFor={`${k}-input`}>
              Bạn viết
            </label>
            <div className="wpx-form-row">
              <input
                id={`${k}-input`}
                ref={inputRef}
                className={`wpx-input ${isVJ ? 'jp' : ''} ${answer ? (answer.ok ? 'ok' : 'bad') : ''}`}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                readOnly={!!answer}
                lang={isVJ ? 'ja' : 'vi'}
                placeholder={isVJ ? 'Gõ tiếng Nhật (kana, kanji hoặc romaji)…' : 'Gõ câu tiếng Việt…'}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
              />
              {!answer && (
                <button type="submit" className="wpx-btn red" disabled={!input.trim()}>
                  Kiểm tra
                </button>
              )}
            </div>
          </form>

          {answer && (
            <div ref={feedbackRef} className="wpx-feedback">
              <div className={`wpx-fb ${answer.ok ? 'ok' : 'no'}`} role="status">
                <Mascot mood={answer.ok ? 'happy' : near ? 'think' : 'oops'} size={48} still className="wpx-fb-mascot" />
                <div className="wpx-fb-body">
                  <b className="wpx-fb-title">
                    {answer.ok
                      ? answer.overridden
                        ? 'Đã tính là đúng'
                        : 'Chính xác!'
                      : near
                        ? 'Gần đúng rồi — xem chỗ khác bên dưới'
                        : 'Chưa đúng — so với đáp án nhé'}
                  </b>
                  {ops && (
                    <>
                      <WpDiffOps ops={ops} joiner={isVJ ? '' : ' '} lang={isVJ ? 'ja' : 'vi'} />
                      <span className="wpx-fb-note">
                        <del className="wpx-del">Gạch đỏ</del> là chỗ thừa / sai, <ins className="wpx-ins">chữ xanh</ins>{' '}
                        là chỗ cần có.
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="wpx-answer">
                <span className="wpx-label">{answer.ok ? 'Đáp án mẫu' : 'Đáp án'}</span>
                <div className="wpx-answer-row">
                  {isVJ ? (
                    <span className="wpx-answer-main jp" lang="ja">
                      <Ruby text={ex.jp} />
                    </span>
                  ) : (
                    <span className="wpx-answer-main">{ex.vi}</span>
                  )}
                  <button
                    type="button"
                    className="wpx-play"
                    onClick={() => speakSentence(rubySpeech(ex.jp), 0.85)}
                    aria-label="Nghe câu tiếng Nhật"
                    title="Nghe câu tiếng Nhật"
                  >
                    <Volume2 size={18} aria-hidden="true" />
                  </button>
                </div>
                {isVJ && rubyKana(ex.jp) !== rubyPlain(ex.jp) && (
                  <p className="wpx-answer-sub jp" lang="ja">
                    {rubyKana(ex.jp)}
                  </p>
                )}
                {!isVJ && ex.acceptVi && ex.acceptVi.length > 0 && (
                  <p className="wpx-answer-sub">Cách dịch khác: {ex.acceptVi.join(' · ')}</p>
                )}
                {isVJ && ex.acceptJp && ex.acceptJp.length > 0 && (
                  <p className="wpx-answer-sub" lang="ja">
                    Cũng đúng: {ex.acceptJp.join('　')}
                  </p>
                )}
              </div>

              <div className="wpx-actions">
                {!answer.ok && (
                  <button type="button" className="wpx-btn ghost" onClick={override}>
                    <Check size={18} aria-hidden="true" /> Tôi đúng mà
                  </button>
                )}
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
