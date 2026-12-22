import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Check, X as XIcon } from 'lucide-react'
import { useProgress } from '@/hooks/useProgress'
import { speak } from '@/services/vocabularyService'
import { sfx } from '@/services/sound'
import type { VocabularyItem } from '@/types'
import { GameBar, useCountdown } from './GameBar'
import { pickDistinct, shortMeaning, type GameProps } from './games'

const TIME = 60

interface Item {
  id: number
  word: VocabularyItem
  meaning: string
  truth: boolean
}

function makeItem(words: VocabularyItem[], id: number, last?: VocabularyItem): Item {
  const [word, other] = pickDistinct(words.filter((w) => w.id !== last?.id), 2)
  const truth = Math.random() < 0.5 || !other
  return { id, word, meaning: shortMeaning(truth ? word : other), truth }
}

/** Đúng hay sai 60 giây: từ + nghĩa hiện ra, bấm Đúng / Sai thật nhanh */
export const TrueFalseGame: React.FC<GameProps> = ({ words, onEnd, onExit }) => {
  const { recordAnswer } = useProgress()
  const [item, setItem] = useState(() => makeItem(words, 0))
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null)
  const st = useRef({ score: 0, answered: 0, combo: 0, wrong: new Map<string, VocabularyItem>(), over: false, busy: false })

  const finish = () => {
    const s = st.current
    if (s.over) return
    s.over = true
    onEnd({ score: s.score, wrong: [...s.wrong.values()], note: `trả lời ${s.answered} câu trong 60 giây` })
  }
  const time = useCountdown(TIME, true, finish)

  const answer = useCallback(
    (yes: boolean) => {
      const s = st.current
      if (s.over || s.busy) return
      s.busy = true
      s.answered += 1
      const ok = yes === item.truth
      if (ok) {
        s.score += 1
        setScore(s.score)
        s.combo += 1
        setCombo(s.combo)
        sfx.correct(s.combo)
      } else {
        sfx.wrong()
        s.combo = 0
        setCombo(0)
        if (!s.wrong.has(item.word.id)) {
          s.wrong.set(item.word.id, item.word)
          recordAnswer(item.word.id, false)
        }
      }
      setFlash(ok ? 'ok' : 'bad')
      window.setTimeout(
        () => {
          s.busy = false
          setFlash(null)
          setItem((it) => makeItem(words, it.id + 1, it.word))
        },
        ok ? 260 : 900,
      )
    },
    [item, words, recordAnswer],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'd') answer(true)
      else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 's') answer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [answer])

  const frac = time / TIME
  const r = 44
  const C = 2 * Math.PI * r
  return (
    <div className="gm-play gm-tf">
      <GameBar title="Đúng hay sai" score={<>✓ {score}</>} onExit={onExit} />
      <div className="gm-tf-top">
        <svg className={`gm-ring ${time <= 10 ? 'warn' : ''}`} viewBox="0 0 108 108" width="108" height="108" aria-label={`Còn ${Math.ceil(time)} giây`}>
          <circle cx="54" cy="54" r={r} className="gm-ring-bg" />
          <circle
            cx="54"
            cy="54"
            r={r}
            className="gm-ring-fg"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - frac)}
            transform="rotate(-90 54 54)"
          />
          <text x="54" y="64" textAnchor="middle">
            {Math.ceil(time)}
          </text>
        </svg>
        {combo >= 3 && <span className="gm-combo">🔥 {combo} liên tiếp</span>}
      </div>
      <div key={item.id} className={`gm-tf-card ${flash ?? ''}`}>
        <button className="gm-tf-jp" lang="ja" onClick={() => speak(item.word.kana)} title="Nghe">
          {item.word.kanji || item.word.kana}
        </button>
        {item.word.kanji && (
          <span className="gm-tf-kana" lang="ja">
            {item.word.kana}
          </span>
        )}
        <span className="gm-tf-eq">nghĩa là</span>
        <b className="gm-tf-vi">{item.meaning}</b>
        {flash === 'bad' && (
          <span className="gm-tf-fix">
            {item.truth ? 'Nghĩa này đúng đấy!' : <>Sai rồi, nghĩa đúng: <b>{shortMeaning(item.word)}</b></>}
          </span>
        )}
      </div>
      <div className="gm-tf-btns">
        <button className="gm-tf-btn yes" onClick={() => answer(true)}>
          <Check size={26} strokeWidth={3} /> Đúng
          <kbd>←</kbd>
        </button>
        <button className="gm-tf-btn no" onClick={() => answer(false)}>
          <XIcon size={26} strokeWidth={3} /> Sai
          <kbd>→</kbd>
        </button>
      </div>
    </div>
  )
}
