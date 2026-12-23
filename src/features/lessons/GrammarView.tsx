import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Lightbulb, PenLine, Volume2, X } from 'lucide-react'
import { Ruby } from '@/components/ui/Ruby'
import { Mascot } from '@/components/mascot/Mascot'
import { rubySpeech } from '@/services/lessons'
import { normJa, romajiToHira } from '@/services/sentenceCheck'
import { sfx } from '@/services/sound'
import { speakSentence } from '@/services/vocabularyService'
import type { GrammarPoint } from '@/types'
import './GrammarView.css'

/* =========================================================================
 * Phân tích công thức: tách `structure` (vd. "N1 ＋ は ＋ N2 ＋ が ＋ tính từ ＋ です")
 * thành các mảnh có màu — chỗ trống (N1, tính từ…), trợ từ (は, が…) và phần cố định (です…)
 * ========================================================================= */

/** Trợ từ được tô riêng; chuỗi dài đặt trước để から không bị tách thành か */
const PARTICLES = ['から', 'まで', 'より', 'は', 'が', 'を', 'に', 'で', 'へ', 'と', 'も', 'の', 'や', 'か']
const TONES = ['indigo', 'matcha', 'gold', 'sakura'] as const
type Tone = (typeof TONES)[number]

type Chunk =
  | { kind: 'slot'; text: string; main: string; sub?: string; tone: Tone }
  | { kind: 'particle'; text: string }
  | { kind: 'fixed'; text: string }

/** Chỉ gồm kana (và dấu phân cách) → phần cố định của mẫu */
const KANA_ONLY = /^[\u3040-\u30ff\s／（）()、・〜]+$/

