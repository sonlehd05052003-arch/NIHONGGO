import React, { useEffect, useMemo, useState } from 'react'
import { Dumbbell, Search } from 'lucide-react'
import { useProgress } from '@/hooks/useProgress'
import { useSessionState } from '@/hooks/useSessionState'
import { useBackLayer } from '@/hooks/useBackLayer'
import { LESSONS, UNITS } from '@/services/lessons'
import { kanjiStatus as statusOf, loadKanji, type KanjiItem, type KanjiStatus } from '@/services/kanji'
import { foldVi } from '@/services/vocabularyService'
import { romajiToHira } from '@/services/sentenceCheck'

const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
import { KanjiQuiz } from './KanjiQuiz'
import { KanjiPanel, KanjiTile } from './KanjiDetail'
import '@/features/vocabulary/VocabularyPage.css'
import './KanjiPage.css'
import { LEVEL } from '@/services/course'

type StatusFilter = 'all' | KanjiStatus

const STATUS_TABS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'new', label: 'Chưa học' },
  { id: 'learning', label: 'Đang học' },
  { id: 'good', label: 'Nhớ tốt' },
]

interface QuizSpec {
  title: string
  chars: string[]
}

export const KanjiPage: React.FC = () => {
  const [all, setAll] = useState<KanjiItem[] | null>(null)
  const { getKanji } = useProgress()
  const [showOthers, setShowOthers] = useSessionState('nihongo_kanji_others', false)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [quiz, setQuiz] = useSessionState<QuizSpec | null>('nihongo_kanji_quiz', null)
  const [stFilter, setStFilter] = useSessionState<StatusFilter>('nihongo_kanji_status', 'all')
  useBackLayer(!!open, () => setOpen(null), 3)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  useBackLayer(!!quiz, () => setQuiz(null), 4)

  useEffect(() => {
    loadKanji().then(setAll)
  }, [])

  const byLesson = useMemo(() => {
    const m = new Map<number, KanjiItem[]>()
    for (const k of all ?? []) m.set(k.lesson, [...(m.get(k.lesson) ?? []), k])
    return m
  }, [all])

  const filtered = useMemo(() => {
    const raw = query.trim()
    const q = foldVi(raw.toLowerCase())
    if (!q || !all) return null
    // Âm đọc so theo hiragana: gõ にち vẫn ra ニチ; gõ romaji (nichi, hito) cũng được
    const kana = toHira(/[a-z]/i.test(raw) ? romajiToHira(raw.replace(/\s+/g, '')) : raw)
    const rawLower = raw.toLowerCase().normalize('NFC')
    const score = (k: KanjiItem): number | null => {
      if (k.c === raw) return 0
      const hv = k.hv.toLowerCase().split(/,\s*/)
      if (hv.includes(rawLower)) return 0 // đúng cả dấu: "nhật" → 日 trước 一 (nhất)
      if (k.on.some((r) => toHira(r) === kana) || k.kun.some((r) => toHira(r.replace(/[()-]/g, '')) === kana)) return 1
      if (hv.map(foldVi).includes(q)) return 2
      if (k.kun.some((r) => toHira(r.replace(/[()-]/g, '')).startsWith(kana) && kana.length > 1)) return 3
      if (foldVi(k.vi.toLowerCase()).includes(q)) return 4
      return null
    }
    return all
      .map((k) => ({ k, s: score(k) }))
      .filter((x): x is { k: KanjiItem; s: number } => x.s !== null)
      .sort((a, b) => a.s - b.s)
      .map((x) => x.k)
  }, [query, all])

  if (!all) return <div className="kj-container kj-wide kj-loading">Đang tải chữ Hán…</div>

  const byChar = new Map(all.map((k) => [k.c, k]))
  const n5 = all.filter((k) => k.n5)
  const stOf = (k: KanjiItem) => statusOf(getKanji(k.c))
  const counts = { all: n5.length, new: 0, learning: 0, good: 0 } as Record<StatusFilter, number>
  for (const k of n5) counts[stOf(k)]++
  const pct = n5.length ? Math.round((counts.good / n5.length) * 100) : 0
  const keep = (k: KanjiItem) => stFilter === 'all' || stOf(k) === stFilter
  const openItem = open ? byChar.get(open) : undefined

  if (quiz) {
    const set = quiz.chars.map((c) => byChar.get(c)).filter((k): k is KanjiItem => !!k)
    return (
      <div className="kj-container">
        <KanjiQuiz set={set} all={all} title={quiz.title} onExit={() => setQuiz(null)} />
      </div>
    )
  }

  const tile = (k: KanjiItem) => (
    <KanjiTile key={k.c} k={k} status={stOf(k)} on={open === k.c} onOpen={() => setOpen(open === k.c ? null : k.c)} />
  )

  const lessonCards = (lessons: typeof LESSONS) =>
    lessons.map((l) => {
      const num = LESSONS.indexOf(l) + 1
      const ks = byLesson.get(num) ?? []
      const main = ks.filter((k) => k.n5)
      const others = ks.filter((k) => !k.n5)
      const shownMain = main.filter(keep)
      const shownOthers = showOthers ? others.filter(keep) : []
      if (!shownMain.length && !shownOthers.length) return null
      const practice = main.length ? main : others
      const good = main.filter((k) => stOf(k) === 'good').length
      return (
        <div key={l.id} className="kj-lesson">
          <div className="kj-lesson-head">
            <h3>
              <span className="kj-lesson-num">Bài {num}</span>
              <span className="kj-lesson-name">{l.title}</span>
            </h3>
            {practice.length > 0 && (
              <button
                className="kj-practice"
                title="Luyện chữ Hán bài này"
                onClick={() => setQuiz({ title: `Chữ Hán bài ${num}`, chars: (showOthers ? ks : practice).map((k) => k.c) })}
              >
                <Dumbbell size={15} /> Luyện
              </button>
            )}
          </div>
          {main.length > 0 && (
            <div className="kj-lesson-meter">
              <div className="kj-bar">
                <i style={{ width: `${(good / main.length) * 100}%` }} />
              </div>
              <span>
                {good}/{main.length} nhớ tốt
              </span>
            </div>
          )}
          {shownMain.length > 0 && <div className="kj-grid">{shownMain.map(tile)}</div>}
          {shownOthers.length > 0 && (
            <div className="kj-others">
              <span className="kj-others-label">Chữ khác trong bài</span>
              <div className="kj-grid sm">{shownOthers.map(tile)}</div>
            </div>
          )}
        </div>
      )
    })

  return (
    <div className="kj-container kj-wide kj-look">
      <div className="vocab-header">
        <div>
          <h2 className="vocab-title">Chữ Hán JLPT {LEVEL}</h2>
          <p className="vocab-sub">
            {n5.length} chữ · nhớ tốt <b>{counts.good}</b> ({pct}%) · xếp theo bài đầu tiên có từ chứa chữ đó
          </p>
        </div>
        <div className="level-filter-bar">
          {STATUS_TABS.map((t) => (
            <button key={t.id} className={`filter-btn kj-st-btn st-${t.id} ${stFilter === t.id ? 'active' : ''}`} onClick={() => setStFilter(t.id)}>
              {t.label} <span className="kj-st-count">{counts[t.id]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="kj-toolbar">
        <div className="search-bar-wrapper kj-search-wrap">
          <Search size={18} className="search-icon" />
          <input
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm chữ, Hán Việt, nghĩa, âm đọc…"
            title="Gõ chữ Hán, âm Hán Việt, nghĩa tiếng Việt hoặc âm đọc (nichi, にち)"
          />
        </div>
        <label className="kj-check">
          <input type="checkbox" checked={showOthers} onChange={(e) => setShowOthers(e.target.checked)} />
          Hiện chữ ngoài {LEVEL}
        </label>
      </div>

      <div className={`vc-layout ${openItem ? 'has-panel' : ''}`}>
        <div className="kj-list">
          {filtered ? (
            <section className="kj-unit">
              <h2 className="kj-unit-title">Kết quả tìm kiếm ({filtered.length})</h2>
              {filtered.length ? (
                <div className="kj-lesson">
                  <div className="kj-grid">{filtered.map(tile)}</div>
                </div>
              ) : (
                <p className="kj-empty">Không thấy chữ nào khớp “{query.trim()}”.</p>
              )}
            </section>
          ) : (
            UNITS.map((u) => {
              const cards = lessonCards(u.lessons).filter(Boolean)
              if (!cards.length) return null
              return (
                <section key={u.unit} className="kj-unit">
                  <h2 className="kj-unit-title">{u.unit}</h2>
                  <div className="kj-lessons">{cards}</div>
                </section>
              )
            })
          )}

          <p className="kj-credit">
            Âm On/Kun: KANJIDIC (© EDRDG, CC BY-SA 4.0) qua kanji-data. Thứ tự nét: KanjiVG (© Ulrich Apel, CC BY-SA 3.0).
          </p>
        </div>

        {openItem && (
          <KanjiPanel
            key={openItem.c}
            k={openItem}
            onClose={() => setOpen(null)}
            onPractice={() => {
              setOpen(null)
              setQuiz({ title: `Chữ ${openItem.c}`, chars: [openItem.c] })
            }}
          />
        )}
      </div>
    </div>
  )
}
