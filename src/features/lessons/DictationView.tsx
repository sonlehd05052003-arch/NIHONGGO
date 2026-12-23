import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Turtle, Check, X, Lightbulb, RotateCcw, ArrowRight, Volume2, ChevronDown } from 'lucide-react'
import { Ruby } from '@/components/ui/Ruby'
import { Mascot } from '@/components/mascot/Mascot'
import { useSessionState } from '@/hooks/useSessionState'
import { useKanjiReadings } from '@/hooks/useKanjiReadings'
import { useProgress } from '@/hooks/useProgress'
import { PHONE_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'
import { useFeedbackReveal } from '@/hooks/useFeedbackReveal'
import { rubyKana, rubyPlain, rubySpeech } from '@/services/lessons'
import { checkJapanese, normJa, romajiToHira } from '@/services/sentenceCheck'
import { sfx } from '@/services/sound'
import { speakSentence } from '@/services/vocabularyService'
import type { Reading } from '@/types'
import './ReadListen.css'

interface Sentence {
  jp: string
  vi: string
}

/** Bỏ tên người nói ở đầu câu thoại: "リン：…", "{田中|たなか}：…" */
const stripSpeaker = (s: string) => s.replace(/^(?:\{[^}]*\}|[^：:{}。]){1,10}[：:]\s*/, '')

/** Tách hội thoại thành từng câu ngắn để nghe chép */
export function dictationSentences(reading: Reading): Sentence[] {
  const out: Sentence[] = []
  for (const l of reading.lines) {
    const body = stripSpeaker(l.jp)
    const parts = body.match(/[^。！？!?]+[。！？!?]*/g) ?? [body]
    // Nghĩa tách theo câu nếu khớp số câu tiếng Nhật, không thì dùng nghĩa cả dòng
    const viBody = body !== l.jp ? l.vi.replace(/^[^:：]{1,20}[:：]\s+/, '') : l.vi
    const viParts = viBody.split(/(?<=[.!?…])\s+/)
    const split = parts.length > 1 && viParts.length === parts.length
    parts.forEach((p, i) => {
      const jp = p.trim()
      if (normJa(rubyKana(jp)).length >= 3) out.push({ jp, vi: split ? viParts[i] : viBody })
    })
  }
  return out
}

interface Answer {
  input: string
  ok: boolean
  overridden?: boolean
}

/* ---------- So từng chữ: đúng (xanh) / gõ sai (đỏ, gạch) / còn thiếu ---------- */

type DiffKind = 'ok' | 'bad' | 'miss'
const SAME_SOUND: Record<string, string> = { は: 'わ', へ: 'え', を: 'お' }
const sameKana = (x: string, y: string) => x === y || SAME_SOUND[x] === y || SAME_SOUND[y] === x
const HAS_KANJI = /[\u3400-\u9fff]/

/** Ghép câu gõ (kana / romaji) với cách đọc đáp án; gõ có chữ Hán thì không so từng chữ được → null */
function charDiff(input: string, answerKana: string): { ch: string; t: DiffKind }[] | null {
  const raw = input.trim()
  if (HAS_KANJI.test(raw)) return null
  const a = [...normJa(/[a-z]/i.test(raw) ? raw.split(/\s+/).map(romajiToHira).join('') : raw)]
  const b = [...normJa(answerKana)]
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      dp[i][j] = sameKana(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const out: { ch: string; t: DiffKind }[] = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && sameKana(a[i], b[j])) {
      out.push({ ch: b[j], t: 'ok' })
      i++
      j++
    } else if (j >= b.length || (i < a.length && dp[i + 1][j] >= dp[i][j + 1])) {
      out.push({ ch: a[i], t: 'bad' })
      i++
    } else {
      out.push({ ch: b[j], t: 'miss' })
      j++
    }
  }
  return out
}

/** Sóng âm trang trí (chiều cao cố định cho đẹp) */
const WAVE = [8, 20, 32, 16, 40, 24, 12, 28, 36, 16, 24, 8, 20, 32, 12, 36, 24, 16, 28, 40, 20, 8, 24, 32, 16, 28, 12, 36, 20, 8, 24, 16]

