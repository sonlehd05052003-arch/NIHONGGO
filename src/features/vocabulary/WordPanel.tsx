import React, { useMemo } from 'react'
import { Star, Volume2, X } from 'lucide-react'
import { Ruby } from '@/components/ui/Ruby'
import { WordImage } from '@/components/ui/WordImage'
import { useContent } from '@/hooks/useContent'
import { useKanjiList } from '@/hooks/useKanjiList'
import { useProgress } from '@/hooks/useProgress'
import { rubySpeech } from '@/services/lessons'
import { isMastered, srsLabel } from '@/services/srs'
import { speak, speakSentence } from '@/services/vocabularyService'
import type { VocabularyItem } from '@/types'

interface Props {
  word: VocabularyItem
  /** "Bài N" nếu từ thuộc một bài của khoá */
  lessonLabel?: string
  onClose: () => void
}

/** Khung chi tiết một từ (Tra cứu): ảnh, cách đọc, câu ví dụ, chữ Hán trong từ */
export const WordPanel: React.FC<Props> = ({ word: w, lessonLabel, onClose }) => {
  const { get, toggleStar } = useProgress()
  const content = useContent()
  const allKanji = useKanjiList()
  const p = get(w.id)
  const ex = content?.examples[w.id]
  const kanji = useMemo(() => {
    if (!w.kanji || !allKanji) return []
    const byChar = new Map(allKanji.map((k) => [k.c, k]))
    return [...new Set(w.kanji)].map((c) => byChar.get(c)).filter((k) => !!k)
  }, [w, allKanji])

  return (
    <aside className="wp" aria-label={`Từ ${w.kanji || w.kana}`}>
      <div className="wp-top">
        <span className="wp-tag">
          {w.category}
          {lessonLabel && <> · {lessonLabel}</>}
        </span>
        <button className="wp-close" onClick={onClose} aria-label="Đóng" title="Đóng (Esc)">
          <X size={18} />
        </button>
      </div>
      <div className="wp-img">
        <WordImage word={w} size="card" credit />
      </div>
      <div className="wp-word" lang="ja">
        {w.kanji || w.kana}
      </div>
      <div className="wp-read">
        {w.kanji && (
          <span className="wp-kana" lang="ja">
            {w.kana}
          </span>
        )}
        <span className="wp-romaji">{w.romaji}</span>
        <button className="wp-speak" onClick={() => speak(w.kana)} aria-label="Nghe phát âm" title="Nghe phát âm">
          <Volume2 size={20} />
        </button>
        <button
          className={`wp-star ${p.starred ? 'on' : ''}`}
          onClick={() => toggleStar(w.id)}
          aria-pressed={!!p.starred}
          title={p.starred ? 'Bỏ sao' : 'Gắn sao'}
        >
          <Star size={18} fill={p.starred ? 'currentColor' : 'none'} />
        </button>
      </div>
      <p className="wp-meaning">{w.meaningVi}</p>
      <span className={`srs-pill ${isMastered(p) ? 'on' : p.srs ? 'learning' : ''}`}>{srsLabel(p)}</span>

      {ex && (
        <button className="wp-example" onClick={() => speakSentence(rubySpeech(ex.jp), 0.85)} title="Nghe câu ví dụ">
          <span lang="ja">
            <Ruby text={ex.jp} />
          </span>
          <small>{ex.vi}</small>
        </button>
      )}
      {ex?.tip && <p className="wp-tip">{ex.tip}</p>}

      {kanji.length > 0 && (
        <div className="wp-kanji">
          <h3>Chữ Hán trong từ</h3>
          {kanji.map((k) => (
            <div key={k.c} className="wp-kanji-row">
              <span className="wp-kanji-char" lang="ja">
                {k.c}
              </span>
              <span className="wp-kanji-info">
                <b>
                  {k.hv} <small>· {k.vi}</small>
                </b>
                <small lang="ja">
                  {[...k.on, ...k.kun].slice(0, 4).join('、')} · {k.strokes} nét
                </small>
              </span>
            </div>
          ))}
        </div>
      )}
    </aside>
  )
}
