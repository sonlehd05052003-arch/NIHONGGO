import React, { useMemo, useState } from 'react'
import { CheckCircle2, Circle, Volume2, Eye, EyeOff, Lightbulb, NotebookPen, ListChecks } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Ruby } from '@/components/ui/Ruby'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useProgress } from '@/hooks/useProgress'
import { useFeedbackReveal } from '@/hooks/useFeedbackReveal'
import { rubySpeech } from '@/services/lessons'
import { romajiToHira } from '@/services/sentenceCheck'
import { sfx } from '@/services/sound'
import { speakSentence } from '@/services/vocabularyService'
import type { Composition, CompositionCheck } from '@/types'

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

  return (
    <div className="writing">
      <div className="wr-card cp-card">
        <div className="cp-head">
          <span className="wr-dir vj">
            <NotebookPen size={13} /> Viết đoạn văn
          </span>
          {best !== undefined && <span className="reading-best">Tốt nhất: {Math.round(best * 100)}%</span>}
        </div>
        <h3 className="cp-topic">{comp.topic}</h3>
        <p className="cp-task">{comp.task}</p>

        <div className="cp-frame">
          <span className="wr-label">Dàn ý gợi ý</span>
          <ol>
            {comp.frame.map((f, i) => (
              <li key={i}>{f.replace(/^Câu [\d–-]+:\s*/, '')}</li>
            ))}
          </ol>
        </div>

        <textarea
          className="cp-input"
          lang="ja"
          rows={6}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setChecked(false)
          }}
          placeholder="Viết đoạn văn tiếng Nhật ở đây (gõ bằng bộ gõ tiếng Nhật; kana hoặc kanji đều được)…"
          spellCheck={false}
          aria-label="Đoạn văn của bạn"
        />
        <div className="cp-meta">
          <span className={enough ? 'ok' : ''}>
            {count}/{comp.minSentences} câu
          </span>
          <span>Bản nháp được tự lưu trên máy này</span>
        </div>

        <div className="wr-actions">
          <button type="button" className="ad-link" onClick={() => setShowModel(!showModel)}>
            {showModel ? <EyeOff size={14} /> : <Eye size={14} />} {showModel ? 'Ẩn bài mẫu' : 'Xem bài mẫu'}
          </button>
          <Button icon={<ListChecks size={16} />} onClick={submit} disabled={!text.trim()}>
            Kiểm tra bài viết
          </Button>
        </div>

        {checked && (
          <div ref={feedbackRef} className={`wr-feedback ${score === 1 ? 'ok' : 'bad'}`} role="status">
            <p className="wr-verdict">
              {score === 1 ? <CheckCircle2 size={18} /> : <ListChecks size={18} />}
              {score === 1 ? 'Đạt đủ mọi tiêu chí — tuyệt vời!' : `Đạt ${Math.round(score * 100)}% tiêu chí`}
            </p>
            <ul className="cp-checks">
              <li className={enough ? 'ok' : ''}>
                {enough ? <CheckCircle2 size={15} /> : <Circle size={15} />} Viết ít nhất {comp.minSentences} câu (đang{' '}
                {count})
              </li>
              {comp.checks.map((c, i) => (
                <li key={i} className={results[i] ? 'ok' : ''}>
                  {results[i] ? <CheckCircle2 size={15} /> : <Circle size={15} />} {c.label}
                </li>
              ))}
            </ul>
            <p className="reading-help">
              Máy chỉ dò được các mẫu câu cần dùng. Hãy tự so với bài mẫu: trợ từ đúng chưa, động từ chia đúng chưa, mỗi
              câu có kết thúc bằng 。 không.
            </p>
          </div>
        )}

        {showModel && (
          <div className="cp-model">
            <div className="cp-model-head">
              <span className="wr-label">Bài mẫu</span>
              <button
                type="button"
                className="icon-btn sm"
                onClick={() => speakSentence(rubySpeech(modelText), 0.85)}
                title="Nghe bài mẫu"
              >
                <Volume2 size={16} />
              </button>
              <button type="button" className="ad-link" onClick={() => setShowVi(!showVi)}>
                {showVi ? 'Ẩn bản dịch' : 'Xem bản dịch'}
              </button>
            </div>
            <p className="cp-model-jp" lang="ja">
              {comp.model.map((m, i) => (
                <Ruby key={i} text={m.jp} />
              ))}
            </p>
            {showVi && <p className="cp-model-vi">{comp.model.map((m) => m.vi).join(' ')}</p>}
          </div>
        )}

        {comp.tips && comp.tips.length > 0 && (
          <ul className="cp-tips">
            {comp.tips.map((t, i) => (
              <li key={i}>
                <Lightbulb size={14} /> {t}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