/** Nghe từng câu của hội thoại trong bài rồi gõ lại — chấm tự động */
export const DictationView: React.FC<{
  lessonId: string
  reading: Reading
  /** Thẻ thêm ở cột phải (dưới danh sách câu) */
  aside?: React.ReactNode
}> = ({ lessonId, reading, aside }) => {
  const { progress, setDictationScore, addXp } = useProgress()
  const readings = useKanjiReadings()
  const sentences = useMemo(() => dictationSentences(reading), [reading])
  // Lưu tạm theo bài để chuyển sang bước khác rồi quay lại vẫn làm tiếp được
  const k = `nihongo_dict_${lessonId}_${sentences.length}`
  const [queue, setQueue] = useSessionState<number[]>(
    `${k}_queue`,
    () => sentences.map((_, i) => i),
    (q) => Array.isArray(q) && q.every((i) => i >= 0 && i < sentences.length),
  )
  const [pos, setPos] = useSessionState(`${k}_pos`, 0)
  const [input, setInput] = useSessionState(`${k}_input`, '')
  const [answers, setAnswers] = useSessionState<Record<number, Answer>>(`${k}_answers`, {})
  const [plays, setPlays] = useState(0)
  const [hint, setHint] = useSessionState(`${k}_hint`, false)
  const [allList, setAllList] = useState(false)
  /** Điện thoại: danh sách câu chỉ mở khi bấm */
  const phone = useMediaQuery(PHONE_QUERY)
  const [listOpen, setListOpen] = useState(false)
  /** Sóng âm đang "chạy" (chỉ để trang trí khi vừa bấm nghe) */
  const [waving, setWaving] = useState(false)
  const waveTimer = useRef<number | undefined>(undefined)
  const inputRef = useRef<HTMLInputElement>(null)
  const best = progress.dictation?.[lessonId]

  const done = pos >= queue.length
  const idx = queue[pos]
  const s = sentences[idx]
  const answer = idx !== undefined ? answers[idx] : undefined
  const { feedbackRef, nextRef } = useFeedbackReveal(!!answer)
  const kana = s ? rubyKana(s.jp) : ''

  const wave = (rate: number) => {
    window.clearTimeout(waveTimer.current)
    setWaving(true)
    waveTimer.current = window.setTimeout(() => setWaving(false), Math.min(9000, 600 + (normJa(kana).length * 160) / rate))
  }
  useEffect(() => () => window.clearTimeout(waveTimer.current), [])

  const play = (rate: number) => {
    if (!s) return
    speakSentence(rubySpeech(s.jp), rate)
    wave(rate)
    setPlays((n) => n + 1)
    if (!answer) inputRef.current?.focus()
  }

  // Câu mới: tự đọc một lần
  useEffect(() => {
    if (done || !s) return
    const t = window.setTimeout(() => {
      speakSentence(rubySpeech(s.jp), 0.85)
      wave(0.85)
    }, 250)
    return () => window.clearTimeout(t)
  }, [pos, done, s])

  const start = (only?: number[]) => {
    setQueue(only ?? sentences.map((_, i) => i))
    setPos(0)
    setInput('')
    setAnswers({})
    setPlays(0)
    setHint(false)
  }

  const check = () => {
    if (!s || answer || !input.trim()) return
    const ok = checkJapanese(input, { dir: 'vj', jp: s.jp, vi: s.vi }, readings)
    setAnswers((a) => ({ ...a, [idx]: { input, ok } }))
    if (ok) {
      sfx.correct(1)
      addXp(3)
    } else sfx.wrong()
  }

  const next = () => {
    const nextPos = pos + 1
    setPos(nextPos)
    setInput('')
    setPlays(0)
    setHint(false)
    if (nextPos >= queue.length && queue.length === sentences.length) {
      const correct = queue.filter((i) => answers[i]?.ok).length
      setDictationScore(lessonId, correct / queue.length)
      if (correct === queue.length) window.setTimeout(() => sfx.complete(), 250)
    }
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (answer) next()
    else check()
  }

  if (!sentences.length) return <p className="ld-hint">Bài này chưa có hội thoại để nghe chép.</p>

  /* ---------------- Cột phải: danh sách câu ---------------- */
  const LIST_MIN = 6
  const listLimit = allList ? queue.length : Math.max(LIST_MIN, pos + 3)
  const list = (
    <section className="rl-card rl-sec" aria-label="Các câu nghe chép">
      <div className="rl-sec-head">
        <h3 className="rl-h3">{queue.length} câu nghe chép</h3>
        {queue.length < sentences.length && <span className="rl-count">nghe lại câu sai</span>}
      </div>
      <ol className="rl-dlist">
        {queue.slice(0, listLimit).map((si, qi) => {
          const a = answers[si]
          const st = qi < pos || done ? (a?.ok ? 'ok' : 'bad') : qi === pos ? 'cur' : 'todo'
          const dots = Math.min(8, Math.max(3, Math.ceil(normJa(rubyKana(sentences[si].jp)).length / 3)))
          return (
            <li key={`${qi}-${si}`} className={`rl-dl ${st}`} aria-current={st === 'cur' ? 'step' : undefined}>
              <span className="rl-dl-n" aria-hidden="true">
                {st === 'ok' ? <Check size={12} strokeWidth={3.5} /> : st === 'bad' ? <X size={12} strokeWidth={3.5} /> : qi + 1}
              </span>
              {st === 'ok' || st === 'bad' ? (
                <span className="rl-dl-txt" lang="ja">
                  {rubyPlain(sentences[si].jp)}
                </span>
              ) : st === 'cur' ? (
                <span className="rl-dl-txt muted">Đang nghe…</span>
              ) : (
                <span className="rl-dl-txt muted" aria-label={`Câu ${qi + 1}`}>
                  {'● '.repeat(dots).trim()}
                </span>
              )}
              {st === 'bad' && <span className="rl-dl-tag">sai</span>}
              {st === 'ok' && a?.overridden && <span className="rl-dl-tag gold">tự chấm</span>}
            </li>
          )
        })}
        {queue.length > LIST_MIN && (listLimit < queue.length || allList) && (
          <li>
            <button type="button" className="rl-chip sm" onClick={() => setAllList((v) => !v)} aria-expanded={allList}>
              {allList ? 'Thu gọn' : `+ ${queue.length - listLimit} câu nữa`}
            </button>
          </li>
        )}
      </ol>
    </section>
  )

  const side = (
    <div className="rl-side">
      {list}
      {aside}
    </div>
  )

  if (done) {
    const correct = queue.filter((i) => answers[i]?.ok).length
    const wrong = queue.filter((i) => !answers[i]?.ok)
    const all = correct === queue.length
    return (
      <div className="rl-grid">
        <section className="rl-card rl-dict" aria-label="Kết quả nghe chép">
          <div className={`rl-result ${all ? 'perfect' : ''}`}>
            <Mascot mood={all ? 'happy' : correct >= queue.length / 2 ? 'hello' : 'oops'} size={96} />
            <h3 className="rl-h2">
              Nghe đúng {correct}/{queue.length} câu{all ? ' — tai bạn tốt lắm! 🎉' : ''}
            </h3>
            {best !== undefined && <span className="rl-count">Tốt nhất: {Math.round(best * 100)}%</span>}
            <div className="rl-actions center">
              {wrong.length > 0 && (
                <button type="button" className="rl-btn red" onClick={() => start(wrong)}>
                  <RotateCcw size={16} /> Nghe lại {wrong.length} câu sai
                </button>
              )}
              <button type="button" className="rl-btn ghost" onClick={() => start()}>
                <RotateCcw size={16} /> Làm lại từ đầu
              </button>
            </div>
          </div>
        </section>
        {side}
      </div>
    )
  }

  const diff = answer && !answer.ok ? charDiff(answer.input, kana) : null
  const misses = diff ? diff.filter((c) => c.t !== 'ok').length : 0
  const waveSplit = Math.round((WAVE.length * pos) / queue.length)

  const diffEls = diff?.map((c, i) =>
    c.t === 'ok' ? (
      <span key={i} className="rl-d-ok">
        {c.ch}
      </span>
    ) : c.t === 'bad' ? (
      <del key={i} className="rl-d-bad" title="Gõ sai / thừa">
        {c.ch}
      </del>
    ) : (
      <ins key={i} className="rl-d-miss" title="Còn thiếu">
        {c.ch}
      </ins>
    ),
  )

  const verdict = answer
    ? answer.ok
      ? answer.overridden
        ? 'Đã tính là đúng'
        : 'Nghe chính xác!'
      : misses > 0 && misses <= 2
        ? `Chỉ sai ${misses} chữ!`
        : 'Chưa đúng — xem chỗ khác nhau'
    : ''

  const actions = answer && (
    <div className="rl-actions">
      {!answer.ok && (
        <button
          type="button"
          className="rl-btn ghost"
          onClick={() => {
            setAnswers((a) => ({ ...a, [idx]: { ...a[idx], ok: true, overridden: true } }))
            addXp(3)
          }}
        >
          Tôi đúng mà
        </button>
      )}
      <span className="rl-grow" />
      <button type="button" ref={nextRef} className="rl-btn red" onClick={next}>
        {pos + 1 >= queue.length ? 'Xem kết quả' : 'Câu tiếp'} <ArrowRight size={18} />
      </button>
    </div>
  )

  const sayAnswer = (
    <button type="button" className="rl-say left" onClick={() => play(0.85)} aria-label="Nghe câu đúng" title="Nghe lại">
      <Volume2 size={18} />
    </button>
  )

  /** Điện thoại: câu đang làm + mở danh sách câu + hàng vạch tiến độ */
  const phoneHead = (
    <>
      <div className="rl-dict-top">
        <h2 className="rl-h3">
          Câu {pos + 1}/{queue.length}
        </h2>
        <button
          type="button"
          className="rl-link-btn"
          aria-expanded={listOpen}
          onClick={() => setListOpen((v) => !v)}
        >
          Danh sách câu <ChevronDown size={16} className="rl-link-chev" aria-hidden="true" />
        </button>
      </div>
      {listOpen && list}
      <div className="rl-dots" role="img" aria-label={`Đã làm ${pos}/${queue.length} câu`}>
        {queue.map((si, qi) => (
          <i
            key={`${qi}-${si}`}
            className={qi < pos ? (answers[si]?.ok ? 'ok' : 'bad') : qi === pos ? 'cur' : ''}
          />
        ))}
      </div>
    </>
  )

  return (
    <>
      <div className="rl-grid">
        <section className="rl-card rl-dict" aria-label="Nghe chép">
          {phone ? (
            phoneHead
          ) : (
            <div className="rl-sec-head">
              <span className="rl-tag indigo">
                NGHE CHÉP · CÂU {pos + 1}/{queue.length}
              </span>
              {best !== undefined && <span className="rl-count">Tốt nhất: {Math.round(best * 100)}%</span>}
            </div>
          )}

          <div className="rl-deck">
            <button type="button" className="rl-bigplay" onClick={() => play(0.85)} aria-label="Nghe câu" title="Nghe (tốc độ thường)">
              <Play size={34} fill="currentColor" />
            </button>
            <div className="rl-deck-r">
              <svg
                className={`rl-wave ${waving ? 'is-on' : ''}`}
                viewBox={`0 0 ${WAVE.length * 12} 44`}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {WAVE.map((h, i) => (
                  <rect
                    key={i}
                    x={i * 12}
                    y={(44 - h) / 2}
                    width="6"
                    height={h}
                    rx="3"
                    className={i < waveSplit ? 'past' : ''}
                    style={{ animationDelay: `${(i % 7) * 0.09}s` }}
                  />
                ))}
              </svg>
              <div className="rl-deck-row">
                <button type="button" className="rl-slow" onClick={() => play(0.55)}>
                  <Turtle size={18} /> Nghe chậm
                </button>
                <span className="rl-deck-note">{plays > 0 ? `Đã nghe ${plays + 1} lần` : 'Tự phát khi sang câu mới'}</span>
              </div>
            </div>
          </div>

          <div className="rl-dict-card">
            {!answer && (
              <div className="rl-hint">
                {hint ? (
                  <p>
                    <Lightbulb size={15} /> Câu có {normJa(kana).length} chữ kana, bắt đầu bằng 「
                    <span lang="ja">{normJa(kana).slice(0, 2)}</span>…」 · Nghĩa: {s.vi}
                  </p>
                ) : (
                  <button type="button" className="rl-chip sm" onClick={() => setHint(true)}>
                    <Lightbulb size={14} /> Xem gợi ý
                  </button>
                )}
              </div>
            )}

            <form onSubmit={onSubmit} className="rl-form">
              {answer ? (
                <span className="rl-label">BẠN GÕ</span>
              ) : (
                <label className="rl-label" htmlFor={`${k}-input`}>
                  BẠN GÕ
                </label>
              )}
              {answer ? (
                phone ? (
                  <div className="rl-typed raw" lang="ja">
                    {answer.input}
                  </div>
                ) : (
                  <div className={`rl-typed ${answer.ok ? 'ok' : 'no'}`} lang="ja" aria-label="So sánh từng chữ">
                    {diffEls ?? answer.input}
                  </div>
                )
              ) : (
                <div className="rl-form-row">
                  <input
                    id={`${k}-input`}
                    ref={inputRef}
                    className="rl-input"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    lang="ja"
                    placeholder="Gõ câu vừa nghe (hiragana, kanji hoặc romaji)…"
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                  />
                  <button type="submit" className="rl-btn red" disabled={!input.trim()}>
                    Kiểm tra
                  </button>
                </div>
              )}
            </form>

            {answer &&
              (phone ? (
                <div ref={feedbackRef} className="rl-dict-fb">
                  <div className={`rl-mfb ${answer.ok ? 'ok' : misses > 0 && misses <= 2 ? 'mid' : 'no'}`}>
                    <div className="rl-mfb-head" role="status">
                      <Mascot mood={answer.ok ? 'happy' : 'oops'} size={36} still />
                      <b>{verdict}</b>
                    </div>
                    {diff ? (
                      <>
                        <div className="rl-cd" lang="ja" aria-label="So từng chữ">
                          {diffEls}
                        </div>
                        <div className="rl-legend" aria-hidden="true">
                          <span>
                            <i className="ok" /> đúng
                          </span>
                          <span>
                            <i className="bad" /> sai / thừa
                          </span>
                          <span>
                            <i className="miss" /> còn thiếu
                          </span>
                        </div>
                      </>
                    ) : !answer.ok ? (
                      <span className="rl-mfb-note">Câu có chữ Hán nên không so từng chữ được — đối chiếu với câu đúng bên dưới.</span>
                    ) : null}
                    <hr className="rl-divider" />
                    <div className="rl-answer-row">
                      <span className="rl-answer-jp" lang="ja">
                        <Ruby text={s.jp} />
                      </span>
                      {sayAnswer}
                    </div>
                    <span className="rl-answer-vi">{s.vi}</span>
                  </div>
                  {actions}
                </div>
              ) : (
                <div ref={feedbackRef} className="rl-dict-fb">
                  <div className={`rl-fb ${answer.ok ? 'ok' : 'no'}`} role="status">
                    <Mascot mood={answer.ok ? 'happy' : 'oops'} size={48} still />
                    <div className="rl-fb-txt">
                      <b>{verdict}</b>
                      {diff ? (
                        <span>
                          Chữ <b className="rl-d-ok-t">xanh</b> là đúng, chữ <b className="rl-d-bad-t">đỏ gạch</b> là gõ sai / thừa,
                          chữ trong <span className="rl-d-miss-t">khung</span> là chỗ còn thiếu.
                        </span>
                      ) : !answer.ok ? (
                        <span>Câu có chữ Hán nên không so từng chữ được — đối chiếu với câu đúng bên dưới.</span>
                      ) : null}
                    </div>
                  </div>

                  <div className="rl-answer">
                    <span className="rl-label">CÂU ĐÚNG</span>
                    <div className="rl-answer-row">
                      <span className="rl-answer-jp" lang="ja">
                        <Ruby text={s.jp} />
                      </span>
                      {sayAnswer}
                    </div>
                    <span className="rl-answer-vi">{s.vi}</span>
                  </div>

                  {actions}
                </div>
              ))}

            <p className="rl-help">
              Gõ được bằng hiragana, kanji hoặc romaji; không cần dấu câu. Trợ từ は/へ/を gõ theo cách đọc (wa/e/o) cũng được.
            </p>
          </div>
        </section>
        {phone ? null : side}
      </div>
      {phone && aside}
    </>
  )
}
