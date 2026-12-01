import React, { useEffect, useMemo, useRef, useState } from 'react'
import { X, Volume2, Dumbbell, RotateCw, Search, Check } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Ruby } from '@/components/ui/Ruby'
import { useProgress } from '@/hooks/useProgress'
import { useSessionState } from '@/hooks/useSessionState'
import { LESSONS, UNITS } from '@/services/lessons'
import { kanjiWords, loadKanji, type KanjiItem } from '@/services/kanji'
import { foldVi, speak } from '@/services/vocabularyService'
import { SRS_LABELS } from '@/services/srs'
import type { WordProgress } from '@/types'
import { StrokeOrder } from './StrokeOrder'
import { KanjiQuiz } from './KanjiQuiz'
import './KanjiPage.css'

type Status = 'new' | 'learning' | 'good'
const statusOf = (p: WordProgress): Status =>
  p.known || (p.srs?.box ?? 0) >= 3 ? 'good' : p.srs || p.correct || p.wrong ? 'learning' : 'new'

interface QuizSpec {
  title: string
  chars: string[]
}

export const KanjiPage: React.FC = () => {
  const [all, setAll] = useState<KanjiItem[] | null>(null)
  const { getKanji, kanjiDue } = useProgress()
  const [showOthers, setShowOthers] = useSessionState('nihongo_kanji_others', false)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [quiz, setQuiz] = useSessionState<QuizSpec | null>('nihongo_kanji_quiz', null)

  useEffect(() => {
    loadKanji().then(setAll)
  }, [])

  const byLesson = useMemo(() => {
    const m = new Map<number, KanjiItem[]>()
    for (const k of all ?? []) m.set(k.lesson, [...(m.get(k.lesson) ?? []), k])
    return m
  }, [all])

  const filtered = useMemo(() => {
    const q = foldVi(query.trim().toLowerCase())
    if (!q || !all) return null
    return all.filter(
      (k) =>
        k.c === query.trim() ||
        foldVi(k.hv.toLowerCase()).split(/,\s*/).includes(q) ||
        foldVi(k.vi.toLowerCase()).includes(q) ||
        k.on.some((r) => r === query.trim()) ||
        k.kun.some((r) => r.replace(/[()-]/g, '') === query.trim()),
    )
  }, [query, all])

  if (!all) return <div className="kj-container kj-loading">Đang tải chữ Hán…</div>

  const byChar = new Map(all.map((k) => [k.c, k]))
  const n5 = all.filter((k) => k.n5)
  const n5Good = n5.filter((k) => statusOf(getKanji(k.c)) === 'good').length
  const due = kanjiDue.filter((c) => byChar.has(c))
  const openItem = open ? byChar.get(open) : undefined

  if (quiz) {
    const set = quiz.chars.map((c) => byChar.get(c)).filter((k): k is KanjiItem => !!k)
    return (
      <div className="kj-container">
        <KanjiQuiz set={set} all={all} title={quiz.title} onExit={() => setQuiz(null)} />
      </div>
    )
  }

  const tile = (k: KanjiItem) => {
    const st = statusOf(getKanji(k.c))
    return (
      <button key={k.c} className={`kj-tile ${k.n5 ? '' : 'other'} st-${st}`} onClick={() => setOpen(k.c)} title={`${k.hv} – ${k.vi}`}>
        <span className="kj-tile-char" lang="ja">
          {k.c}
        </span>
        <span className="kj-tile-hv">{k.hv.split(',')[0]}</span>
      </button>
    )
  }

  return (
    <div className="kj-container">
      <header>
        <h1 className="kj-title">Chữ Hán theo bài</h1>
        <p className="kj-sub">
          <b>{n5.length}</b> chữ Hán N5 xếp theo bài đầu tiên có từ chứa chữ đó — đã nhớ tốt <b>{n5Good}</b> / {n5.length}.
          Chữ ngoài N5 trong từ vựng ({all.length - n5.length} chữ) chỉ để tra cứu.
        </p>
      </header>

      <div className="kj-toolbar">
        <label className="kj-search">
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm chữ, âm Hán Việt, nghĩa, âm đọc…"
          />
        </label>
        <label className="kj-check">
          <input type="checkbox" checked={showOthers} onChange={(e) => setShowOthers(e.target.checked)} />
          Hiện chữ ngoài N5
        </label>
        {due.length > 0 && (
          <Button size="sm" icon={<RotateCw size={15} />} onClick={() => setQuiz({ title: 'Ôn chữ Hán', chars: due })}>
            Ôn {due.length} chữ đến hạn
          </Button>
        )}
      </div>

      <div className="kj-legend">
        <span className="st-new">Chưa học</span>
        <span className="st-learning">Đang học</span>
        <span className="st-good">Nhớ tốt</span>
        <span className="other">Ngoài N5</span>
      </div>

      {filtered ? (
        <section className="kj-lesson">
          <div className="kj-lesson-head">
            <h3>Kết quả tìm kiếm ({filtered.length})</h3>
          </div>
          <div className="kj-grid">{filtered.map(tile)}</div>
        </section>
      ) : (
        UNITS.map((u) => {
          const lessons = u.lessons.filter((l) => {
            const ks = byLesson.get(LESSONS.indexOf(l) + 1) ?? []
            return ks.some((k) => k.n5) || (showOthers && ks.length)
          })
          if (!lessons.length) return null
          return (
            <section key={u.unit} className="kj-unit">
              <h2 className="kj-unit-title">{u.unit}</h2>
              {lessons.map((l) => {
                const num = LESSONS.indexOf(l) + 1
                const ks = byLesson.get(num) ?? []
                const main = ks.filter((k) => k.n5)
                const others = ks.filter((k) => !k.n5)
                const practice = main.length ? main : others
                return (
                  <div key={l.id} className="kj-lesson">
                    <div className="kj-lesson-head">
                      <h3>
                        <span className="kj-lesson-num">Bài {num}</span> {l.title}
                      </h3>
                      {(main.length > 0 || showOthers) && practice.length > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          icon={<Dumbbell size={15} />}
                          onClick={() =>
                            setQuiz({ title: `Chữ Hán bài ${num}`, chars: (showOthers ? ks : practice).map((k) => k.c) })
                          }
                        >
                          Luyện tập
                        </Button>
                      )}
                    </div>
                    {main.length > 0 && <div className="kj-grid">{main.map(tile)}</div>}
                    {showOthers && others.length > 0 && (
                      <div className="kj-others">
                        <span className="kj-others-label">Chữ khác trong bài</span>
                        <div className="kj-grid sm">{others.map(tile)}</div>
                      </div>
                    )}
                  </div>
                )
              })}
            </section>
          )
        })
      )}

      <p className="kj-credit">
        Âm On/Kun: KANJIDIC (© EDRDG, CC BY-SA 4.0) qua kanji-data. Thứ tự nét: KanjiVG (© Ulrich Apel, CC BY-SA 3.0).
      </p>

      {openItem && (
        <KanjiDetail
          k={openItem}
          onClose={() => setOpen(null)}
          onPractice={() => {
            setOpen(null)
            setQuiz({ title: `Chữ ${openItem.c}`, chars: [openItem.c] })
          }}
        />
      )}
    </div>
  )
}

