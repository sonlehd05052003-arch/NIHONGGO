import React, { useEffect, useMemo, useState } from 'react'
import { Layers, ListChecks, Keyboard, Puzzle, Play, Headphones } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useProgress } from '@/hooks/useProgress'
import { CATEGORIES, buildDeck, shuffle } from '@/services/vocabularyService'
import type { DeckFilter, QuizDirection, StudyMode, StudySettings, VocabularyItem } from '@/types'
import { StudySession, type Session } from './StudySession'
import { DEFAULT_LISTEN, type ListenSettings } from './listenSettings'
import './StudyPage.css'
import { LEVEL } from '@/services/course'
import { useBackLayer } from '@/hooks/useBackLayer'

const MODES: { id: StudyMode; label: string; desc: string; icon: React.ReactNode }[] = [
  { id: 'flashcard', label: 'Thẻ ghi nhớ', desc: 'Lật thẻ, tự kiểm tra nhớ / chưa nhớ', icon: <Layers size={22} /> },
  { id: 'quiz', label: 'Trắc nghiệm', desc: 'Chọn 1 trong 4 đáp án', icon: <ListChecks size={22} /> },
  { id: 'typing', label: 'Gõ đáp án', desc: 'Gõ nghĩa tiếng Việt hoặc gõ kana / romaji', icon: <Keyboard size={22} /> },
  { id: 'match', label: 'Ghép thẻ', desc: 'Ghép từ với nghĩa nhanh nhất có thể', icon: <Puzzle size={22} /> },
  { id: 'listen', label: 'Ôn bằng tai', desc: 'Nhắm mắt nghe, tự nhớ nghĩa trong khoảng dừng', icon: <Headphones size={22} /> },
]

const FILTERS: { id: DeckFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'learned', label: 'Đã học' },
  { id: 'unknown', label: 'Chưa thuộc' },
  { id: 'starred', label: 'Đã gắn sao' },
  { id: 'hard', label: 'Hay sai' },
]

const COUNTS = [10, 20, 50, 0]

/** Số cột khi xếp nút thành lưới trên điện thoại (xem .chip-grid trong StudyPage.css) */
const cols = (n: number) => ({ '--cols': n }) as React.CSSProperties

const DIRECTIONS: { id: QuizDirection; label: string }[] = [
  { id: 'jp-vi', label: 'Nhật → Việt' },
  { id: 'vi-jp', label: 'Việt → Nhật' },
  { id: 'mixed', label: 'Trộn lẫn' },
]

/** Ôn bằng tai: tối đa số từ mỗi lượt (~15 phút) để file âm thanh ghép trên máy không quá nặng */
const LISTEN_MAX = 50
const PAUSES = [2, 3, 5, 8]
const RATES: { v: number; label: string }[] = [
  { v: 0.7, label: 'Chậm' },
  { v: 0.9, label: 'Vừa' },
  { v: 1.1, label: 'Nhanh' },
]

const DEFAULT_SETTINGS: StudySettings = { categories: [], filter: 'all', count: 20, direction: 'jp-vi' }
/** Đã bấm chọn bộ lọc lần nào chưa (chưa thì app được tự chọn "Đã học" khi đủ từ) */
const FILTER_CHOSEN_KEY = 'nihongo_study_filter_chosen'
const MIN_LEARNED_DEFAULT = 10

