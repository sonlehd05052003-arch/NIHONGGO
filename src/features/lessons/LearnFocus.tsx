import React, { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Star, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Ruby } from '@/components/ui/Ruby'
import { WordImage } from '@/components/ui/WordImage'
import { Mascot } from '@/components/mascot/Mascot'
import { useProgress } from '@/hooks/useProgress'
import { rubySpeech } from '@/services/lessons'
import type { KanjiItem } from '@/services/kanji'
import { isLearned } from '@/services/srs'
import { speak, speakSentence } from '@/services/vocabularyService'
import type { VocabularyItem } from '@/types'
import './LearnFocus.css'

interface Example {
  jp: string
  vi: string
  tip?: string
}

interface Props {
  words: VocabularyItem[]
  examples?: Record<string, Example>
  /** Toàn bộ chữ Hán (để tra chữ trong từ đang xem) */
  allKanji?: KanjiItem[] | null
  /** Chữ Hán học ở bài này: chỉ những chữ này mới mở được bước Chữ Hán */
  lessonKanji: string[]
  onOpenKanji: () => void
  /** Nút cuối lưới: sang bước kế tiếp */
  nextLabel: string
  onNext: () => void
}

/** Bước "Học từ" kiểu từng thẻ: một từ lớn + chữ Hán + mẹo nhớ, bên dưới là lưới cả bài để nhảy nhanh */
export const LearnFocus: React.FC<Props> = ({ words, examples, allKanji, lessonKanji, onOpenKanji, nextLabel, onNext }) => {
  const { get, toggleStar } = useProgress()
  const [i, setI] = useState(0)
  const [seen, setSeen] = useState<Set<string>>(() => new Set(words[0] ? [words[0].id] : []))
  const w = words[Math.min(i, words.length - 1)]

  const show = (n: number) => {
    const k = (n + words.length) % words.length
    setI(k)
    setSeen((s) => (s.has(words[k].id) ? s : new Set(s).add(words[k].id)))
  }

  // ← / → để chuyển từ (bỏ qua khi đang gõ trong ô nhập)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, [contenteditable]') || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'ArrowRight') show(i + 1)
      else if (e.key === 'ArrowLeft') show(i - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const kanjiInWord = useMemo(() => {
    if (!w?.kanji || !allKanji) return []
    const byChar = new Map(allKanji.map((k) => [k.c, k]))
    return [...new Set(w.kanji)].map((c) => byChar.get(c)).filter((k): k is KanjiItem => !!k)
  }, [w, allKanji])
  const [kIdx, setKIdx] = useState(0)
  useEffect(() => setKIdx(0), [w?.id])
  const kanji = kanjiInWord[Math.min(kIdx, kanjiInWord.length - 1)]

  if (!w) return null
  const ex = examples?.[w.id]
  const p = get(w.id)

  return (
    <>
      <div className="lf">
        <article className="lf-card" aria-live="polite">
          <div className="lf-img">
            <WordImage word={w} size="card" credit />
          </div>
          <div className="lf-body">
            <span className="lf-count">
              {i + 1} / {words.length}
            </span>
            <div className="lf-word jp" lang="ja">
              {w.kanji || w.kana}
            </div>
            <div className="lf-read">
              {w.kanji && (
                <span className="lf-kana jp" lang="ja">
                  {w.kana}
                </span>
              )}
              <span className="lf-romaji">{w.romaji}</span>
              <button className="lf-speak" onClick={() => speak(w.kana)} title="Nghe phát âm" aria-label="Nghe phát âm">
                <Volume2 size={22} />
              </button>
              <button
                className={`lf-star ${p.starred ? 'on' : ''}`}
                onClick={() => toggleStar(w.id)}
                title={p.starred ? 'Bỏ sao' : 'Gắn sao'}
                aria-pressed={!!p.starred}
              >
                <Star size={20} fill={p.starred ? 'currentColor' : 'none'} />
              </button>
            </div>
            <p className="lf-meaning">{w.meaningVi}</p>
            {ex && (
              <button className="lf-example" onClick={() => speakSentence(rubySpeech(ex.jp), 0.85)} title="Nghe câu ví dụ">
                <span className="jp" lang="ja">
                  <Ruby text={ex.jp} />
                </span>
                <span className="lf-example-vi">{ex.vi}</span>
              </button>
            )}
            <div className="lf-nav">
              <Button variant="outline" icon={<ArrowLeft size={18} />} onClick={() => show(i - 1)}>
                Từ trước
              </Button>
              <Button onClick={() => show(i + 1)}>
                Từ tiếp <ArrowRight size={18} />
              </Button>
            </div>
          </div>
        </article>

        <aside className="lf-side">
          {kanji && (
            <section className="lf-kanji">
              {kanjiInWord.length > 1 && (
                <div className="lf-kanji-tabs" role="tablist" aria-label="Chữ Hán trong từ">
                  {kanjiInWord.map((k, n) => (
                    <button
                      key={k.c}
                      role="tab"
                      aria-selected={n === kIdx}
                      className={n === kIdx ? 'on' : ''}
                      onClick={() => setKIdx(n)}
                      lang="ja"
                    >
                      {k.c}
                    </button>
                  ))}
                </div>
              )}
              <div className="lf-kanji-head">
                <span className="lf-kanji-char jp" lang="ja">
                  {kanji.c}
                </span>
                <span>
                  <b>{kanji.hv}</b>
                  <small>
                    {kanji.vi} · {kanji.strokes} nét
                  </small>
                </span>
              </div>
              <dl className="lf-kanji-read">
                {kanji.on.length > 0 && (
                  <>
                    <dt>Âm On</dt>
                    <dd lang="ja">{kanji.on.join('、')}</dd>
                  </>
                )}
                {kanji.kun.length > 0 && (
                  <>
                    <dt>Âm Kun</dt>
                    <dd lang="ja">{kanji.kun.join('、')}</dd>
                  </>
                )}
              </dl>
              {lessonKanji.includes(kanji.c) && (
                <button className="lf-kanji-link" onClick={onOpenKanji}>
                  Xem thứ tự nét <ArrowRight size={16} />
                </button>
              )}
            </section>
          )}
          {ex?.tip && (
            <section className="lf-tip">
              <Mascot mood="think" size={60} still />
              <p>{ex.tip}</p>
            </section>
          )}
        </aside>
      </div>

      <div className="lf-grid-head">
        <h2>{words.length} từ trong bài</h2>
        <span>
          Đã xem {seen.size}/{words.length}
        </span>
      </div>
      <div className="lf-grid">
        {words.map((x, n) => (
          <button
            key={x.id}
            className={`lf-tile ${n === i ? 'on' : ''} ${isLearned(get(x.id)) ? 'learned' : ''}`}
            aria-current={n === i}
            onClick={() => {
              show(n)
              document.querySelector('.lf-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }}
          >
            <WordImage word={x} size="thumb" />
            <b className="jp" lang="ja">
              {x.kanji || x.kana}
            </b>
            <small>
              {x.kanji && (
                <span className="jp" lang="ja">
                  {x.kana} ·{' '}
                </span>
              )}
              {x.meaningVi}
            </small>
          </button>
        ))}
        <button className="lf-tile lf-next" onClick={onNext}>
          <ArrowRight size={26} />
          <b>{nextLabel}</b>
        </button>
      </div>
    </>
  )
}