const KanjiDetail: React.FC<{ k: KanjiItem; onClose: () => void; onPractice: () => void }> = ({ k, onClose, onPractice }) => {
  const ref = useRef<HTMLDialogElement>(null)
  const { getKanji, setKanjiKnown } = useProgress()
  const p = getKanji(k.c)
  const words = kanjiWords(k)

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className="kj-dialog"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      aria-label={`Chữ ${k.c}`}
    >
      <div className="kj-d-body">
        <button className="icon-btn kj-d-close" onClick={() => ref.current?.close()} title="Đóng (Esc)">
          <X size={20} />
        </button>
        <div className="kj-d-top">
          <StrokeOrder key={k.c} char={k.c} size={170} />
          <div className="kj-d-info">
            <div className="kj-d-hv">{k.hv}</div>
            <div className="kj-d-vi">{k.vi}</div>
            <div className="kj-d-tags">
              {k.n5 ? <span className="kj-tag n5">N5</span> : <span className="kj-tag">Ngoài N5</span>}
              <span className="kj-tag">{k.strokes} nét</span>
              <span className="kj-tag">Bài {k.lesson}</span>
              {p.srs && <span className="kj-tag">{SRS_LABELS[p.srs.box]}</span>}
            </div>
            <dl className="kj-d-read">
              {k.on.length > 0 && (
                <>
                  <dt>On</dt>
                  <dd lang="ja">{k.on.join('、')}</dd>
                </>
              )}
              {k.kun.length > 0 && (
                <>
                  <dt>Kun</dt>
                  <dd lang="ja">{k.kun.join('、')}</dd>
                </>
              )}
            </dl>
          </div>
        </div>

        {k.tip && <p className="kj-d-tip">💡 {k.tip}</p>}

        {(words.length > 0 || (k.ex?.length ?? 0) > 0) && (
          <div className="kj-d-words">
            <h4>Từ có chữ {k.c}</h4>
            {words.map((w) => (
              <div key={w.id} className="kj-word">
                <span className="jp">{w.kanji}</span>
                <span className="kana">{w.kana}</span>
                <span className="vi">{w.meaningVi}</span>
                <button className="icon-btn sm" onClick={() => speak(w.kana.split('、')[0])} title="Nghe">
                  <Volume2 size={15} />
                </button>
              </div>
            ))}
            {k.ex?.map((x) => (
              <div key={x.jp} className="kj-word extra">
                <Ruby text={x.jp} className="jp" />
                <span className="vi">{x.vi}</span>
                <span className="kj-tag">thêm</span>
              </div>
            ))}
          </div>
        )}

        <div className="kj-d-actions">
          <Button
            variant={p.known ? 'secondary' : 'outline'}
            size="sm"
            icon={<Check size={15} />}
            onClick={() => setKanjiKnown(k.c, !p.known)}
          >
            {p.known ? 'Đã thuộc' : 'Đánh dấu đã thuộc'}
          </Button>
          <Button size="sm" icon={<Dumbbell size={15} />} onClick={onPractice}>
            Luyện chữ này
          </Button>
        </div>
      </div>
    </dialog>
  )
}