export const StudyPage: React.FC = () => {
  const { progress } = useProgress()
  const [settings, setSettings] = useLocalStorage<StudySettings>('nihongo_study_settings', DEFAULT_SETTINGS)
  const [mode, setMode] = useLocalStorage<StudyMode>('nihongo_study_mode', 'flashcard')
  const [session, setSession] = useState<Session | null>(null)
  useBackLayer(!!session, () => {
    setSession(null)
    window.scrollTo({ top: 0 })
  }, 4)
  const [listen, setListen] = useLocalStorage<ListenSettings>('nihongo_listen_settings', DEFAULT_LISTEN)
  const patchListen = (p: Partial<ListenSettings>) => setListen((s) => ({ ...s, ...p }))

  const pool = useMemo(
    () => buildDeck(settings.categories, settings.filter, progress),
    [settings.categories, settings.filter, progress],
  )

  const patch = (p: Partial<StudySettings>) => setSettings((s) => ({ ...s, ...p }))

  // Bộ từ mặc định: đã học ≥ 10 từ thì luyện các từ đã học thay vì cả khoá (toàn từ chưa gặp).
  // Chỉ đổi khi người học chưa tự chọn bộ lọc lần nào; tự chọn rồi thì giữ nguyên.
  useEffect(() => {
    if (localStorage.getItem(FILTER_CHOSEN_KEY) !== null || settings.filter !== 'all') return
    if (buildDeck([], 'learned', progress).length >= MIN_LEARNED_DEFAULT) patch({ filter: 'learned' })
    // chỉ chạy lúc mở trang
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const chooseFilter = (filter: DeckFilter) => {
    localStorage.setItem(FILTER_CHOSEN_KEY, '1')
    patch({ filter })
  }

  const toggleCategory = (c: (typeof CATEGORIES)[number]) => {
    const cur = settings.categories
    patch({ categories: cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c] })
  }

  const start = (deck?: VocabularyItem[], fullDeck?: VocabularyItem[]) => {
    const cap = mode === 'listen' ? Math.min(settings.count || LISTEN_MAX, LISTEN_MAX) : settings.count || undefined
    const d = deck ?? shuffle(pool).slice(0, cap)
    if (d.length === 0) return
    setSession({ mode, deck: d, fullDeck, key: Date.now() })
  }

  if (session) {
    return (
      <StudySession
        session={session}
        direction={settings.direction}
        onExit={() => setSession(null)}
        onRestart={(deck, fullDeck) => start(shuffle(deck), fullDeck)}
        onQuiz={(deck) => setSession({ mode: 'quiz', deck: shuffle(deck), key: Date.now() })}
      />
    )
  }

  const total = Math.min(settings.count || pool.length, pool.length, mode === 'listen' ? LISTEN_MAX : Infinity)
  const minNeeded = mode === 'match' ? 2 : 1

  return (
    <div className="study-container">
      <div className="study-header">
        <h1 className="study-title">Tự luyện từ vựng {LEVEL}</h1>
        <p className="study-sub">Chọn chế độ học và bộ từ, tiến độ được lưu tự động trên trình duyệt này.</p>
      </div>

      <section className="setup-block">
        <h2 className="setup-label">1. Chế độ học</h2>
        <div className="mode-grid">
          {MODES.map((m) => (
            <button
              key={m.id}
              className={`mode-card ${mode === m.id ? 'active' : ''}`}
              onClick={() => {
                setMode(m.id)
                // Ôn bằng tai dùng để ôn từ đã học, không phải học từ mới
                if (m.id === 'listen' && settings.filter === 'all') patch({ filter: 'learned' })
              }}
            >
              <span className="mode-icon">{m.icon}</span>
              <span className="mode-name">{m.label}</span>
              <span className="mode-desc">{m.desc}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="setup-block">
        <h2 className="setup-label">2. Bộ từ</h2>
        <div className="setup-row">
          <span className="setup-row-label">Loại từ</span>
          <div className="chip-group chip-grid" style={cols(3)}>
            <button
              className={`chip ${settings.categories.length === 0 ? 'active' : ''}`}
              onClick={() => patch({ categories: [] })}
            >
              Tất cả
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                className={`chip ${settings.categories.includes(c) ? 'active' : ''}`}
                onClick={() => toggleCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="setup-row">
          <span className="setup-row-label">Lọc</span>
          <div className="chip-group chip-grid" style={cols(3)}>
            {FILTERS.map((f) => (
              <button
                key={f.id}
                className={`chip ${settings.filter === f.id ? 'active' : ''}`}
                onClick={() => chooseFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="setup-row">
          <span className="setup-row-label">Số từ</span>
          <div className="chip-group chip-grid" style={cols(4)}>
            {COUNTS.map((n) => (
              <button
                key={n}
                className={`chip ${settings.count === n ? 'active' : ''}`}
                onClick={() => patch({ count: n })}
              >
                {n === 0 ? 'Tất cả' : n}
              </button>
            ))}
          </div>
        </div>
        {(mode === 'quiz' || mode === 'typing') && (
          <div className="setup-row">
            <span className="setup-row-label">Chiều hỏi</span>
            <div className="chip-group chip-grid" style={cols(3)}>
              {DIRECTIONS.map((d) => (
                <button
                  key={d.id}
                  className={`chip ${settings.direction === d.id ? 'active' : ''}`}
                  onClick={() => patch({ direction: d.id })}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {mode === 'listen' && (
        <section className="setup-block">
          <h2 className="setup-label">3. Cách nghe</h2>
          <div className="setup-row">
            <span className="setup-row-label">Kiểu ôn</span>
            <div className="chip-group chip-grid" style={cols(1)}>
              <button className={`chip ${listen.direction === 'jp-vi' ? 'active' : ''}`} onClick={() => patchListen({ direction: 'jp-vi' })}>
                Nghe từ → tự nhớ nghĩa
              </button>
              <button className={`chip ${listen.direction === 'vi-jp' ? 'active' : ''}`} onClick={() => patchListen({ direction: 'vi-jp' })}>
                Nghe nghĩa → tự nói tiếng Nhật
              </button>
            </div>
          </div>
          <div className="setup-row">
            <span className="setup-row-label">Dừng để nhớ</span>
            <div className="chip-group chip-grid" style={cols(4)}>
              {PAUSES.map((n) => (
                <button key={n} className={`chip ${listen.pause === n ? 'active' : ''}`} onClick={() => patchListen({ pause: n })}>
                  {n} giây
                </button>
              ))}
            </div>
          </div>
          <div className="setup-row">
            <span className="setup-row-label">Tốc độ</span>
            <div className="chip-group chip-grid" style={cols(3)}>
              {RATES.map((r) => (
                <button key={r.v} className={`chip ${listen.rate === r.v ? 'active' : ''}`} onClick={() => patchListen({ rate: r.v })}>
                  {r.label}
                </button>
              ))}
            </div>
          </div>
          <div className="setup-row">
            <span className="setup-row-label">Câu ví dụ</span>
            <div className="chip-group chip-grid" style={cols(2)}>
              <button className={`chip ${listen.example ? 'active' : ''}`} onClick={() => patchListen({ example: true })}>
                Có
              </button>
              <button className={`chip ${!listen.example ? 'active' : ''}`} onClick={() => patchListen({ example: false })}>
                Không
              </button>
            </div>
          </div>
        </section>
      )}

      <div className="start-bar">
        <span className="start-info">
          {pool.length === 0
            ? settings.filter === 'learned'
              ? 'Chưa có từ nào đã học: hãy học vài bài hoặc chọn lọc "Tất cả"'
              : 'Không có từ nào khớp bộ lọc'
            : `${total} / ${pool.length} từ phù hợp sẽ được trộn ngẫu nhiên${mode === 'listen' && pool.length > LISTEN_MAX && (!settings.count || settings.count > LISTEN_MAX) ? ` (mỗi lượt nghe tối đa ${LISTEN_MAX} từ)` : ''}`}
        </span>
        <Button size="lg" icon={<Play size={18} />} onClick={() => start()} disabled={total < minNeeded}>
          Bắt đầu
        </Button>
      </div>
    </div>
  )
}