function parseFormula(p: GrammarPoint): Chunk[] {
  const src = p.structure ?? p.pattern
  const raw = p.structure ? src.split(/[＋+]/) : src.split(/\s+/)
  const out: Chunk[] = []
  let slots = 0
  const pushText = (t: string) => {
    let text = t.trim()
    // "（N ＋ を）" bị cắt đôi → bỏ ngoặc lẻ
    const open = (text.match(/[（(]/g) ?? []).length
    if (open !== (text.match(/[)）]/g) ?? []).length) text = text.replace(/[（）()]/g, '').trim()
    if (!text) return
    if (PARTICLES.includes(text)) return void out.push({ kind: 'particle', text })
    // "から、Kết quả" → trợ từ から + phần sau
    const lead = PARTICLES.find((x) => text.startsWith(x + '、'))
    if (lead) {
      out.push({ kind: 'particle', text: lead })
      pushText(text.slice(lead.length + 1))
      return
    }
    if (KANA_ONLY.test(text)) return void out.push({ kind: 'fixed', text })
    const m = /^([^（(].*?)\s*[（(]([^（）()]+)[)）]$/.exec(text)
    out.push({
      kind: 'slot',
      text,
      main: m ? m[1] : text,
      sub: m ? m[2] : undefined,
      tone: TONES[slots++ % TONES.length],
    })
  }
  raw.forEach(pushText)
  return out
}

/** Các cách viết thay thế của một mảnh cố định: "じゃ ありません（では ありません）" → [じゃありません, ではありません] */
const fixedAlts = (text: string) =>
  text
    .split(/[／（）()]/)
    .map((s) => s.replace(/\s+/g, ''))
    .filter(Boolean)

/* ---------- Tô màu câu ví dụ theo công thức ---------- */

interface Seg {
  text: string
  tone?: Tone
  particle?: string
  /** vị trí trong chuỗi gốc (để làm câu đục lỗ) */
  at?: number
}

/** Đánh dấu ký tự nằm ngoài {漢字|かな} */
function outsideMask(s: string): boolean[] {
  const mask: boolean[] = []
  let depth = 0
  for (const c of s) {
    if (c === '{') depth++
    mask.push(depth === 0)
    if (c === '}') depth = Math.max(0, depth - 1)
  }
  return mask
}

function findParticle(s: string, mask: boolean[], p: string): number[] {
  const res: number[] = []
  let i = s.indexOf(p)
  while (i !== -1) {
    let ok = true
    for (let k = i; k < i + p.length; k++) if (!mask[k]) ok = false
    // で của です／でした… không phải trợ từ
    if (p === 'で' && /[すし]/.test(s[i + p.length] ?? '')) ok = false
    if (ok) res.push(i)
    i = s.indexOf(p, i + p.length)
  }
  return res
}

/**
 * Tách câu ví dụ theo trợ từ của công thức. Chỉ tô khi số trợ từ trong câu khớp đúng
 * với công thức (không mơ hồ); nếu không thì trả null để hiện câu bình thường.
 */
function segmentExample(jp: string, chunks: Chunk[]): Seg[] | null {
  const pIdx = chunks.map((c, i) => (c.kind === 'particle' ? i : -1)).filter((i) => i >= 0)
  if (!pIdx.length) return null
  const seq = pIdx.map((i) => chunks[i].text)
  const mask = outsideMask(jp)
  const hits: { at: number; p: string }[] = []
  for (const p of new Set(seq)) {
    const found = findParticle(jp, mask, p)
    if (found.length !== seq.filter((x) => x === p).length) return null
    found.forEach((at) => hits.push({ at, p }))
  }
  hits.sort((a, b) => a.at - b.at)
  if (hits.some((h, k) => h.p !== seq[k])) return null

  const toneOf = (group: Chunk[]) => (group.length === 1 && group[0].kind === 'slot' ? group[0].tone : undefined)
  const segs: Seg[] = []
  let from = 0
  hits.forEach((h, k) => {
    const group = chunks.slice(k === 0 ? 0 : pIdx[k - 1] + 1, pIdx[k])
    const text = jp.slice(from, h.at)
    if (text) segs.push({ text, tone: toneOf(group) })
    segs.push({ text: h.p, particle: h.p, at: h.at })
    from = h.at + h.p.length
  })
  const rest = jp.slice(from)
  if (rest) {
    const group = chunks.slice(pIdx[pIdx.length - 1] + 1)
    const tone = toneOf(group)
    const last = group[group.length - 1]
    if (tone) segs.push({ text: rest, tone })
    else if (group.length === 2 && group[0].kind === 'slot' && last?.kind === 'fixed') {
      // "痛いです。" → tô "痛い", để "です。" trơn
      const m = /^(.*?)([。？！?!]*)$/.exec(rest)!
      const tail = fixedAlts(last.text).find((a) => m[1].endsWith(a))
      if (tail && m[1].length > tail.length) {
        segs.push({ text: m[1].slice(0, -tail.length), tone: group[0].tone })
        segs.push({ text: tail + m[2] })
      } else segs.push({ text: rest })
    } else segs.push({ text: rest })
  }
  return segs
}

const particleClass = (p: string) => (p === 'は' ? 'gv-p-ink' : 'gv-p-red')

const ColoredSentence: React.FC<{ jp: string; segs: Seg[] | null }> = ({ jp, segs }) =>
  segs ? (
    <>
      {segs.map((s, i) =>
        s.particle ? (
          <b key={i} className={`gv-ex-p ${particleClass(s.particle)}`}>
            {s.text}
          </b>
        ) : s.tone ? (
          <span key={i} className={`gv-ex-slot gv-t-${s.tone}`}>
            <Ruby text={s.text} />
          </span>
        ) : (
          <Ruby key={i} text={s.text} />
        ),
      )}
    </>
  ) : (
    <Ruby text={jp} />
  )

/* ---------- Câu tự kiểm tra ---------- */

type Quiz =
  | { kind: 'particle'; jp: string; vi: string; before: string; after: string; answer: string; options: string[] }
  | { kind: 'meaning'; jp: string; vi: string; answer: string; options: string[] }

/** Trợ từ dễ thay cho nhau (は／が／も…) không dùng làm phương án sai, để câu hỏi luôn chỉ có một đáp án */
const CONFUSABLE: Record<string, string[]> = {
  は: ['が', 'も'],
  が: ['は', 'も'],
  も: ['は', 'が'],
  に: ['へ'],
  へ: ['に'],
  から: ['まで'],
  まで: ['から'],
}
const DISTRACTORS = ['を', 'に', 'で', 'の', 'と', 'へ', 'が', 'は', 'から', 'まで']

const rotate = <T,>(arr: T[], n: number) => arr.map((_, i) => arr[(i + n) % arr.length])

function buildQuiz(points: GrammarPoint[], idx: number, chunks: Chunk[]): Quiz | null {
  const p = points[idx]
  // 1. Đục lỗ một trợ từ của mẫu trong câu ví dụ (ưu tiên câu cuối, trợ từ không phải は)
  for (let e = p.examples.length - 1; e >= 0; e--) {
    const ex = p.examples[e]
    const segs = segmentExample(ex.jp, chunks)
    if (!segs) continue
    const ps = segs.filter((s) => s.particle)
    const pick = [...ps].reverse().find((s) => s.particle !== 'は') ?? ps[ps.length - 1]
    if (!pick || pick.at === undefined) continue
    const answer = pick.particle!
    const bad = new Set([answer, ...(CONFUSABLE[answer] ?? [])])
    const wrong = DISTRACTORS.filter((d) => !bad.has(d)).slice(0, 3)
    return {
      kind: 'particle',
      jp: ex.jp,
      vi: ex.vi,
      before: ex.jp.slice(0, pick.at),
      after: ex.jp.slice(pick.at + answer.length),
      answer,
      options: rotate([answer, ...wrong], (idx + e + 1) % 4),
    }
  }
  // 2. Mẫu không có trợ từ: chọn nghĩa đúng của một câu ví dụ
  const ex = p.examples[p.examples.length - 1]
  if (!ex) return null
  const others = [
    ...points.flatMap((q, j) => (j === idx ? [] : q.examples.map((x) => x.vi))),
    ...p.examples.map((x) => x.vi),
  ].filter((v) => v !== ex.vi)
  const wrong = [...new Set(others)].slice(0, 2)
  if (!wrong.length) return null
  return { kind: 'meaning', jp: ex.jp, vi: ex.vi, answer: ex.vi, options: rotate([ex.vi, ...wrong], idx % (wrong.length + 1)) }
}

/* ---------- Thử đặt câu: kiểm tra nhẹ trợ từ / đuôi câu của mẫu ---------- */

interface TryCheck {
  label: string
  ok: boolean
}

function checkTry(input: string, chunks: Chunk[]): TryCheck[] {
  const latin = /[a-z]/i.test(input)
  const s = normJa(latin ? romajiToHira(input) : input).replace(/\s+/g, '')
  // gõ romaji thì は／へ／を thường ra わ／え／お
  const READ: Record<string, string> = { は: 'わ', へ: 'え', を: 'お' }
  const checks: TryCheck[] = []
  const seen = new Set<string>()
  for (const c of chunks) {
    if (c.kind === 'particle' && !seen.has(c.text)) {
      seen.add(c.text)
      const ok = s.includes(c.text) || (latin && !!READ[c.text] && s.includes(READ[c.text]))
      checks.push({ label: `Có trợ từ ${c.text}`, ok })
    } else if (c.kind === 'fixed') {
      const alts = fixedAlts(c.text)
      if (!alts.length) continue
      checks.push({ label: `Có ${alts.join(' / ')}`, ok: alts.some((a) => s.includes(normJa(a))) })
    }
  }
  return checks
}

const speak = (jp: string) => speakSentence(rubySpeech(jp), 0.85)

const PlayBtn: React.FC<{ jp: string; label: string; small?: boolean }> = ({ jp, label, small }) => (
  <button type="button" className={`gv-play${small ? ' sm' : ''}`} onClick={() => speak(jp)} aria-label={label} title={label}>
    <Volume2 size={small ? 16 : 18} aria-hidden="true" />
  </button>
)

/* =========================================================================
 * Công thức dạng viên màu
 * ========================================================================= */
const Formula: React.FC<{ chunks: Chunk[]; compact?: boolean }> = ({ chunks, compact }) => (
  <div className={`gv-formula${compact ? ' compact' : ''}`}>
    {chunks.map((c, i) =>
      c.kind === 'slot' ? (
        <span key={i} className={`gv-pill slot gv-t-${c.tone}`}>
          <b>{c.main}</b>
          {c.sub && !compact && <small>{c.sub}</small>}
        </span>
      ) : c.kind === 'particle' ? (
        <span key={i} className={`gv-pill part ${particleClass(c.text)}`} lang="ja">
          {c.text}
        </span>
      ) : (
        <span key={i} className="gv-pill fixed" lang="ja">
          {c.text}
        </span>
      ),
    )}
  </div>
)

/* =========================================================================
 * Bước "Ngữ pháp"
 * ========================================================================= */
export const GrammarView: React.FC<{ points: GrammarPoint[]; onSelfCheck?: () => void }> = ({ points, onSelfCheck }) => {
  const uid = useId()
  const [cur, setCur] = useState(0)
  const [picked, setPicked] = useState<Record<number, string>>({})
  /** Mẫu đang mở hết ví dụ (điện thoại chỉ hiện 2 ví dụ đầu) */
  const [moreFor, setMoreFor] = useState<number | null>(null)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  const formulas = useMemo(() => points.map(parseFormula), [points])
  // Đổi bài (points khác) thì làm lại từ đầu
  const [seen, setSeen] = useState(points)
  if (seen !== points) {
    setSeen(points)
    setCur(0)
    setPicked({})
    setMoreFor(null)
  }
  const quizzes = useMemo(() => points.map((_, i) => buildQuiz(points, i, formulas[i])), [points, formulas])

  const resolved = (i: number) => !quizzes[i] || picked[i] !== undefined
  const allDone = points.length > 0 && points.every((_, i) => resolved(i))
  const correctCount = points.filter((_, i) => quizzes[i] && picked[i] === quizzes[i]!.answer).length
  const quizCount = quizzes.filter(Boolean).length

  // Báo bước đã xong khi mọi mẫu đã được tự kiểm tra (đúng, hoặc sai và đã xem đáp án)
  const fired = useRef(false)
  useEffect(() => {
    fired.current = false
  }, [points])
  useEffect(() => {
    if (allDone && !fired.current) {
      fired.current = true
      onSelfCheck?.()
    }
  }, [allDone, onSelfCheck])

  const i = Math.min(cur, points.length - 1)
  const p = points[i]
  if (!p) return null
  const chunks = formulas[i]
  const quiz = quizzes[i]

  const onTabKey = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const n = (i + d + points.length) % points.length
    setCur(n)
    tabRefs.current[n]?.focus()
  }

  const choose = (opt: string) => {
    if (!quiz || picked[i] !== undefined) return
    if (opt === quiz.answer) sfx.correct()
    else sfx.wrong()
    setPicked((m) => ({ ...m, [i]: opt }))
  }

  const next = points.findIndex((_, n) => !resolved(n))

  return (
    <div className="gv">
      <div className="gv-intro">
        <Mascot mood={allDone ? 'happy' : 'hello'} size={60} />
        <p className="gv-say">
          Bài này có <b>{points.length} mẫu câu</b>. Đọc công thức, bấm nghe ví dụ, rồi làm <b>Tự kiểm tra</b>
          {quizCount > 1 ? ` cho cả ${quizCount} mẫu` : ''} là xong bước này.
        </p>
      </div>

      {points.length > 1 && (
        <div className={`gv-tabs${points.length > 2 ? ' many' : ''}`} role="tablist" aria-label="Mẫu câu của bài" onKeyDown={onTabKey}>
          {points.map((q, n) => {
            const on = n === i
            return (
              <button
                key={n}
                ref={(el) => {
                  tabRefs.current[n] = el
                }}
                type="button"
                role="tab"
                id={`${uid}-tab-${n}`}
                aria-selected={on}
                aria-controls={`${uid}-panel`}
                tabIndex={on ? 0 : -1}
                className={`gv-tab${on ? ' on' : ''}`}
                onClick={() => setCur(n)}
              >
                <span className="gv-tab-num">{n + 1}</span>
                <span className="gv-tab-txt">
                  <b lang="ja">{q.pattern}</b>
                  <span className="gv-tab-m">{q.meaning}</span>
                  <small className={`gv-tab-st${resolved(n) ? ' ok' : ''}`}>
                    {resolved(n) ? '✓ Đã tự kiểm tra' : 'Chưa làm'}
                  </small>
                </span>
                {resolved(n) ? (
                  <span className="gv-tab-ck" aria-label="Đã tự kiểm tra">
                    <Check size={14} strokeWidth={3.5} aria-hidden="true" />
                  </span>
                ) : (
                  <span className="gv-tab-todo">Chưa làm</span>
                )}
              </button>
            )
          })}
        </div>
      )}

      <div className="gv-grid">
        <section
          className="gv-card gv-main"
          id={`${uid}-panel`}
          role={points.length > 1 ? 'tabpanel' : undefined}
          aria-labelledby={points.length > 1 ? `${uid}-tab-${i}` : undefined}
          aria-label={points.length > 1 ? undefined : `Mẫu câu ${i + 1}`}
        >
          <div>
            <span className="gv-tag red">MẪU CÂU {i + 1}</span>
            <h2 className="gv-title">
              <span lang="ja">{p.pattern}</span>
            </h2>
            <p className="gv-meaning">{p.meaning}</p>
          </div>

          <div className="gv-block">
            <span className="gv-label">CÔNG THỨC</span>
            <Formula chunks={chunks} />
          </div>

          <p className="gv-explain">{p.explain}</p>

          {p.note && (
            <div className="gv-note">
              <Lightbulb size={22} aria-hidden="true" />
              <div>
                <b>Dễ nhầm</b>
                <span>{p.note}</span>
              </div>
            </div>
          )}

          {p.examples.length > 0 && (
            <div className="gv-block">
              <span className="gv-label">VÍ DỤ · BẤM ĐỂ NGHE</span>
              <ul className="gv-examples" id={`${uid}-ex`}>
                {p.examples.map((e, j) => (
                  <li key={j} className={`gv-ex${j >= 2 && moreFor !== i ? ' gv-ex-extra' : ''}`}>
                    <PlayBtn jp={e.jp} label={`Nghe câu ${j + 1}`} />
                    <div className="gv-ex-body">
                      <div className="gv-ex-jp" lang="ja">
                        <ColoredSentence jp={e.jp} segs={segmentExample(e.jp, chunks)} />
                      </div>
                      <div className="gv-ex-vi">{e.vi}</div>
                    </div>
                  </li>
                ))}
              </ul>
              {p.examples.length > 2 && moreFor !== i && (
                <button
                  type="button"
                  className="gv-more"
                  aria-controls={`${uid}-ex`}
                  aria-expanded={false}
                  onClick={() => setMoreFor(i)}
                >
                  + {p.examples.length - 2} ví dụ nữa
                </button>
              )}
            </div>
          )}
        </section>

        <div className="gv-side">
          <section className="gv-card gv-check" aria-label="Tự kiểm tra">
            <div className="gv-check-head">
              <h2 className="gv-h3">Tự kiểm tra</h2>
              {quizCount > 0 && (
                <span className="gv-tag green">
                  {correctCount}/{quizCount} đúng
                </span>
              )}
            </div>

            {quiz && (
              <QuizBlock
                key={`q${i}`}
                quiz={quiz}
                chosen={picked[i]}
                onChoose={choose}
                onNext={next >= 0 && next !== i ? () => setCur(next) : undefined}
                nextLabel={next >= 0 ? `Sang mẫu ${next + 1}` : ''}
              />
            )}

            <div className="gv-divider" />

            <TryBlock key={`t${i}`} point={p} chunks={chunks} />
          </section>

          <section className="gv-card gv-tip">
            <PenLine size={24} aria-hidden="true" />
            <span>
              {points.length > 1 ? 'Các mẫu câu này' : 'Mẫu câu này'} sẽ được dùng lại ở bước <b>Viết câu</b>. Ở đó có
              bảng tóm tắt để tra nhanh.
            </span>
          </section>
        </div>
      </div>
    </div>
  )
}

