import React from 'react'
import { ArrowRight } from 'lucide-react'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { KANA_KEY, KANA_TOTAL, kanaLearned, type KanaProgress } from './KanaPage'
import './Kana.css'

/** Thẻ lối vào khoá Kana (ở Giáo trình và cột phải lộ trình) */
export const KanaCard: React.FC<{ onOpen: () => void; compact?: boolean }> = ({ onOpen, compact }) => {
  const [prog] = useLocalStorage<KanaProgress>(KANA_KEY, { h: [], k: [] })
  const h = kanaLearned(prog, 'h')
  const k = kanaLearned(prog, 'k')
  const started = h + k > 0
  return (
    <button className={`kn-entry ${compact ? 'compact' : ''}`} onClick={onOpen}>
      <span className="kn-entry-glyph jp" aria-hidden="true">
        あ<small>ア</small>
      </span>
      <span className="kn-entry-text">
        <span className="kn-entry-kicker">Bắt đầu từ số 0</span>
        <b>Bảng chữ cái Kana</b>
        {!compact && <span className="kn-entry-desc">Hiragana và Katakana: hình nhớ, tập viết từng nét, nghe và gõ.</span>}
        <span className="kn-entry-meter">
          <span>
            Hiragana {h}/{KANA_TOTAL}
          </span>
          <span>
            Katakana {k}/{KANA_TOTAL}
          </span>
        </span>
      </span>
      <span className="kn-entry-go">
        {started ? 'Học tiếp' : 'Bắt đầu'} <ArrowRight size={16} />
      </span>
    </button>
  )
}
