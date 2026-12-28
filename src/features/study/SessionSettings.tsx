import React, { createContext, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, RotateCcw, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useProgress } from '@/hooks/useProgress'
import { CATEGORIES, buildDeck } from '@/services/vocabularyService'
import type { QuizDirection, StudyMode, StudySettings } from '@/types'
import '@/components/account/AccountMenu.css'
import { COUNTS, DIRECTIONS, FILTERS, LISTEN_MAX, MODES, cols, hasDirection } from './studyOptions'

/**
 * Lượt học đang chạy: mở hộp Cài đặt, và nhận vị trí đang học (số từ đầu bộ đã làm xong)
 * để đổi cách luyện thì học tiếp phần còn lại. null = nơi gọi không cho đổi cài đặt.
 */
export const SessionSettingsContext = createContext<{ open: () => void; report: (done: number) => void } | null>(null)

export interface SessionChoice {
  mode: StudyMode
  direction: QuizDirection
  /** Chỉ có ở Tự luyện: chọn lại bộ từ (loại từ, nhóm từ, số từ) */
  deck?: StudySettings
}

/**
 * Đổi cách luyện giữa lượt: bộ để học tiếp = các từ còn lại; đã gần hết (không đủ cho chế độ mới) thì cả bộ.
 */
export const continueDeck = <T,>(remaining: T[], fullDeck: T[], mode: StudyMode) =>
  remaining.length >= (mode === 'match' ? 2 : 1) ? remaining : fullDeck

/** Đổi loại từ / nhóm từ / số từ → phải bắt đầu bộ mới (không học tiếp được) */
export const deckChanged = (a?: StudySettings, b?: StudySettings) =>
  !!a &&
  !!b &&
  (a.filter !== b.filter || a.count !== b.count || [...a.categories].sort().join() !== [...b.categories].sort().join())

/**
 * Hộp Cài đặt trong lượt học: đổi cách luyện, chiều hỏi (và bộ từ ở Tự luyện) mà không phải thoát ra.
 * Đổi chiều hỏi / cách luyện thì học tiếp từ chỗ đang làm; chỉ đổi bộ từ mới bắt đầu bộ mới.
 */
export const SessionSettingsDialog: React.FC<{
  value: SessionChoice
  onApply: (v: SessionChoice) => void
  onClose: () => void
}> = ({ value, onApply, onClose }) => {
  const ref = useRef<HTMLDialogElement>(null)
  const { progress } = useProgress()
  const [mode, setMode] = useState(value.mode)
  const [direction, setDirection] = useState(value.direction)
  const [deck, setDeck] = useState(value.deck)
  const patchDeck = (p: Partial<StudySettings>) => setDeck((d) => d && { ...d, ...p })

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  const hardCount = useMemo(() => (deck ? buildDeck([], 'hard', progress).length : 0), [deck, progress])
  const poolSize = useMemo(
    () => (deck ? buildDeck(deck.categories, deck.filter, progress).length : 0),
    [deck, progress],
  )
  const total = deck ? Math.min(deck.count || poolSize, poolSize, mode === 'listen' ? LISTEN_MAX : Infinity) : 0
  const tooFew = !!deck && total < (mode === 'match' ? 2 : 1)
  const fresh = deckChanged(value.deck, deck)
  const unchanged = !fresh && mode === value.mode && direction === value.direction

  const toggleCategory = (c: (typeof CATEGORIES)[number]) => {
    if (!deck) return
    const cur = deck.categories
    patchDeck({ categories: cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c] })
  }

  return (
    <dialog
      ref={ref}
      className="account-dialog sset"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      // Không để phím bấm trong hộp lọt ra các phím tắt của lượt học (Esc thoát, Enter, số 1–4…)
      onKeyDown={(e) => e.stopPropagation()}
      aria-labelledby="sset-title"
    >
      <div className="ad-body">
        <span className="ad-grip" aria-hidden="true" />
        <div className="ad-head">
          <h2 id="sset-title">Cài đặt lượt học</h2>
          <button className="icon-btn" onClick={() => ref.current?.close()} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <div className="sset-row">
          <span className="sset-label">Cách luyện</span>
          <div className="chip-group chip-grid" style={cols(2)}>
            {MODES.map((m) => (
              <button key={m.id} className={`chip ${mode === m.id ? 'active' : ''}`} onClick={() => setMode(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {hasDirection(mode) && (
          <div className="sset-row">
            <span className="sset-label">Chiều hỏi</span>
            <div className="chip-group chip-grid" style={cols(3)}>
              {DIRECTIONS.map((d) => (
                <button key={d.id} className={`chip ${direction === d.id ? 'active' : ''}`} onClick={() => setDirection(d.id)}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {deck && (
          <>
            <div className="sset-row">
              <span className="sset-label">Loại từ</span>
              <div className="chip-group chip-grid" style={cols(3)}>
                <button className={`chip ${deck.categories.length === 0 ? 'active' : ''}`} onClick={() => patchDeck({ categories: [] })}>
                  Tất cả
                </button>
                {CATEGORIES.map((c) => (
                  <button key={c} className={`chip ${deck.categories.includes(c) ? 'active' : ''}`} onClick={() => toggleCategory(c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div className="sset-row">
              <span className="sset-label">Nhóm từ</span>
              <div className="chip-group chip-grid" style={cols(3)}>
                {FILTERS.map((f) => (
                  <button key={f.id} className={`chip ${deck.filter === f.id ? 'active' : ''}`} onClick={() => patchDeck({ filter: f.id })}>
                    {f.label}
                    {f.id === 'hard' && hardCount > 0 && <> · {hardCount}</>}
                  </button>
                ))}
              </div>
            </div>
            <div className="sset-row">
              <span className="sset-label">Số từ</span>
              <div className="chip-group chip-grid" style={cols(4)}>
                {COUNTS.map((n) => (
                  <button key={n} className={`chip ${deck.count === n ? 'active' : ''}`} onClick={() => patchDeck({ count: n })}>
                    {n === 0 ? 'Tất cả' : n}
                  </button>
                ))}
              </div>
            </div>
            <p className={`sset-note ${tooFew ? 'warn' : ''}`}>
              {poolSize === 0
                ? 'Không có từ nào khớp lựa chọn này. Thử nhóm khác nhé!'
                : tooFew
                  ? 'Ghép thẻ cần ít nhất 2 từ.'
                  : `${total} / ${poolSize} từ phù hợp sẽ được trộn ngẫu nhiên.`}
            </p>
          </>
        )}

        <div className="sset-actions">
          <Button variant="ghost" onClick={() => ref.current?.close()}>
            Huỷ
          </Button>
          <Button
            icon={fresh ? <RotateCcw size={16} /> : <ArrowRight size={16} />}
            disabled={tooFew}
            onClick={() => {
              if (!unchanged) onApply({ mode, direction, deck: deck && { ...deck, direction } })
              ref.current?.close()
            }}
          >
            {fresh ? 'Áp dụng · bắt đầu bộ mới' : 'Áp dụng · học tiếp'}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
