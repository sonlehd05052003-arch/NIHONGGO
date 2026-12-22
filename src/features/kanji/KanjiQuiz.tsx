import React, { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, XCircle, RotateCcw, Repeat, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Confetti } from '@/components/ui/Confetti'
import { Mascot } from '@/components/mascot/Mascot'
import { useProgress } from '@/hooks/useProgress'
import { buildKanjiQuiz, kanjiLabel, type KanjiItem, type KanjiQuestion } from '@/services/kanji'
import { speak } from '@/services/vocabularyService'
import { isSoundOn, sfx } from '@/services/sound'
import { SessionHeader } from '@/features/study/shared'
import { useSessionGame } from '@/features/study/useSessionGame'
import { isFromControl } from '@/features/study/keys'
import '@/features/study/StudyPage.css'

const PROMPT: Record<KanjiQuestion['type'], string> = {
  meaning: 'Âm Hán Việt và nghĩa của chữ này là gì?',
  kanji: 'Chữ Hán nào có âm Hán Việt và nghĩa này?',
  reading: 'Từ này đọc là gì?',
}

export const KanjiQuiz: React.FC<{
  set: KanjiItem[]
  all: KanjiItem[]
  title: string
  onExit: () => void
}> = ({ set, all, title, onExit }) => {
  const { recordKanji } = useProgress()
  const game = useSessionGame()
  const [round, setRound] = useState(() => ({ id: 0, qs: buildKanjiQuiz(set, all) }))
  const [idx, setIdx] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [wrong, setWrong] = useState<KanjiItem[]>([])
  const timer = useRef<number | undefined>(undefined)
  const qs = round.qs
  const q = qs[idx]
  const done = idx >= qs.length

  const restart = (items: KanjiItem[]) => {
    window.clearTimeout(timer.current)
    setRound((r) => ({ id: r.id + 1, qs: buildKanjiQuiz(items, all) }))
    setIdx(0)
    setSelected(null)
    setWrong([])
  }

  const next = useCallback(() => {
    window.clearTimeout(timer.current)
    setSelected(null)
    setIdx((i) => i + 1)
  }, [])

  const choose = useCallback(
    (i: number) => {
      if (selected !== null || !q) return
      setSelected(i)
      const ok = i === q.answer
      recordKanji(q.kanji.c, ok)
      if (q.word && isSoundOn()) speak(q.word.kana.split('、')[0])
      if (ok) {
        game.hit()
        timer.current = window.setTimeout(next, 900)
      } else {
        game.miss()
        setWrong((w) => [...w, q.kanji])
      }
    },
    [q, selected, recordKanji, game, next],
  )

  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onExit()
      if (done) return
      const n = Number(e.key)
      if (n >= 1 && n <= 4) choose(n - 1)
      else if (e.key === 'Enter' && selected !== null && !isFromControl(e)) next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choose, next, selected, done, onExit])

  if (!qs.length) {
    return (
      <Card hoverEffect={false} className="result-card">
        <p>Chưa có câu hỏi cho các chữ này.</p>
        <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={onExit}>
          Quay lại
        </Button>
      </Card>
    )
  }

  if (done) return <KanjiResult total={qs.length} wrong={wrong} onRetry={restart} set={set} onExit={onExit} />

  return (
    <div key={round.id} className="kj-quiz">
      <SessionHeader title={title} current={idx} total={qs.length} onExit={onExit} right={`${idx + 1} / ${qs.length}`} game={game} />
      <div key={idx} className={`q-box enter ${selected === null ? '' : selected === q.answer ? 'ok' : 'bad'}`}>
        <p className="q-prompt">{PROMPT[q.type]}</p>
        {q.type === 'meaning' && <div className="q-main jp kj-q-char">{q.kanji.c}</div>}
        {q.type === 'kanji' && <div className="q-main vi">{kanjiLabel(q.kanji)}</div>}
        {q.type === 'reading' && q.word && (
          <>
            <div className="q-main jp">{q.word.kanji}</div>
            {selected !== null && <div className="q-sub">{q.word.meaningVi}</div>}
          </>
        )}
      </div>
      <div className="q-options">
        {q.options.map((o, i) => {
          let cls = ''
          if (selected !== null) cls = i === q.answer ? 'correct' : i === selected ? 'incorrect' : 'dim'
          return (
            <button key={o} className={`q-option ${cls}`} onClick={() => choose(i)} disabled={selected !== null}>
              <span className="q-key">{i + 1}</span>
              <span className={`q-text ${q.type === 'meaning' ? '' : 'jp'} ${q.type === 'kanji' ? 'kj-opt-char' : ''}`}>{o}</span>
              {cls === 'correct' && <CheckCircle2 size={20} />}
              {cls === 'incorrect' && <XCircle size={20} />}
            </button>
          )
        })}
      </div>
      {selected !== null && selected !== q.answer && (
        <div className="q-feedback">
          <div>
            <b className="jp">{q.kanji.c}</b> {kanjiLabel(q.kanji)}
            {q.word && ` · ${q.word.kanji}（${q.word.kana}）${q.word.meaningVi}`}
          </div>
          <Button onClick={next}>
            Tiếp tục <span className="kbd-hint">(Enter)</span>
          </Button>
        </div>
      )}
    </div>
  )
}

const KanjiResult: React.FC<{
  total: number
  wrong: KanjiItem[]
  set: KanjiItem[]
  onRetry: (items: KanjiItem[]) => void
  onExit: () => void
}> = ({ total, wrong, set, onRetry, onExit }) => {
  const score = total - wrong.length
  const acc = score / total
  useEffect(() => {
    if (acc >= 0.5) sfx.complete()
  }, [acc])
  return (
    <Card glass hoverEffect={false} className="result-card">
      {acc >= 0.8 && <Confetti />}
      <Mascot mood={acc >= 0.8 ? 'happy' : acc >= 0.5 ? 'hello' : 'oops'} size={104} className="result-mascot" />
      <h2 className="result-title">{acc === 1 ? 'Xuất sắc! 🎉' : 'Hoàn thành'}</h2>
      <p className="result-score">
        Đúng <b className="hl">{score}</b> / {total} câu ({Math.round(acc * 100)}%)
      </p>
      <div className="result-actions">
        {wrong.length > 0 && (
          <Button icon={<Repeat size={16} />} onClick={() => onRetry([...new Set(wrong)])}>
            Luyện lại {new Set(wrong).size} chữ sai
          </Button>
        )}
        <Button variant="outline" icon={<RotateCcw size={16} />} onClick={() => onRetry(set)}>
          Làm lại
        </Button>
        <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={onExit}>
          Quay lại
        </Button>
      </div>
      {wrong.length > 0 && (
        <div className="result-list">
          <h3 className="result-list-title">Chữ cần ôn lại</h3>
          {[...new Set(wrong)].map((k) => (
            <div key={k.c} className="kj-wrong-row">
              <span className="jp">{k.c}</span>
              <b>{k.hv}</b>
              <span>{k.vi}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
