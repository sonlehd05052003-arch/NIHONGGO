import React, { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Search, Volume2, BookOpen, Star, LayoutGrid, List } from 'lucide-react'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { LESSONS } from '@/services/lessons'
import { WordPanel } from './WordPanel'
import { Button } from '@/components/ui/Button'
import { WordImage } from '@/components/ui/WordImage'
import { useProgress } from '@/hooks/useProgress'
import { CATEGORIES, VOCABULARY, speak } from '@/services/vocabularyService'
import { MASTER_BOX, isMastered, srsLabel } from '@/services/srs'
import { romajiToHira } from '@/services/sentenceCheck'
import type { VocabularyItem, WordCategory } from '@/types'
import './VocabularyPage.css'
import { LEVEL } from '@/services/course'

const PAGE = 60

type StatusFilter = 'all' | 'known' | 'unknown' | 'starred'
const STATUS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'unknown', label: 'Chưa thuộc' },
  { id: 'known', label: 'Đã thuộc' },
  { id: 'starred', label: '★ Gắn sao' },
]

/** Katakana → hiragana: gõ "てれび" vẫn ra テレビ, "アサゴハン" vẫn ra 朝ご飯 */
const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/** Bỏ dấu tiếng Việt để tìm "buoi sang" vẫn ra "buổi sáng" */
const fold = (s: string) =>
  toHira(s.normalize('NFKC')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').normalize('NFC')

const nospace = (s: string) => s.replace(/[\s'’-]+/g, '')
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const INDEX = VOCABULARY.map((w) => {
  const kana = fold(w.kana)
  const romaji = nospace(fold(w.romaji))
  const meaning = fold(w.meaningVi)
  return {
    word: w,
    kanji: w.kanji,
    kana,
    romaji,
    meaning,
    meaningRaw: w.meaningVi.toLowerCase().normalize('NFC'),
    /** Từng nghĩa (tách theo , ; /), bỏ phần chú thích trong ngoặc */
    senses: meaning
      .replace(/\([^)]*\)/g, '')
      .split(/[,;/]/)
      .map((s) => s.trim())
      .filter(Boolean),
    haystack: `${fold(w.kanji)} ${kana} ${romaji} ${meaning}`,
    compact: nospace(`${fold(w.kanji)} ${kana} ${romaji} ${meaning}`),
  }
})
type Entry = (typeof INDEX)[number]

/** Từ → số bài (1..n) của khoá đang học */
const LESSON_OF = new Map<string, number>()
LESSONS.forEach((l, i) => l.words.forEach((id) => LESSON_OF.has(id) || LESSON_OF.set(id, i + 1)))

/**
 * Độ khớp (nhỏ = khớp hơn, null = không khớp):
 * 0 trùng hẳn chữ / cách đọc / một nghĩa · 1 trùng cả một từ trong nghĩa (đúng dấu) ·
 * 2 trùng cả một từ trong nghĩa (không dấu) · 3 cách đọc bắt đầu bằng từ khoá · 4 chứa từ khoá
 */
function matchScore(e: Entry, raw: string, q: string, kanaQ: string | null): number | null {
  const qc = nospace(q)
  if (raw === e.kanji || q === e.kana || qc === e.romaji || kanaQ === e.kana || e.senses.includes(q)) return 0
  const word = (s: string, x: string) => new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(x)}($|[^\\p{L}\\p{N}])`, 'u').test(s)
  const rawLower = raw.toLowerCase().normalize('NFC')
  if (rawLower !== q && word(e.meaningRaw, rawLower)) return 1
  if (word(e.meaning, q)) return 2
  if (e.kana.startsWith(q) || e.romaji.startsWith(qc) || (kanaQ && e.kana.startsWith(kanaQ))) return 3
  if (e.haystack.includes(q) || (qc && e.compact.includes(qc)) || (kanaQ && e.kana.includes(kanaQ))) return 4
  return null
}

export const VocabularyPage: React.FC = () => {
  const { get, toggleStar, knownCount } = useProgress()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<WordCategory | 'ALL'>('ALL')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [limit, setLimit] = useState(PAGE)
  const raw = useDeferredValue(search.trim())

  const filtered = useMemo(() => {
    const q = fold(raw)
    // Gõ romaji kiểu bộ gõ ("ko-hi-", "asa gohan") → so thêm với cách đọc kana
    const kanaQ = /[a-z]/i.test(raw) ? fold(romajiToHira(raw.replace(/\s+/g, ''))) : null
    const scored: { word: VocabularyItem; score: number }[] = []
    for (const e of INDEX) {
      if (category !== 'ALL' && e.word.category !== category) continue
      const p = get(e.word.id)
      if (status === 'known' && !isMastered(p)) continue
      if (status === 'unknown' && isMastered(p)) continue
      if (status === 'starred' && !p.starred) continue
      const score = q ? matchScore(e, raw, q, kanaQ) : 0
      if (score !== null) scored.push({ word: e.word, score })
    }
    // Khớp hơn lên trước; cùng độ khớp giữ thứ tự gốc của danh sách
    if (q) scored.sort((a, b) => a.score - b.score)
    return scored.map((x) => x.word)
  }, [category, raw, status, get])

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: VOCABULARY.length }
    for (const w of VOCABULARY) c[w.category] = (c[w.category] ?? 0) + 1
    return c
  }, [])

  const resetLimit = () => setLimit(PAGE)
  const [view, setView] = useLocalStorage<'grid' | 'list'>('nihongo_vocab_view', 'grid')
  const [openId, setOpenId] = useState<string | null>(null)
  const openWord = openId ? VOCABULARY.find((w) => w.id === openId) : undefined
  useEffect(() => {
    if (!openId) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenId(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openId])
  const lessonLabel = (id: string) => (LESSON_OF.has(id) ? `Bài ${LESSON_OF.get(id)}` : undefined)

  return (
    <div className="vocab-container">
      <div className="vocab-header">
        <div>
          <h2 className="vocab-title">Từ vựng JLPT {LEVEL}</h2>
          <p className="vocab-sub">
            {VOCABULARY.length} từ · đã thuộc{' '}
            <b>
              {knownCount} ({Math.round((knownCount / VOCABULARY.length) * 100)}%)
            </b>
          </p>
        </div>
        <div className="level-filter-bar">
          {STATUS.map((s) => (
            <button
              key={s.id}
              className={`filter-btn ${status === s.id ? 'active' : ''}`}
              onClick={() => {
                setStatus(s.id)
                resetLimit()
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="cat-tabs">
        {(['ALL', ...CATEGORIES] as const).map((c) => (
          <button
            key={c}
            className={`cat-tab ${category === c ? 'active' : ''}`}
            onClick={() => {
              setCategory(c)
              resetLimit()
            }}
          >
            {c === 'ALL' ? 'Tất cả' : c}
            <span className="cat-count">{counts[c]}</span>
          </button>
        ))}
      </div>

      <div className="search-bar-wrapper">
        <Search size={18} className="search-icon" />
        <input
          type="search"
          placeholder="Tìm kanji, kana, romaji hoặc nghĩa…"
          title="Tìm theo kanji, hiragana, romaji hoặc nghĩa tiếng Việt (gõ có dấu hay không dấu đều được)"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            resetLimit()
          }}
          className="search-input"
        />
      </div>

      {filtered.length > 0 ? (
        <>
          <div className="vc-bar">
            <p className="result-count">{filtered.length} từ</p>
            <div className="vc-view" role="group" aria-label="Cách hiển thị">
              <button className={view === 'grid' ? 'on' : ''} aria-pressed={view === 'grid'} onClick={() => setView('grid')} title="Lưới thẻ">
                <LayoutGrid size={16} />
              </button>
              <button className={view === 'list' ? 'on' : ''} aria-pressed={view === 'list'} onClick={() => setView('list')} title="Danh sách">
                <List size={16} />
              </button>
            </div>
          </div>
          <div className={`vc-layout ${openWord ? 'has-panel' : ''}`}>
          {view === 'grid' ? (
            <div className="vc-grid">
              {filtered.slice(0, limit).map((w) => {
                const p = get(w.id)
                return (
                  <button
                    key={w.id}
                    className={`vc-card ${openId === w.id ? 'on' : ''} ${isMastered(p) ? 'known' : ''}`}
                    onClick={() => {
                      setOpenId(w.id)
                      speak(w.kana)
                    }}
                  >
                    <WordImage word={w} size="thumb" />
                    <span className="vc-card-head">
                      <b lang="ja">{w.kanji || w.kana}</b>
                      {lessonLabel(w.id) && <small>{lessonLabel(w.id)}</small>}
                    </span>
                    <span className="vc-card-read">
                      {w.kanji && <span lang="ja">{w.kana}</span>} {w.romaji}
                    </span>
                    <span className="vc-card-vi">{w.meaningVi}</span>
                    {p.starred && <Star size={14} fill="currentColor" className="vc-card-star" aria-label="Đã gắn sao" />}
                  </button>
                )
              })}
            </div>
          ) : (
          <div className="vocab-list">
            {filtered.slice(0, limit).map((w) => {
              const p = get(w.id)
              return (
                <div key={w.id} className={`vocab-row ${isMastered(p) ? 'known' : ''}`}>
                  <button className="row-btn" onClick={() => speak(w.kana)} title="Nghe phát âm">
                    <Volume2 size={18} />
                  </button>
                  <button className="row-img" onClick={() => speak(w.kana)} title="Nghe phát âm">
                    <WordImage word={w} size="thumb" />
                  </button>
                  <div className="row-jp">
                    <span className="row-kanji">{w.kanji || w.kana}</span>
                    {w.kanji && <span className="row-kana">{w.kana}</span>}
                    <span className="row-romaji">{w.romaji}</span>
                  </div>
                  <div className="row-meaning">
                    {w.meaningVi}
                    <span className="row-cat">{w.category}</span>
                  </div>
                  <div className="row-actions">
                    <button
                      className={`row-btn ${p.starred ? 'starred' : ''}`}
                      onClick={() => toggleStar(w.id)}
                      title={p.starred ? 'Bỏ sao' : 'Gắn sao'}
                      aria-pressed={!!p.starred}
                    >
                      <Star size={18} fill={p.starred ? 'currentColor' : 'none'} />
                    </button>
                    <span
                      className={`srs-pill ${isMastered(p) ? 'on' : p.srs ? 'learning' : ''}`}
                      title={`Tự tính theo lịch ôn: đúng ${MASTER_BOX} lần liên tiếp vào các ngày khác nhau là đã thuộc; trả lời sai sẽ phải ôn lại`}
                    >
                      {srsLabel(p)}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
          )}
          {openWord && <WordPanel key={openWord.id} word={openWord} lessonLabel={lessonLabel(openWord.id)} onClose={() => setOpenId(null)} />}
          </div>
          {limit < filtered.length && (
            <div className="load-more">
              <Button variant="outline" onClick={() => setLimit((l) => l + PAGE * 2)}>
                Xem thêm ({filtered.length - limit} từ)
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="empty-state">
          <BookOpen size={48} className="empty-icon" />
          <p className="empty-title">Không tìm thấy từ vựng phù hợp</p>
          <p className="empty-desc">Thử từ khóa hoặc bộ lọc khác nhé!</p>
        </div>
      )}
    </div>
  )
}