const QuizBlock: React.FC<{
  quiz: Quiz
  chosen?: string
  onChoose: (o: string) => void
  onNext?: () => void
  nextLabel: string
}> = ({ quiz, chosen, onChoose, onNext, nextLabel }) => {
  const done = chosen !== undefined
  const ok = chosen === quiz.answer
  const isParticle = quiz.kind === 'particle'
  return (
    <div className="gv-block">
      <span className="gv-label">CÂU 1 · {isParticle ? 'CHỌN TRỢ TỪ' : 'CHỌN NGHĨA ĐÚNG'}</span>
      <div className="gv-q-jp" lang="ja">
        {isParticle ? (
          <>
            <Ruby text={quiz.before} />
            <span className={`gv-blank${done ? (ok ? ' ok' : ' no') : ''}`} aria-label={done ? quiz.answer : 'chỗ trống'}>
              {done ? quiz.answer : '\u00a0'}
            </span>
            <Ruby text={quiz.after} />
          </>
        ) : (
          <Ruby text={quiz.jp} />
        )}
        <PlayBtn jp={quiz.jp} label="Nghe câu này" small />
      </div>
      {isParticle && <div className="gv-q-vi">{quiz.vi}</div>}

      <div className={`gv-opts${isParticle ? ' particles' : ''}`} role="group" aria-label="Các phương án">
        {quiz.options.map((o) => {
          const state = !done ? '' : o === quiz.answer ? ' right' : o === chosen ? ' wrong' : ' dim'
          return (
            <button
              key={o}
              type="button"
              className={`gv-opt${state}`}
              aria-pressed={chosen === o}
              disabled={done}
              onClick={() => onChoose(o)}
              lang={isParticle ? 'ja' : undefined}
            >
              {o}
            </button>
          )
        })}
      </div>

      {done && (
        <div className={`gv-fb ${ok ? 'ok' : 'no'}`} role="status">
          {ok ? <Check size={20} strokeWidth={2.6} aria-hidden="true" /> : <X size={20} strokeWidth={2.6} aria-hidden="true" />}
          <span>
            <b>{ok ? 'Chính xác!' : `Chưa đúng · đáp án là ${isParticle ? quiz.answer : 'câu tô xanh'}`}</b>
            {isParticle ? (
              <>
                <span className="gv-fb-jp" lang="ja">
                  <Ruby text={quiz.jp} />
                </span>{' '}
                {quiz.vi}
              </>
            ) : (
              quiz.vi
            )}
          </span>
        </div>
      )}
      {done && onNext && (
        <button type="button" className="gv-btn ghost" onClick={onNext}>
          {nextLabel}
        </button>
      )}
    </div>
  )
}

