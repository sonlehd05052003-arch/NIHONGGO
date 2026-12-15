import React, { useEffect, useMemo, useRef } from 'react'
import { CheckCircle2, XCircle, Lightbulb, Volume2, RotateCcw, ArrowRight, Languages, BookOpen } from 'lucide-react'
import { Button } from '@/components/ui/Button'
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
      <span className="pg-src">{l.vi}</span>
    ) : (
      <span className="pg-src jp" lang="ja">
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
      <span className="pg-speaker">{isVJ ? l.speakerVi ?? <Ruby text={l.speakerJp} /> : <Ruby text={l.speakerJp} />}</span>
    ) : null

  const top = (
    <>
      <div className="wr-top">
        <div className="chip-group" role="radiogroup" aria-label="Chiều dịch">
          {DIRS.map(([d, label]) => (
            <button
              key={d}
              role="radio"
              aria-checked={dir === d}
              className={`chip ${dir === d ? 'active' : ''}`}
              onClick={() => start(d)}
            >
              {label}
            </button>
          ))}
        </div>
        {best !== undefined && <span className="reading-best">Tốt nhất: {Math.round(best * 100)}%</span>}
      </div>
      <div className="pg-title">
        <h3 lang="ja">
          <Ruby text={reading.title} />
        </h3>
        <span>{reading.titleVi}</span>
      </div>
      {reading.glossary && reading.glossary.length > 0 && (
        <div className="pg-gloss">
          <button type="button" className="ad-link" onClick={() => setGlossary(!glossary)}>
            <BookOpen size={14} /> {glossary ? 'Ẩn từ mới' : `Từ mới trong đoạn (${reading.glossary.length})`}
          </button>
          {glossary && (
            <ul>
              {reading.glossary.map((g, i) => (
                <li key={i}>
                  <span lang="ja">
                    <Ruby text={g.jp} />
                  </span>
                  <span>{g.vi}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  )

  if (done) {
    const correct = lines.filter((_, i) => answers[i]?.ok).length
    const all = correct === lines.length
    return (
      <div className="writing">
        {top}
        <div className={`wr-result ${all ? 'perfect' : ''}`}>
          <Languages size={28} />
          <h3>
            Dịch đúng {correct}/{lines.length} câu{all ? ' — xuất sắc! 🎉' : ''}
          </h3>
          <div className="wr-result-actions">
            <Button icon={<RotateCcw size={16} />} onClick={() => start(dir)}>
              Dịch lại đoạn này
            </Button>
            <Button variant="outline" icon={<Languages size={16} />} onClick={() => start(isVJ ? 'jv' : 'vj')}>
              Thử chiều {isVJ ? 'Nhật → Việt' : 'Việt → Nhật'}
            </Button>
          </div>
        </div>
        <div className="pg-compare">
          <div>
            <h4>Đoạn văn của bạn</h4>
            {lines.map((l, i) => (
              <p key={i} className={answers[i]?.ok ? 'ok' : 'bad'} lang={isVJ ? 'ja' : 'vi'}>
                {l.speakerJp && <b>{isVJ ? l.speakerVi ?? rubyPlain(l.speakerJp) : rubyPlain(l.speakerJp)}: </b>}
                {answers[i]?.input || '—'}
              </p>
            ))}
          </div>
          <div>
            <h4>Bản mẫu</h4>
            {lines.map((l, i) => (
              <p key={i}>
                {l.speakerJp && <b>{isVJ ? l.speakerVi ?? rubyPlain(l.speakerJp) : rubyPlain(l.speakerJp)}: </b>}
                {target(l)}
              </p>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="writing">
      {top}

      <div className="wr-progress">
        <span>
          Câu {pos + 1}/{lines.length}
        </span>
        <span className="wr-bar">
          <span style={{ width: `${(pos / lines.length) * 100}%` }} />
        </span>
      </div>

      <ol className="pg-lines">
        {lines.map((l, i) => {
          const a = answers[i]
          if (i < pos)
            return (
              <li key={i} className={`pg-line done ${a?.ok ? 'ok' : 'bad'}`}>
                <div className="pg-row">
                  {speaker(l)}
                  {source(l)}
                </div>
                <div className="pg-done">
                  {a?.ok ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                  <span lang={isVJ ? 'ja' : 'vi'}>{a?.input || '—'}</span>
                </div>
                {!a?.ok && <div className="pg-fix">→ {target(l)}</div>}
              </li>
            )
          if (i > pos)
            return (
              <li key={i} className="pg-line todo">
                <div className="pg-row">
                  {speaker(l)}
                  {source(l)}
                </div>
              </li>
            )
          return (
            <li key={i} ref={currentRef} className="pg-line current">
              <div className="pg-row">
                {speaker(l)}
                {source(l)}
                {!isVJ && (
                  <button type="button" className="icon-btn sm" onClick={() => speak(l.jp)} title="Nghe câu">
                    <Volume2 size={16} />
                  </button>
                )}
              </div>

              {isVJ && !answer && (
                <div className="wr-hint">
                  {hint ? (
                    <p className="pg-hint" lang="ja">
                      <Lightbulb size={14} />
                      {hintTiles.map((t) => (
                        <span key={t.id} className="pg-chunk">
                          <Ruby text={t.ruby} />
                        </span>
                      ))}
                    </p>
                  ) : (
                    <button type="button" className="ad-link" onClick={() => setHint(true)}>
                      <Lightbulb size={14} /> Gợi ý: các cụm từ cần dùng
                    </button>
                  )}
                </div>
              )}

              <form onSubmit={onSubmit} className="wr-form">
                <input
                  ref={inputRef}
                  className={`type-input ${answer ? (answer.ok ? 'correct' : 'wrong') : ''}`}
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
                  <Button type="submit" disabled={!input.trim()}>
                    Kiểm tra
                  </Button>
                )}
              </form>

              {answer && (
                <div ref={feedbackRef} className={`wr-feedback ${answer.ok ? 'ok' : 'bad'}`} role="status">
                  <p className="wr-verdict">
                    {answer.ok ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                    {answer.ok
                      ? answer.overridden
                        ? 'Đã tính là đúng'
                        : 'Chính xác!'
                      : answer.close
                        ? 'Gần đúng rồi — so sánh với bản mẫu nhé'
                        : 'Chưa đúng'}
                  </p>
                  <div className="wr-answer">
                    <span className="wr-label">Bản mẫu</span>
                    {isVJ ? (
                      <div className="wr-answer-jp" lang="ja">
                        <Ruby text={l.jp} />
                        <button type="button" className="icon-btn sm" onClick={() => speak(l.jp)} title="Nghe">
                          <Volume2 size={16} />
                        </button>
                      </div>
                    ) : (
                      <p className="wr-answer-vi">{l.vi}</p>
                    )}
                    {isVJ && <p className="wr-answer-sub">{rubyKana(l.jp) !== rubyPlain(l.jp) ? rubyKana(l.jp) : ''}</p>}
                  </div>
                  <div className="wr-actions">
                    {!answer.ok && (
                      <button type="button" className="ad-link" onClick={override}>
                        Tôi đúng mà
                      </button>
                    )}
                    <Button ref={nextRef} icon={<ArrowRight size={16} />} onClick={next}>
                      {pos + 1 >= lines.length ? 'Xem cả đoạn' : <>Câu tiếp <span className="kbd-hint">(Enter)</span></>}
                    </Button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ol>

      <p className="reading-help">
        {isVJ
          ? 'Dịch từng câu của đoạn văn sang tiếng Nhật. Gõ được bằng hiragana, kanji hoặc romaji; không cần gõ tên người nói.'
          : 'Dịch từng câu sang tiếng Việt. Câu dịch được chấm gần đúng — ý đúng mà máy chấm sai thì bấm "Tôi đúng mà".'}
      </p>
    </div>
  )
}
