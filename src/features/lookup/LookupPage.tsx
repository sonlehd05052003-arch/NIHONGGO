import React from 'react'
import { Layers } from 'lucide-react'
import { VocabularyPage } from '@/features/vocabulary/VocabularyPage'
import { KanjiPage } from '@/features/kanji/KanjiPage'
import './LookupPage.css'

export type LookupTab = 'vocab' | 'kanji'

interface Props {
  tab: LookupTab
  onTabChange: (tab: LookupTab) => void
}

/** Tra cứu: gộp danh sách từ vựng và tra chữ Hán của khoá đang học */
export const LookupPage: React.FC<Props> = ({ tab, onTabChange }) => (
  <>
    <div className="lookup-bar">
      <div className="lookup-head">
        <span>Tra cứu</span>
        <h1>Tra từ vựng &amp; chữ Hán</h1>
      </div>
      <div className="lookup-switch" role="tablist" aria-label="Tra cứu">
        <button role="tab" aria-selected={tab === 'vocab'} className={tab === 'vocab' ? 'on' : ''} onClick={() => onTabChange('vocab')}>
          <Layers size={16} /> Từ vựng
        </button>
        <button role="tab" aria-selected={tab === 'kanji'} className={tab === 'kanji' ? 'on' : ''} onClick={() => onTabChange('kanji')}>
          <span className="lookup-kanji-icon" lang="ja">
            字
          </span>{' '}
          Chữ Hán
        </button>
      </div>
    </div>
    {tab === 'vocab' ? <VocabularyPage /> : <KanjiPage />}
  </>
)
