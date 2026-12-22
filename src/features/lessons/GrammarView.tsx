import React, { useState } from 'react'
import { Lightbulb, Volume2 } from 'lucide-react'
import { Ruby } from '@/components/ui/Ruby'
import { rubySpeech } from '@/services/lessons'
import { speakSentence } from '@/services/vocabularyService'
import type { GrammarPoint } from '@/types'

/** Bước "Ngữ pháp": các mẫu câu của bài, giải thích và ví dụ */
export const GrammarView: React.FC<{ points: GrammarPoint[] }> = ({ points }) => (
  <div className="grammar-list">
    {points.map((p, i) => (
      <article key={i} className="grammar-card">
        <header className="gc-head">
          <span className="gc-num">{i + 1}</span>
          <div>
            <h3 className="gc-pattern" lang="ja">
              {p.pattern}
            </h3>
            <p className="gc-meaning">{p.meaning}</p>
          </div>
        </header>

        {p.structure && (
          <div className="gc-structure" lang="ja">
            <span className="gc-label">Cấu trúc</span>
            {p.structure}
          </div>
        )}

        <p className="gc-explain">{p.explain}</p>

        {p.note && (
          <p className="gc-note">
            <Lightbulb size={15} /> {p.note}
          </p>
        )}

        <ul className="gc-examples">
          {p.examples.map((e, j) => (
            <li key={j}>
              <button className="gc-ex" onClick={() => speakSentence(rubySpeech(e.jp), 0.85)} title="Nghe câu này">
                <Volume2 size={15} className="gc-ex-icon" />
                <span className="gc-ex-jp" lang="ja">
                  <Ruby text={e.jp} />
                </span>
              </button>
              <span className="gc-ex-vi">{e.vi}</span>
            </li>
          ))}
        </ul>
      </article>
    ))}
  </div>
)

/** Khung "Mẫu câu" bên cạnh bước Viết câu: xem lại nhanh từng mẫu của bài mà không phải rời bài tập */
export const GrammarAside: React.FC<{ points: GrammarPoint[] }> = ({ points }) => {
  const [i, setI] = useState(0)
  const p = points[Math.min(i, points.length - 1)]
  if (!p) return null
  return (
    <aside className="gr-aside" aria-label="Mẫu câu của bài">
      <div className="gr-aside-top">
        <span className="gr-aside-tag">Mẫu câu</span>
        {points.length > 1 && (
          <div className="gr-aside-tabs" role="tablist" aria-label="Chọn mẫu câu">
            {points.map((_, n) => (
              <button
                key={n}
                role="tab"
                aria-selected={n === i}
                className={n === i ? 'on' : ''}
                onClick={() => setI(n)}
                title={points[n].pattern}
              >
                {n + 1}
              </button>
            ))}
          </div>
        )}
      </div>
      <h3 className="gr-aside-pattern" lang="ja">
        {p.pattern}
      </h3>
      <p className="gr-aside-meaning">{p.meaning}</p>
      {p.structure && (
        <div className="gr-aside-structure" lang="ja">
          {p.structure}
        </div>
      )}
      <p className="gr-aside-explain">{p.explain}</p>
      <ul className="gr-aside-examples">
        {p.examples.slice(0, 3).map((e, j) => (
          <li key={j}>
            <button onClick={() => speakSentence(rubySpeech(e.jp), 0.85)} title="Nghe câu này" lang="ja">
              <Ruby text={e.jp} />
            </button>
            <span>{e.vi}</span>
          </li>
        ))}
      </ul>
    </aside>
  )
}
