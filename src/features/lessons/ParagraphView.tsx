import React, { useEffect, useMemo, useRef } from 'react'
import { Check, X, Lightbulb, Volume2, RotateCcw, ArrowRight, Languages, BookOpen } from 'lucide-react'
import { Mascot } from '@/components/mascot/Mascot'
import { Ruby } from '@/components/ui/Ruby'
import { useSessionState } from '@/hooks/useSessionState'
import { useKanjiReadings } from '@/hooks/useKanjiReadings'
import { useProgress } from '@/hooks/useProgress'
import { useFeedbackReveal } from '@/hooks/useFeedbackReveal'
import { rubyKana, rubyPlain, rubySpeech } from '@/services/lessons'
import { checkJapanese, checkVietnamese } from '@/services/sentenceCheck'
import { makeTiles, shuffleTiles, speakerOf, stripSpeaker, stripSpeakerVi } from '@/services/sentenceBuild'
import { sfx } from '@/services/sound'
import { speakSentence } from '@/services/vocabularyService'
import type { Reading, WritingExercise } from '@/types'
import './ReadListen.css'

type Dir = 'vj' | 'jv'
const DIRS: [Dir, string][] = [
  ['vj', 'Việt → Nhật'],
  ['jv', 'Nhật → Việt'],
]

interface Answer {
  input: string
  ok: boolean
  close?: boolean
  overridden?: boolean
}

interface Line {
  /** Tên người nói (có furigana) / bản tiếng Việt, nếu là hội thoại */
  speakerJp?: string
  speakerVi?: string
  jp: string
  vi: string
}

