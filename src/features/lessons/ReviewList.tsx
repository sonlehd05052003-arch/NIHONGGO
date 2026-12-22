import React, { useMemo, useState } from 'react'
import { ArrowLeft, Play } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { MascotSays } from '@/components/mascot/Mascot'
import { useProgress } from '@/hooks/useProgress'
import { dayKey } from '@/services/srs'
import type { KanjiItem } from '@/services/kanji'
import { WordRow } from '@/features/study/shared'
import type { StudyMode, VocabularyItem } from '@/types'
import { LEVEL } from '@/services/course'

const MODES: { mode: StudyMode; label: string }[] = [
  { mode: 'quiz', label: 'Trắc nghiệm' },
  { mode: 'typing', label: 'Gõ đáp án' },
  { mode: 'flashcard', label: 'Thẻ ghi nhớ' },
]

const DAY = 86_400_000
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)

/** Danh sách đủ các từ và chữ Hán đến hạn ôn; người học chọn rồi mới bắt đầu lượt ôn */
export const ReviewList: React.FC<{
  words: VocabularyItem[]
  kanji: KanjiItem[]
  mode: StudyMode
  onModeChange: (m: StudyMode) => void
  onStart: (deck: VocabularyItem[]) => void
  onStartKanji: (chars: string[]) => void
  onBack: () => void
  /** Chữ trên nút quay lại (mặc định: về lộ trình) */
  backLabel?: string
}> = ({ words, kanji, mode, onModeChange, onStart, onStartKanji, onBack, backLabel }) => {
  const { get, getKanji } = useProgress()
  // Lưu từ bị bỏ chọn (mặc định chọn hết; từ mới đến hạn tự được chọn)
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set())
  const [kExcluded, setKExcluded] = useState<Set<string>>(() => new Set())

  const today = dayKey()
  // Quá hạn lâu nhất lên trước
  const sorted = useMemo(
    () => [...words].sort((a, b) => (get(a.id).srs?.due ?? today).localeCompare(get(b.id).srs?.due ?? today)),
    [words, get, today],
  )
  const selected = sorted.filter((w) => !excluded.has(w.id))
  const allOn = selected.length === sorted.length
  const kSorted = useMemo(
    () => [...kanji].sort((a, b) => (getKanji(a.c).srs?.due ?? today).localeCompare(getKanji(b.c).srs?.due ?? today)),
    [kanji, getKanji, today],
  )
  const kSelected = kSorted.filter((k) => !kExcluded.has(k.c))
  const kAllOn = kSelected.length === kSorted.length

  const toggleIn = (set: React.Dispatch<React.SetStateAction<Set<string>>>) => (id: string) =>
    set((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const toggle = toggleIn(setExcluded)
  const kToggle = toggleIn(setKExcluded)

  const overdue = (due?: string) => {
    const d = due ? daysBetween(due, today) : 0
    return d > 0 ? `Quá hạn ${d} ngày` : 'Hôm nay'
  }
  const overdueLabel = (w: VocabularyItem) => overdue(get(w.id).srs?.due)
  const total = sorted.length + kSorted.length

  return (
    <div className="lessons-container review-list">
      <Button variant="ghost" size="sm" icon={<ArrowLeft size={16} />} onClick={onBack} className="review-list-back">
        {backLabel ?? `Lộ trình ${LEVEL}`}
      </Button>

      <div className="lessons-header">
        <h1 className="lessons-title">Ôn tập hôm nay</h1>
        <p className="lessons-sub">
          {total > 0 ? (
            <>
              Có {sorted.length > 0 && <><b>{sorted.length}</b> từ</>}
              {sorted.length > 0 && kSorted.length > 0 && ' và '}
              {kSorted.length > 0 && <><b>{kSorted.length}</b> chữ Hán</>} sắp quên cần ôn lại. Bỏ chọn những mục chưa
              muốn ôn, rồi bấm bắt đầu.
            </>
          ) : (
            'Không còn từ hay chữ Hán nào đến hạn 🎉'
          )}
        </p>
      </div>

      {total === 0 && (
        <MascotSays mood="sleep" className="review-empty-mascot">
          Hết bài ôn rồi, mình đánh một giấc đây. Khi có từ sắp quên, mình sẽ nhắc ở trang Tổng quan nhé!
        </MascotSays>
      )}

      {sorted.length > 0 && (
        <>
          <div className="review-list-bar">
            <div className="chip-group">
              {MODES.map((m) => (
                <button
                  key={m.mode}
                  className={`chip ${mode === m.mode ? 'active' : ''}`}
                  onClick={() => onModeChange(m.mode)}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <Button
              icon={<Play size={16} />}
              onClick={() => onStart(selected)}
              disabled={selected.length === 0}
            >
              Ôn {selected.length} từ
            </Button>
          </div>

          <div className="review-list-words">
            <label className="review-list-all">
              <input
                type="checkbox"
                checked={allOn}
                onChange={() => setExcluded(allOn ? new Set(sorted.map((w) => w.id)) : new Set())}
              />
              {allOn ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
              <span className="review-muted">
                Đã chọn {selected.length}/{sorted.length}
              </span>
            </label>
            {sorted.map((w) => (
              <label key={w.id} className={`review-list-row ${excluded.has(w.id) ? 'off' : ''}`}>
                <input type="checkbox" checked={!excluded.has(w.id)} onChange={() => toggle(w.id)} />
                <WordRow word={w} extra={<span className="review-due">{overdueLabel(w)}</span>} />
              </label>
            ))}
          </div>
        </>
      )}

      {kSorted.length > 0 && (
        <>
          <div className="review-list-bar">
            <h2 className="review-list-h">Chữ Hán</h2>
            <Button icon={<Play size={16} />} onClick={() => onStartKanji(kSelected.map((k) => k.c))} disabled={kSelected.length === 0}>
              Ôn {kSelected.length} chữ Hán
            </Button>
          </div>
          <div className="review-list-words">
            <label className="review-list-all">
              <input
                type="checkbox"
                checked={kAllOn}
                onChange={() => setKExcluded(kAllOn ? new Set(kSorted.map((k) => k.c)) : new Set())}
              />
              {kAllOn ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
              <span className="review-muted">
                Đã chọn {kSelected.length}/{kSorted.length}
              </span>
            </label>
            {kSorted.map((k) => (
              <label key={k.c} className={`review-list-row ${kExcluded.has(k.c) ? 'off' : ''}`}>
                <input type="checkbox" checked={!kExcluded.has(k.c)} onChange={() => kToggle(k.c)} />
                <div className="word-row review-kanji-row">
                  <span className="review-kanji-char" lang="ja">
                    {k.c}
                  </span>
                  <span className="review-kanji-main">
                    <b>{k.hv}</b> {k.vi}
                    {' '}
                    <span className="review-muted">· Bài {k.lesson}</span>
                  </span>
                  <span className="review-due">{overdue(getKanji(k.c).srs?.due)}</span>
                </div>
              </label>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
