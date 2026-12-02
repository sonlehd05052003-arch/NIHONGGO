import React, { useMemo, useState } from 'react'
import { ArrowLeft, Play } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useProgress } from '@/hooks/useProgress'
import { dayKey } from '@/services/srs'
import { WordRow } from '@/features/study/shared'
import type { StudyMode, VocabularyItem } from '@/types'

const MODES: { mode: StudyMode; label: string }[] = [
  { mode: 'quiz', label: 'Trắc nghiệm' },
  { mode: 'typing', label: 'Gõ đáp án' },
  { mode: 'flashcard', label: 'Thẻ ghi nhớ' },
]

const DAY = 86_400_000
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)

/** Danh sách đủ các từ đến hạn ôn; người học chọn từ rồi mới bắt đầu lượt ôn */
export const ReviewList: React.FC<{
  words: VocabularyItem[]
  mode: StudyMode
  onModeChange: (m: StudyMode) => void
  onStart: (deck: VocabularyItem[]) => void
  onBack: () => void
}> = ({ words, mode, onModeChange, onStart, onBack }) => {
  const { get } = useProgress()
  // Lưu từ bị bỏ chọn (mặc định chọn hết; từ mới đến hạn tự được chọn)
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set())

  const today = dayKey()
  // Quá hạn lâu nhất lên trước
  const sorted = useMemo(
    () => [...words].sort((a, b) => (get(a.id).srs?.due ?? today).localeCompare(get(b.id).srs?.due ?? today)),
    [words, get, today],
  )
  const selected = sorted.filter((w) => !excluded.has(w.id))
  const allOn = selected.length === sorted.length

  const toggle = (id: string) =>
    setExcluded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const overdueLabel = (w: VocabularyItem) => {
    const due = get(w.id).srs?.due
    const d = due ? daysBetween(due, today) : 0
    return d > 0 ? `Quá hạn ${d} ngày` : 'Hôm nay'
  }

  return (
    <div className="lessons-container review-list">
      <Button variant="ghost" size="sm" icon={<ArrowLeft size={16} />} onClick={onBack} className="review-list-back">
        Lộ trình N5
      </Button>

      <div className="lessons-header">
        <h1 className="lessons-title">Ôn tập hôm nay</h1>
        <p className="lessons-sub">
          {sorted.length > 0 ? (
            <>
              Có <b>{sorted.length}</b> từ sắp quên cần ôn lại. Bỏ chọn những từ chưa muốn ôn, rồi bấm bắt đầu.
            </>
          ) : (
            'Không còn từ nào đến hạn 🎉'
          )}
        </p>
      </div>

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
    </div>
  )
}
