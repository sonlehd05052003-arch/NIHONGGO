import React, { useEffect, useMemo, useState } from 'react'
import { Layers, ListChecks, Keyboard, Puzzle, Play, Headphones, Mic, Dumbbell, Gamepad2 } from 'lucide-react'
import { Mascot } from '@/components/mascot/Mascot'
import { wordById } from '@/services/lessons'
import { Button } from '@/components/ui/Button'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useProgress } from '@/hooks/useProgress'
import { CATEGORIES, buildDeck, shuffle, speak } from '@/services/vocabularyService'
import type { DeckFilter, QuizDirection, StudyMode, StudySettings, VocabularyItem } from '@/types'
import { StudySession, type Session } from './StudySession'
import { DEFAULT_LISTEN, type ListenSettings } from './listenSettings'
import './StudyPage.css'
import { LEVEL } from '@/services/course'
import { useBackLayer } from '@/hooks/useBackLayer'
import { GamesView } from '@/features/games/GamesView'
import { SpeakingPage } from '@/features/speaking/SpeakingPage'

const MODES: { id: StudyMode; label: string; desc: string; icon: React.ReactNode; tone: string }[] = [
  { id: 'flashcard', label: 'Thẻ ghi nhớ', desc: 'Lật thẻ, tự kiểm tra nhớ / chưa nhớ', icon: <Layers size={24} />, tone: 'red' },
  { id: 'quiz', label: 'Trắc nghiệm', desc: 'Chọn 1 trong 4 đáp án', icon: <ListChecks size={24} />, tone: 'indigo' },
  { id: 'typing', label: 'Gõ đáp án', desc: 'Gõ nghĩa tiếng Việt hoặc gõ kana / romaji', icon: <Keyboard size={24} />, tone: 'green' },
  { id: 'match', label: 'Ghép thẻ', desc: 'Ghép từ với nghĩa nhanh nhất có thể', icon: <Puzzle size={24} />, tone: 'gold' },
  { id: 'listen', label: 'Ôn bằng tai', desc: 'Nhắm mắt nghe, tự nhớ nghĩa trong khoảng dừng', icon: <Headphones size={24} />, tone: 'purple' },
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

/**
 * Tự luyện: 3 tab Theo cách · Trò chơi · Luyện nói.
 * Luyện nói là tab riêng của app ('speaking', có mục ở thanh bên máy tính): App dựng trang này với
 * speaking = true; bấm tab khác thì onLeaveSpeaking (về tab 'study'), bấm Luyện nói thì onOpenSpeaking.
 */
export const StudyPage: React.FC<{ speaking?: boolean; onOpenSpeaking?: () => void; onLeaveSpeaking?: () => void }> = ({
  speaking = false,
  onOpenSpeaking,
  onLeaveSpeaking,
}) => {
  const { progress } = useProgress()
  const [settings, setSettings] = useLocalStorage<StudySettings>('nihongo_study_settings', DEFAULT_SETTINGS)
  const [mode, setMode] = useLocalStorage<StudyMode>('nihongo_study_mode', 'flashcard')
  const [tab, setTab] = useLocalStorage<'modes' | 'games'>('nihongo_study_tab', 'modes')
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

  /** Số từ hay sai (cả khoá) và 5 từ sai nhiều nhất */
  const hardCount = useMemo(() => buildDeck([], 'hard', progress).length, [progress])
  const hardest = useMemo(
    () =>
      Object.entries(progress.words)
        .filter(([, p]) => (p.wrong ?? 0) > 0)
        .sort((a, b) => (b[1].wrong ?? 0) - (a[1].wrong ?? 0) || (a[1].correct ?? 0) - (b[1].correct ?? 0))
        .map(([id, p]) => ({ w: wordById(id), wrong: p.wrong ?? 0 }))
        .filter((x): x is { w: VocabularyItem; wrong: number } => !!x.w)
        .slice(0, 5),
    [progress.words],
  )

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

  const cur = speaking ? 'speak' : tab
  const pick = (t: 'modes' | 'games') => {
    setTab(t)
    if (speaking) onLeaveSpeaking?.()
  }
  const tabs = (
    <div className="ss-tabs" role="tablist" aria-label="Cách tự luyện">
      <button type="button" role="tab" aria-selected={cur === 'modes'} className={`ss-tab ${cur === 'modes' ? 'on' : ''}`} onClick={() => pick('modes')}>
        <Dumbbell size={16} aria-hidden="true" />
        Theo cách
      </button>
      <button type="button" role="tab" aria-selected={cur === 'games'} className={`ss-tab ${cur === 'games' ? 'on' : ''}`} onClick={() => pick('games')}>
        <Gamepad2 size={16} aria-hidden="true" />
        Trò chơi
      </button>
      {(speaking || onOpenSpeaking) && (
        <button type="button" role="tab" aria-selected={cur === 'speak'} className={`ss-tab speak ${cur === 'speak' ? 'on' : ''}`} onClick={() => !speaking && onOpenSpeaking?.()}>
          <Mic size={16} aria-hidden="true" />
          Luyện nói
          {cur !== 'speak' && <span className="ss-new">MỚI</span>}
        </button>
      )}
    </div>
  )
  if (speaking)
    return (
      <div className="study-container ss">
        <SpeakingPage
          head={
            <>
              <header className="ss-head">
                <span>Tự luyện · Luyện nói</span>
                <h1>Nói theo video</h1>
                <p className="ss-sub">Nghe câu mẫu trong video, nói theo, Tama chấm từng chữ bạn nói đúng hay sai.</p>
              </header>
              {tabs}
            </>
          }
        />
      </div>
    )
  if (tab === 'games')
    return (
      <div className="study-container ss">
        <GamesView tabs={tabs} />
      </div>
    )

  const total = Math.min(settings.count || pool.length, pool.length, mode === 'listen' ? LISTEN_MAX : Infinity)
  const minNeeded = mode === 'match' ? 2 : 1
  const modeLabel = MODES.find((m) => m.id === mode)?.label ?? ''
  const tip =
    pool.length === 0
      ? settings.filter === 'learned'
        ? 'Chưa có từ nào đã học. Học vài bài trong Giáo trình hoặc chọn nhóm "Tất cả" nhé!'
        : 'Không có từ nào khớp bộ lọc này. Thử chọn nhóm khác nhé!'
      : settings.filter === 'hard'
        ? `Có ${pool.length} từ hay sai. Luyện ${modeLabel} ${total} từ cho nhớ chắc nhé!`
        : `${total} / ${pool.length} từ phù hợp sẽ được trộn ngẫu nhiên.${mode === 'listen' && pool.length > LISTEN_MAX && (!settings.count || settings.count > LISTEN_MAX) ? ` Mỗi lượt nghe tối đa ${LISTEN_MAX} từ.` : ''}`

  return (
    <div className="study-container ss">
      <header className="ss-head">
        <span>Tự luyện · {LEVEL}</span>
        <h1>Luyện theo ý bạn</h1>
      </header>
      {tabs}

      <div className="ss-layout">
        <div className="ss-main">
          <section className="ss-card">
            <h2 className="ss-step">1 · Chọn từ</h2>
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
              <span className="setup-row-label">Nhóm từ</span>
              <div className="chip-group chip-grid" style={cols(3)}>
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    className={`chip ${settings.filter === f.id ? 'active' : ''}`}
                    onClick={() => chooseFilter(f.id)}
                  >
                    {f.label}
                    {f.id === 'hard' && hardCount > 0 && <> · {hardCount}</>}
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

          <section>
            <h2 className="ss-step">2 · Chọn cách luyện</h2>
            <div className="ss-modes">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  className={`ss-mode ${mode === m.id ? 'active' : ''}`}
                  aria-pressed={mode === m.id}
                  onClick={() => {
                    setMode(m.id)
                    // Ôn bằng tai dùng để ôn từ đã học, không phải học từ mới
                    if (m.id === 'listen' && settings.filter === 'all') patch({ filter: 'learned' })
                  }}
                >
                  <span className={`ss-mode-icon ${m.tone}`}>{m.icon}</span>
                  <b>{m.label}</b>
                  <span>{m.desc}</span>
                </button>
              ))}
            </div>
          </section>

          {mode === 'listen' && (
            <section className="ss-card">
              <h2 className="ss-step">3 · Cách nghe</h2>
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
        </div>

        <aside className="ss-side">
          <section className="ss-card ss-start">
            <Mascot mood={pool.length === 0 ? 'sleep' : 'think'} size={130} />
            <p className="ss-bubble">{tip}</p>
            <div className="ss-count">
              <span>Số từ</span>
              <div className="chip-group">
                {COUNTS.map((n) => (
                  <button key={n} className={`chip ${settings.count === n ? 'active' : ''}`} onClick={() => patch({ count: n })}>
                    {n === 0 ? 'Tất cả' : n}
                  </button>
                ))}
              </div>
            </div>
            <Button variant="gold" size="lg" fullWidth icon={<Play size={18} />} onClick={() => start()} disabled={total < minNeeded}>
              Bắt đầu {modeLabel}
            </Button>
          </section>

          {hardest.length > 0 && (
            <section className="ss-card ss-hard">
              <h2>Hay sai nhất</h2>
              <ul>
                {hardest.map(({ w, wrong }) => (
                  <li key={w.id}>
                    <button onClick={() => speak(w.kana)} title="Nghe phát âm" lang="ja" className="ss-hard-jp">
                      {w.kanji || w.kana}
                    </button>
                    <span className="ss-hard-sub">
                      {w.kanji && (
                        <span lang="ja" className="ss-hard-kana">
                          {w.kana}
                        </span>
                      )}
                      <span>{w.meaningVi}</span>
                    </span>
                    <span className="ss-hard-n">sai {wrong} lần</span>
                  </li>
                ))}
              </ul>
              <button className="ss-hard-link" onClick={() => chooseFilter('hard')} disabled={settings.filter === 'hard'}>
                {settings.filter === 'hard' ? 'Đang luyện nhóm Hay sai' : 'Luyện nhóm Hay sai →'}
              </button>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