/** Dịch cả đoạn văn của bài đọc, từng câu một, luôn nhìn thấy cả đoạn để hiểu ngữ cảnh */
export const ParagraphView: React.FC<{ lessonId: string; reading: Reading }> = ({ lessonId, reading }) => {
  const { progress, setTranslationScore, addXp } = useProgress()
  const readings = useKanjiReadings()
  const lines: Line[] = useMemo(
    () =>
      reading.lines.map((l) => {
        const speakerJp = speakerOf(l.jp)
        const speakerVi = speakerJp ? l.vi.match(/^([^:：]{1,20})[:：]\s+/)?.[1] : undefined
        return {
          speakerJp,
          speakerVi,
          jp: stripSpeaker(l.jp),
          vi: speakerVi ? stripSpeakerVi(l.vi) : l.vi,
        }
      }),
    [reading],
  )

  const k = `nihongo_pg_${lessonId}_${lines.length}`
  const [dir, setDir] = useSessionState<Dir>(`${k}_dir`, 'vj')
  const [pos, setPos] = useSessionState(`${k}_pos`, 0)
  const [input, setInput] = useSessionState(`${k}_input`, '')
  const [answers, setAnswers] = useSessionState<Record<number, Answer>>(`${k}_answers`, {})
  const [hint, setHint] = useSessionState(`${k}_hint`, false)
  const [glossary, setGlossary] = useSessionState(`${k}_gloss`, false)
  const inputRef = useRef<HTMLInputElement>(null)
  const currentRef = useRef<HTMLLIElement>(null)
  const best = progress.translation?.[lessonId]

  const done = pos >= lines.length
  const line = lines[pos]
  const answer = answers[pos]
  const { feedbackRef, nextRef } = useFeedbackReveal(!!answer)
  const ex: WritingExercise | undefined = line && { dir, jp: line.jp, vi: line.vi }
  const isVJ = dir === 'vj'

  // Gợi ý Việt → Nhật: các cụm từ của câu, đã xáo
  const hintTiles = useMemo(() => (line && isVJ ? shuffleTiles(makeTiles(line.jp)) : []), [line, isVJ])

  // Câu mới: focus ô nhập, cuộn tới câu đang dịch (đã chấm thì useFeedbackReveal lo)
  useEffect(() => {
    if (done || answer) return
    inputRef.current?.focus({ preventScroll: true })
    currentRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [pos, done, answer])

  const start = (d: Dir) => {
    setDir(d)
    setPos(0)
    setInput('')
    setAnswers({})
    setHint(false)
  }

  const check = () => {
    if (!ex || answer || !input.trim()) return
    let ok: boolean
    let close = false
    if (isVJ) ok = checkJapanese(input, ex, readings)
    else {
      const r = checkVietnamese(input, ex)
      ok = r.ok
      close = !ok && r.similarity >= 0.5
    }
    setAnswers((a) => ({ ...a, [pos]: { input, ok, close } }))
    if (ok) {
      sfx.correct(1)
      addXp(5)
    } else sfx.wrong()
  }

  const override = () => {
    setAnswers((a) => ({ ...a, [pos]: { ...a[pos], ok: true, overridden: true } }))
    addXp(5)
    sfx.correct(1)
  }

  const next = () => {
    const nextPos = pos + 1
    setPos(nextPos)
    setInput('')
    setHint(false)
    if (nextPos >= lines.length) {
      const correct = lines.filter((_, i) => answers[i]?.ok).length
      setTranslationScore(lessonId, correct / lines.length)
      if (correct === lines.length) window.setTimeout(() => sfx.complete(), 250)
    }
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (answer) next()
    else check()
  }

  useEffect(() => {
    if (!answer) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        next()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const speak = (jp: string) => speakSentence(rubySpeech(jp), 0.85)

  /** Câu nguồn (đề bài) của một dòng */
  const source = (l: Line) =>
    isVJ ? (
      <span className="rl-pg-src">{l.vi}</span>
    ) : (
      <span className="rl-pg-src jp" lang="ja">
        <Ruby text={l.jp} />
      </span>
    )

  /** Đáp án mẫu của một dòng */
  const target = (l: Line) =>
    isVJ ? (
      <span lang="ja">
        <Ruby text={l.jp} />
      </span>
    ) : (
      <span>{l.vi}</span>
    )

  const speaker = (l: Line) =>
    l.speakerJp ? (
      <span className="rl-pg-speaker">{isVJ ? l.speakerVi ?? <Ruby text={l.speakerJp} /> : <Ruby text={l.speakerJp} />}</span>
    ) : null

  const top = (
    <div className="rl-pg-top">
      <div className="rl-pg-title">
        <h2 className="rl-title" lang="ja">
          <Ruby text={reading.title} />
        </h2>
        <span className="rl-sub">
          {reading.titleVi} · {lines.length} câu
        </span>
      </div>
      <div className="rl-pg-tools">
        <div className="rl-seg" role="radiogroup" aria-label="Chiều dịch">
          {DIRS.map(([d, label]) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={dir === d}
              className={dir === d ? 'on' : ''}
              onClick={() => start(d)}
            >
              {label}
            </button>
          ))}
        </div>
        {best !== undefined && <span className="rl-count">Tốt nhất: {Math.round(best * 100)}%</span>}
      </div>
      {reading.glossary && reading.glossary.length > 0 && (
        <div className="rl-pg-gloss">
          <button
            type="button"
            className={`rl-chip sm ${glossary ? 'on' : ''}`}
            aria-expanded={glossary}
            onClick={() => setGlossary(!glossary)}
          >
            <BookOpen size={14} /> {glossary ? 'Ẩn từ mới' : `Từ mới trong đoạn (${reading.glossary.length})`}
          </button>
          {glossary && (
            <ul className="rl-words">
              {reading.glossary.map((g, i) => (
                <li key={i} className="rl-word static">
                  <b lang="ja">
                    <Ruby text={g.jp} />
                  </b>
                  <span>{g.vi}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )

  if (done) {
    const correct = lines.filter((_, i) => answers[i]?.ok).length
    const all = correct === lines.length
    return (
      <div className="rl rl-pg">
        <section className="rl-card rl-pg-card">
          {top}
          <div className={`rl-result ${all ? 'perfect' : ''}`}>
            <Mascot mood={all ? 'happy' : correct >= lines.length / 2 ? 'hello' : 'oops'} size={88} />
            <h3 className="rl-h2">
              Dịch đúng {correct}/{lines.length} câu{all ? ' — xuất sắc! 🎉' : ''}
            </h3>
            <div className="rl-actions center">
              <button type="button" className="rl-btn red" onClick={() => start(dir)}>
                <RotateCcw size={16} /> Dịch lại đoạn này
              </button>
              <button type="button" className="rl-btn ghost" onClick={() => start(isVJ ? 'jv' : 'vj')}>
                <Languages size={16} /> Thử chiều {isVJ ? 'Nhật → Việt' : 'Việt → Nhật'}
              </button>
            </div>
          </div>
          <div className="rl-pg-compare">
            <div>
              <h4 className="rl-label">ĐOẠN VĂN CỦA BẠN</h4>
              {lines.map((l, i) => (
                <p key={i} className={answers[i]?.ok ? 'ok' : 'bad'} lang={isVJ ? 'ja' : 'vi'}>
                  {l.speakerJp && <b>{isVJ ? l.speakerVi ?? rubyPlain(l.speakerJp) : rubyPlain(l.speakerJp)}: </b>}
                  {answers[i]?.input || '—'}
                </p>
              ))}
            </div>
            <div>
              <h4 className="rl-label">BẢN MẪU</h4>
              {lines.map((l, i) => (
                <p key={i}>
                  {l.speakerJp && <b>{isVJ ? l.speakerVi ?? rubyPlain(l.speakerJp) : rubyPlain(l.speakerJp)}: </b>}
                  {target(l)}
                </p>
              ))}
            </div>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="rl rl-pg">
      <section className="rl-card rl-pg-card">
        {top}

        <div className="rl-pg-progress">
          <span>
            Câu {pos + 1}/{lines.length}
          </span>
          <span className="rl-bar" aria-hidden="true">
            <i style={{ width: `${(pos / lines.length) * 100}%` }} />
          </span>
        </div>

        <ol className="rl-pg-lines">
          {lines.map((l, i) => {
            const a = answers[i]
            if (i < pos)
              return (
                <li key={i} className={`rl-pg-line done ${a?.ok ? 'ok' : 'bad'}`}>
                  <span className="rl-pg-n" aria-hidden="true">
                    {a?.ok ? <Check size={13} strokeWidth={3.5} /> : <X size={13} strokeWidth={3.5} />}
                  </span>
                  <div className="rl-pg-body">
                    <div className="rl-pg-row">
                      {speaker(l)}
                      {source(l)}
                    </div>
                    <div className="rl-pg-done">
                      <span lang={isVJ ? 'ja' : 'vi'}>{a?.input || '—'}</span>
                    </div>
                    {!a?.ok && <div className="rl-pg-fix">→ {target(l)}</div>}
                  </div>
                </li>
              )
            if (i > pos)
              return (
                <li key={i} className="rl-pg-line todo">
                  <span className="rl-pg-n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div className="rl-pg-body">
                    <div className="rl-pg-row">
                      {speaker(l)}
                      {source(l)}
                    </div>
                  </div>
                </li>
              )
            return (
              <li key={i} ref={currentRef} className="rl-pg-line current" aria-current="step">
                <span className="rl-pg-n" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="rl-pg-body">
                  <div className="rl-pg-row">
                    {speaker(l)}
                    {source(l)}
                    {!isVJ && (
                      <button type="button" className="rl-say left" onClick={() => speak(l.jp)} aria-label="Nghe câu" title="Nghe câu">
                        <Volume2 size={16} />
                      </button>
                    )}
                  </div>

                  {isVJ && !answer && (
                    <div className="rl-hint">
                      {hint ? (
                        <p className="rl-pg-hint" lang="ja">
                          <Lightbulb size={15} />
                          {hintTiles.map((t) => (
                            <span key={t.id} className="rl-pg-chunk">
                              <Ruby text={t.ruby} />
                            </span>
                          ))}
                        </p>
                      ) : (
                        <button type="button" className="rl-chip sm" onClick={() => setHint(true)}>
                          <Lightbulb size={14} /> Gợi ý: các cụm từ cần dùng
                        </button>
                      )}
                    </div>
                  )}

                  <form onSubmit={onSubmit} className="rl-form-row">
                    <input
                      ref={inputRef}
                      className={`rl-input ${answer ? (answer.ok ? 'ok' : 'no') : ''}`}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      readOnly={!!answer}
                      lang={isVJ ? 'ja' : 'vi'}
                      placeholder={isVJ ? 'Gõ câu tiếng Nhật (kana, kanji hoặc romaji)…' : 'Gõ câu tiếng Việt…'}
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      aria-label="Câu dịch của bạn"
                    />
                    {!answer && (
                      <button type="submit" className="rl-btn red" disabled={!input.trim()}>
                        Kiểm tra
                      </button>
                    )}
                  </form>

                  {answer && (
                    <div ref={feedbackRef} className="rl-dict-fb">
                      <div className={`rl-fb ${answer.ok ? 'ok' : answer.close ? 'mid' : 'no'}`} role="status">
                        <Mascot mood={answer.ok ? 'happy' : answer.close ? 'think' : 'oops'} size={44} still />
                        <div className="rl-fb-txt">
                          <b>
                            {answer.ok
                              ? answer.overridden
                                ? 'Đã tính là đúng'
                                : 'Chính xác!'
                              : answer.close
                                ? 'Gần đúng rồi — so sánh với bản mẫu nhé'
                                : 'Chưa đúng'}
                          </b>
                        </div>
                      </div>
                      <div className="rl-answer">
                        <span className="rl-label">BẢN MẪU</span>
                        {isVJ ? (
                          <div className="rl-answer-row">
                            <span className="rl-answer-jp" lang="ja">
                              <Ruby text={l.jp} />
                            </span>
                            <button type="button" className="rl-say left" onClick={() => speak(l.jp)} aria-label="Nghe" title="Nghe">
                              <Volume2 size={18} />
                            </button>
                          </div>
                        ) : (
                          <p className="rl-answer-vi big">{l.vi}</p>
                        )}
                        {isVJ && rubyKana(l.jp) !== rubyPlain(l.jp) && (
                          <span className="rl-answer-vi" lang="ja">
                            {rubyKana(l.jp)}
                          </span>
                        )}
                      </div>
                      <div className="rl-actions">
                        {!answer.ok && (
                          <button type="button" className="rl-btn ghost" onClick={override}>
                            Tôi đúng mà
                          </button>
                        )}
                        <span className="rl-grow" />
                        <button type="button" ref={nextRef} className="rl-btn red" onClick={next}>
                          {pos + 1 >= lines.length ? 'Xem cả đoạn' : 'Câu tiếp'} <ArrowRight size={18} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ol>

        <p className="rl-help">
          {isVJ
            ? 'Dịch từng câu của đoạn văn sang tiếng Nhật. Gõ được bằng hiragana, kanji hoặc romaji; không cần gõ tên người nói.'
            : 'Dịch từng câu sang tiếng Việt. Câu dịch được chấm gần đúng — ý đúng mà máy chấm sai thì bấm "Tôi đúng mà".'}
        </p>
      </section>
    </div>
  )
}
