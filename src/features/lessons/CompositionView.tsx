import React, { useMemo, useState } from 'react'
import { CheckCircle2, Circle, Volume2, Eye, EyeOff, Lightbulb, ListChecks } from 'lucide-react'
import { Mascot } from '@/components/mascot/Mascot'
import { Ruby } from '@/components/ui/Ruby'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useProgress } from '@/hooks/useProgress'
import { useFeedbackReveal } from '@/hooks/useFeedbackReveal'
import { rubySpeech } from '@/services/lessons'
import { romajiToHira } from '@/services/sentenceCheck'
import { sfx } from '@/services/sound'
import { speakSentence } from '@/services/vocabularyService'
import type { Composition, CompositionCheck } from '@/types'
import { WpTip } from './WritingView'
import './WritePractice.css'

const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/** Chuẩn hoá bài viết để dò tiêu chí: katakana → hiragana, các đoạn romaji → hiragana */
const normalize = (s: string) =>
  toHira(s.normalize('NFKC')).replace(/[a-z][a-z' -]*/gi, (m) => romajiToHira(m.replace(/[\s-]+/g, '')))

/** Đếm câu: tách theo 。！？ và xuống dòng */
const countSentences = (s: string) =>
  s
    .split(/[。．.！!？?\n]+/)
    .map((x) => x.trim())
    .filter((x) => x.length >= 2).length

const passes = (text: string, c: CompositionCheck) => {
  const has = (x: string) => text.includes(toHira(x))
  return (c.any ? c.any.some(has) : true) && (c.all ? c.all.every(has) : true)
}

/** Bước "Viết đoạn văn": tự viết theo đề + dàn ý, máy dò vài tiêu chí, rồi tự so với bài mẫu */
export const CompositionView: React.FC<{ lessonId: string; comp: Composition }> = ({ lessonId, comp }) => {
  const { progress, setCompositionScore, addXp } = useProgress()
  const [text, setText] = useLocalStorage(`nihongo_comp_${lessonId}`, '')
  const [checked, setChecked] = useState(false)
  const [showModel, setShowModel] = useState(false)
  const [showVi, setShowVi] = useState(false)
  const best = progress.compositions?.[lessonId]
  const { feedbackRef } = useFeedbackReveal(checked)

  const norm = useMemo(() => normalize(text), [text])
  const count = countSentences(text)
  const results = comp.checks.map((c) => passes(norm, c))
  const enough = count >= comp.minSentences
  const score = (results.filter(Boolean).length + (enough ? 1 : 0)) / (comp.checks.length + 1)

  const submit = () => {
    if (!text.trim()) return
    setChecked(true)
    setShowModel(true)
    const first = best === undefined
    setCompositionScore(lessonId, score)
    if (first) addXp(10)
    if (score === 1) sfx.complete()
    else sfx.correct(1)
  }

  const modelText = comp.model.map((m) => m.jp).join('')
  const sentPct = Math.min(100, Math.round((count / Math.max(1, comp.minSentences)) * 100))

  return (
    <div className="wpx">
      <div className="wpx-grid">
        <section className="wpx-card wpx-main" aria-label="Viết đoạn văn">
          <div className="wpx-tags">
            <span className="wpx-tag dir">Viết đoạn</span>
            <span className="wpx-tag lv l1">ít nhất {comp.minSentences} câu</span>
          </div>
          <h3 className="wpx-prompt wpx-cp-topic">{comp.topic}</h3>
          <p className="wpx-sub">{comp.task}</p>

          <div className="wpx-frame">
            <span className="wpx-label">Dàn ý gợi ý</span>
            <ol>
              {comp.frame.map((f, i) => (
                <li key={i}>{f.replace(/^Câu [\d–-]+:\s*/, '')}</li>
              ))}
            </ol>
          </div>

          <label className="wpx-label" htmlFor={`wpx-comp-${lessonId}`}>
            Đoạn văn của bạn
          </label>
          <textarea
            id={`wpx-comp-${lessonId}`}
            className={`wpx-input wpx-textarea jp ${checked ? (score === 1 ? 'ok' : '') : ''}`}
            lang="ja"
            rows={6}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setChecked(false)
            }}
            placeholder="Viết đoạn văn tiếng Nhật ở đây (gõ bằng bộ gõ tiếng Nhật; kana hoặc kanji đều được)…"
            spellCheck={false}
          />
          <div className="wpx-meta">
            <span className={`wpx-meta-count ${enough ? 'ok' : ''}`}>
              {count}/{comp.minSentences} câu
            </span>
            <span>Bản nháp được tự lưu trên máy này</span>
          </div>

          <div className="wpx-actions">
            <button type="button" className="wpx-btn ghost" onClick={() => setShowModel(!showModel)}>
              {showModel ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}{' '}
              {showModel ? 'Ẩn bài mẫu' : 'Xem bài mẫu'}
            </button>
            <span className="wpx-grow" />
            <button type="button" className="wpx-btn red" onClick={submit} disabled={!text.trim()}>
              <ListChecks size={18} aria-hidden="true" /> Kiểm tra bài viết
            </button>
          </div>

          {checked && (
            <div ref={feedbackRef} className="wpx-feedback">
              <div className={`wpx-fb ${score === 1 ? 'ok' : 'no'}`} role="status">
                <Mascot mood={score === 1 ? 'happy' : score >= 0.5 ? 'think' : 'oops'} size={48} still className="wpx-fb-mascot" />
                <div className="wpx-fb-body">
                  <b className="wpx-fb-title">
                    {score === 1 ? 'Đạt đủ mọi tiêu chí — tuyệt vời!' : `Đạt ${Math.round(score * 100)}% tiêu chí`}
                  </b>
                  <ul className="wpx-checks">
                    <li className={enough ? 'ok' : ''}>
                      {enough ? <CheckCircle2 size={18} aria-hidden="true" /> : <Circle size={18} aria-hidden="true" />}
                      <span>
                        Viết ít nhất {comp.minSentences} câu (đang {count})
                        <span className="wpx-sr">{enough ? ': đạt' : ': chưa đạt'}</span>
                      </span>
                    </li>
                    {comp.checks.map((c, i) => (
                      <li key={i} className={results[i] ? 'ok' : ''}>
                        {results[i] ? (
                          <CheckCircle2 size={18} aria-hidden="true" />
                        ) : (
                          <Circle size={18} aria-hidden="true" />
                        )}
                        <span>
                          {c.label}
                          <span className="wpx-sr">{results[i] ? ': đạt' : ': chưa đạt'}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <span className="wpx-fb-note">
                    Máy chỉ dò được các mẫu câu cần dùng. Hãy tự so với bài mẫu: trợ từ đúng chưa, động từ chia đúng chưa,
                    mỗi câu có kết thúc bằng 。 không.
                  </span>
                </div>
              </div>
            </div>
          )}

          {showModel && (
            <div className="wpx-answer">
              <div className="wpx-answer-head">
                <span className="wpx-label">Bài mẫu</span>
                <span className="wpx-grow" />
                <button type="button" className="wpx-link" onClick={() => setShowVi(!showVi)}>
                  {showVi ? 'Ẩn bản dịch' : 'Xem bản dịch'}
                </button>
                <button
                  type="button"
                  className="wpx-play"
                  onClick={() => speakSentence(rubySpeech(modelText), 0.85)}
                  aria-label="Nghe bài mẫu"
                  title="Nghe bài mẫu"
                >
                  <Volume2 size={18} aria-hidden="true" />
                </button>
              </div>
              <p className="wpx-answer-main jp wpx-cp-model" lang="ja">
                {comp.model.map((m, i) => (
                  <Ruby key={i} text={m.jp} />
                ))}
              </p>
              {showVi && <p className="wpx-answer-sub">{comp.model.map((m) => m.vi).join(' ')}</p>}
            </div>
          )}
        </section>

        <div className="wpx-aside">
          <section className="wpx-card wpx-side" aria-label="Viết đoạn · tiêu chí">
            <div className="wpx-side-head">
              <h2 className="wpx-h3">Viết đoạn · tiêu chí</h2>
              {best !== undefined && <span className="wpx-best">Tốt nhất {Math.round(best * 100)}%</span>}
            </div>
            <div
              className="wpx-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={comp.minSentences}
              aria-valuenow={Math.min(count, comp.minSentences)}
              aria-label={`Đã viết ${count}/${comp.minSentences} câu`}
            >
              <i style={{ width: `${sentPct}%` }} />
            </div>
            <ul className="wpx-checks side">
              <li className={checked ? (enough ? 'ok' : 'miss') : ''}>
                <i className={`wpx-sq ${checked ? (enough ? 'ok' : 'bad') : 'todo'}`} aria-hidden="true" />
                <span>Ít nhất {comp.minSentences} câu</span>
              </li>
              {comp.checks.map((c, i) => (
                <li key={i} className={checked ? (results[i] ? 'ok' : 'miss') : ''}>
                  <i className={`wpx-sq ${checked ? (results[i] ? 'ok' : 'bad') : 'todo'}`} aria-hidden="true" />
                  <span>{c.label}</span>
                </li>
              ))}
            </ul>
          </section>
          {comp.tips && comp.tips.length > 0 && (
            <WpTip title="Mẹo viết">
              <ul className="wpx-tips">
                {comp.tips.map((t, i) => (
                  <li key={i}>
                    <Lightbulb size={14} aria-hidden="true" /> {t}
                  </li>
                ))}
              </ul>
            </WpTip>
          )}
        </div>
      </div>
    </div>
  )
}