const TryBlock: React.FC<{ point: GrammarPoint; chunks: Chunk[] }> = ({ point, chunks }) => {
  const id = useId()
  const [text, setText] = useState('')
  const [checks, setChecks] = useState<TryCheck[] | null>(null)
  const [hint, setHint] = useState(false)
  const model = point.examples[0]

  const run = () => {
    if (!text.trim()) return
    setChecks(checkTry(text, chunks))
  }
  const allOk = checks && checks.length > 0 && checks.every((c) => c.ok)

  return (
    <div className="gv-block">
      <span className="gv-label">CÂU 2 · THỬ ĐẶT CÂU</span>
      <div className="gv-try-q">
        Tự đặt một câu theo mẫu <b lang="ja">{point.pattern}</b>
      </div>
      <label htmlFor={id} className="gv-try-lb">
        Gõ tiếng Nhật (kana, kanji hoặc romaji)
      </label>
      <input
        id={id}
        className="gv-input"
        lang="ja"
        value={text}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        onChange={(e) => {
          setText(e.target.value)
          setChecks(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) run()
        }}
      />
      <div className="gv-try-btns">
        {model && (
          <button type="button" className="gv-btn ghost" aria-expanded={hint} onClick={() => setHint((h) => !h)}>
            Gợi ý
          </button>
        )}
        <button type="button" className="gv-btn indigo grow gv-try-go" onClick={run} disabled={!text.trim()}>
          Kiểm tra
        </button>
      </div>

      {hint && model && (
        <div className="gv-hint">
          <span lang="ja">
            <Ruby text={model.jp} />
          </span>
          <span className="gv-ex-vi">{model.vi}</span>
        </div>
      )}

      {checks && (
        <div className={`gv-fb ${allOk ? 'ok' : checks.length ? 'no' : 'info'}`} role="status">
          <span>
            {checks.length === 0 ? (
              <>
                <b>Đã ghi nhận</b>Mẫu này không có trợ từ cố định để máy dò, hãy tự so với các ví dụ bên cạnh.
              </>
            ) : (
              <>
                <b>{allOk ? 'Câu của bạn có đủ phần chính của mẫu!' : 'Còn thiếu phần của mẫu'}</b>
                <ul className="gv-try-list">
                  {checks.map((c, k) => (
                    <li key={k} className={c.ok ? 'ok' : 'no'}>
                      {c.ok ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : <X size={14} strokeWidth={3} aria-hidden="true" />}
                      <span lang="ja">{c.label}</span>
                    </li>
                  ))}
                </ul>
                <small>Máy chỉ dò trợ từ và đuôi câu, chưa chấm nghĩa hay từ vựng.</small>
              </>
            )}
          </span>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
 * Dải chip mẫu câu (đầu bước Viết câu): bấm một chip để xem công thức + một ví dụ
 * ========================================================================= */
export const GrammarChips: React.FC<{ points: GrammarPoint[] }> = ({ points }) => {
  const uid = useId()
  const [open, setOpen] = useState<number | null>(null)
  const formulas = useMemo(() => points.map(parseFormula), [points])
  if (!points.length) return null
  const p = open !== null ? points[open] : undefined
  const ex = p?.examples[0]
  return (
    <div className="gv-chips-wrap">
      <div className="gv-chips" role="group" aria-label="Mẫu câu của bài">
        <span className="gv-chips-lb">
          Mẫu<span className="gv-chips-lb-x"> câu</span>
        </span>
        {points.map((q, n) => (
          <button
            key={n}
            type="button"
            className={`gv-chip${open === n ? ' on' : ''}`}
            aria-expanded={open === n}
            aria-controls={`${uid}-pop`}
            onClick={() => setOpen((o) => (o === n ? null : n))}
          >
            <b lang="ja">{q.pattern}</b>
            <span className="gv-chip-m">{q.meaning}</span>
            <ChevronDown size={16} aria-hidden="true" className="gv-chip-caret" />
          </button>
        ))}
      </div>
      {p && open !== null && (
        <div className="gv-pop" id={`${uid}-pop`}>
          <div className="gv-pop-head">
            <b lang="ja">{p.pattern}</b>
            <span>{p.meaning}</span>
            <button type="button" className="gv-pop-x" onClick={() => setOpen(null)} aria-label="Đóng">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <Formula chunks={formulas[open]} compact />
          {ex && (
            <div className="gv-ex">
              <PlayBtn jp={ex.jp} label="Nghe câu ví dụ" small />
              <div className="gv-ex-body">
                <div className="gv-ex-jp sm" lang="ja">
                  <ColoredSentence jp={ex.jp} segs={segmentExample(ex.jp, formulas[open])} />
                </div>
                <div className="gv-ex-vi">{ex.vi}</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** Khung "Mẫu câu" bên cạnh bước Viết câu: xem lại nhanh từng mẫu của bài mà không phải rời bài tập */
export const GrammarAside: React.FC<{ points: GrammarPoint[] }> = ({ points }) => {
  const [i, setI] = useState(0)
  const p = points[Math.min(i, points.length - 1)]
  if (!p) return null
  return (
    <aside className="gr-aside" aria-label="Mẫu câu của bài">
      <div className="gr-aside-top">
        <span className="gr-aside-tag">Mẫu câu</span>
        {points.length > 1 && (
          <div className="gr-aside-tabs" role="tablist" aria-label="Chọn mẫu câu">
            {points.map((_, n) => (
              <button
                key={n}
                role="tab"
                aria-selected={n === i}
                className={n === i ? 'on' : ''}
                onClick={() => setI(n)}
                title={points[n].pattern}
              >
                {n + 1}
              </button>
            ))}
          </div>
        )}
      </div>
      <h3 className="gr-aside-pattern" lang="ja">
        {p.pattern}
      </h3>
      <p className="gr-aside-meaning">{p.meaning}</p>
      {p.structure && (
        <div className="gr-aside-structure" lang="ja">
          {p.structure}
        </div>
      )}
      <p className="gr-aside-explain">{p.explain}</p>
      <ul className="gr-aside-examples">
        {p.examples.slice(0, 3).map((e, j) => (
          <li key={j}>
            <button onClick={() => speakSentence(rubySpeech(e.jp), 0.85)} title="Nghe câu này" lang="ja">
              <Ruby text={e.jp} />
            </button>
            <span>{e.vi}</span>
          </li>
        ))}
      </ul>
    </aside>
  )
}
