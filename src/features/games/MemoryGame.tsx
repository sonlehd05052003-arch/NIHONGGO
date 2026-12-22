import React, { useEffect, useRef, useState } from 'react'
import { speak, shuffle } from '@/services/vocabularyService'
import { sfx } from '@/services/sound'
import type { VocabularyItem } from '@/types'
import { GameBar } from './GameBar'
import { fmtTime, pickDistinct, shortMeaning, type GameProps } from './games'

export const PAIRS = 6

interface CardT {
  key: string
  word: VocabularyItem
  text: string
  jp: boolean
}

/** Lật thẻ trí nhớ: 6 cặp (từ ↔ nghĩa), tìm hết các cặp với ít lượt nhất */
export const MemoryGame: React.FC<GameProps> = ({ words, onEnd, onExit }) => {
  const [cards] = useState<CardT[]>(() =>
    shuffle(
      pickDistinct(words, PAIRS).flatMap((w) => [
        { key: `${w.id}-j`, word: w, text: w.kanji || w.kana, jp: true },
        { key: `${w.id}-v`, word: w, text: shortMeaning(w), jp: false },
      ]),
    ),
  )
  const [open, setOpen] = useState<string[]>([])
  const [matched, setMatched] = useState<Set<string>>(new Set())
  const [turns, setTurns] = useState(0)
  const [bad, setBad] = useState(false)
  const [start] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())
  const lock = useRef(false)
  const pairs = cards.length / 2

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (pairs > 0 && matched.size === pairs) {
      const secs = Math.round((Date.now() - start) / 1000)
      const t = window.setTimeout(() => onEnd({ score: turns, wrong: [], note: `${pairs} cặp trong ${fmtTime(secs)}` }), 900)
      return () => window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matched])

  const flip = (c: CardT) => {
    if (lock.current || open.includes(c.key) || matched.has(c.word.id)) return
    sfx.flip()
    if (c.jp) speak(c.word.kana)
    if (open.length === 0) {
      setOpen([c.key])
      return
    }
    const first = cards.find((x) => x.key === open[0])!
    setOpen([open[0], c.key])
    setTurns((t) => t + 1)
    if (first.word.id === c.word.id) {
      window.setTimeout(() => {
        setMatched((m) => new Set(m).add(c.word.id))
        setOpen([])
        sfx.correct(matched.size + 1)
      }, 350)
    } else {
      lock.current = true
      setBad(true)
      window.setTimeout(() => {
        setOpen([])
        setBad(false)
        lock.current = false
      }, 950)
    }
  }

  const done = matched.size === pairs && pairs > 0
  return (
    <div className="gm-play gm-cards-play">
      <GameBar
        title="Lật thẻ trí nhớ"
        score={`${turns} lượt`}
        onExit={onExit}
      />
      <div className="gm-cards-meta">
        <span>
          Đã tìm <b>{matched.size}</b> / {pairs} cặp
        </span>
        <span>{fmtTime(Math.round(((done ? now : Date.now()) - start) / 1000))}</span>
      </div>
      <div className="gm-cards">
        {cards.map((c) => {
          const isOpen = open.includes(c.key)
          const isDone = matched.has(c.word.id)
          return (
            <button
              key={c.key}
              className={`gm-card ${isOpen || isDone ? 'up' : ''} ${isDone ? 'done' : ''} ${isOpen && bad ? 'bad' : ''}`}
              onClick={() => flip(c)}
              aria-label={isOpen || isDone ? c.text : 'Thẻ úp'}
              disabled={isDone}
            >
              <span className="gm-card-in">
                <span className="gm-card-back" aria-hidden="true">
                  <i />
                </span>
                <span className={`gm-card-face ${c.jp ? 'jp' : 'vi'}`} lang={c.jp ? 'ja' : undefined}>
                  {c.text}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
