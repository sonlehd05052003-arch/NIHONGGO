import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Mascot } from '@/components/mascot/Mascot'
import { WordImage } from '@/components/ui/WordImage'
import { useProgress } from '@/hooks/useProgress'
import { speak } from '@/services/vocabularyService'
import { sfx } from '@/services/sound'
import type { VocabularyItem } from '@/types'
import { GameBar, useCountdown } from './GameBar'
import { pickDistinct, shortMeaning, type GameProps } from './games'

const TIME = 60
const HEARTS = 3
const COLORS = ['#F27985', '#F5B700', '#8FD3B6', '#B7A6E6']

interface Fish {
  word: VocabularyItem
  color: string
  dur: number
  delay: number
}

interface Round {
  id: number
  target: VocabularyItem
  fish: Fish[]
}

function makeRound(words: VocabularyItem[], id: number, last?: VocabularyItem): Round {
  const target = pickDistinct(words.filter((w) => w.id !== last?.id), 1)[0] ?? words[0]
  const others = pickDistinct(words, 3, [target])
  const all = [target, ...others].sort(() => Math.random() - 0.5)
  const colors = [...COLORS].sort(() => Math.random() - 0.5)
  return {
    id,
    target,
    fish: all.map((word, i) => {
      const dur = 14 + Math.random() * 8
      return { word, color: colors[i], dur, delay: -Math.random() * dur }
    }),
  }
}

/** Tama câu cá: cá bơi mang từ, bấm đúng con cá có nghĩa Tama hỏi. 60 giây, 3 mạng. */
export const FishGame: React.FC<GameProps> = ({ words, onEnd, onExit }) => {
  const { recordAnswer } = useProgress()
  const [round, setRound] = useState(() => makeRound(words, 0))
  const [score, setScore] = useState(0)
  const [hearts, setHearts] = useState(HEARTS)
  const [hit, setHit] = useState<{ id: string; ok: boolean } | null>(null)
  const wrong = useRef(new Map<string, VocabularyItem>())
  const ended = useRef(false)
  const scoreRef = useRef(0)

  const finish = () => {
    if (ended.current) return
    ended.current = true
    onEnd({ score: scoreRef.current, wrong: [...wrong.current.values()] })
  }
  const time = useCountdown(TIME, true, finish)

  useEffect(() => {
    if (hearts <= 0) {
      const t = window.setTimeout(finish, 700)
      return () => window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hearts])

  const next = (delay: number) =>
    window.setTimeout(() => {
      if (ended.current) return
      setHit(null)
      setRound((r) => makeRound(words, r.id + 1, r.target))
    }, delay)

  const pick = (f: Fish) => {
    if (hit || hearts <= 0 || ended.current) return
    if (f.word.id === round.target.id) {
      scoreRef.current += 1
      setScore(scoreRef.current)
      setHit({ id: f.word.id, ok: true })
      sfx.correct(scoreRef.current)
      speak(f.word.kana)
      next(650)
    } else {
      sfx.wrong()
      setHit({ id: f.word.id, ok: false })
      setHearts((h) => h - 1)
      if (!wrong.current.has(round.target.id)) {
        wrong.current.set(round.target.id, round.target)
        recordAnswer(round.target.id, false)
      }
      next(1300)
    }
  }

  const ask = useMemo(() => shortMeaning(round.target), [round.target])
  const missedName = hit && !hit.ok ? round.target : null

  return (
    <div className="gm-play gm-fish">
      <GameBar time={time} score={<>🐟 {score}</>} hearts={{ left: hearts, max: HEARTS }} onExit={onExit} />
      <div className="gm-fish-ask">
        <Mascot mood={hit ? (hit.ok ? 'happy' : 'oops') : 'think'} size={84} still />
        <div className="gm-say" aria-live="polite">
          {missedName ? (
            <>
              Con <b>"{ask}"</b> là <b lang="ja">{missedName.kanji || missedName.kana}</b> cơ!
            </>
          ) : (
            <>
              Câu giúp mình con <b>"{ask}"</b> nhé!
            </>
          )}
        </div>
      </div>
      <div className={`gm-water ${hit ? 'hold' : ''}`} key={round.id}>
        <svg className="gm-wave" viewBox="0 0 370 16" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 8 Q46 0 92 8 T184 8 T276 8 T370 8" stroke="#fff" strokeWidth="3" fill="none" opacity=".7" />
        </svg>
        <span className="gm-line" aria-hidden="true" />
        {round.fish.map((f, i) => {
          const state = hit?.id === f.word.id ? (hit.ok ? 'caught' : 'bad') : missedName?.id === f.word.id ? 'show' : ''
          return (
            <div
              key={f.word.id}
              className="gm-lane"
              style={{ top: `${10 + i * 22}%`, '--dur': `${f.dur}s`, '--delay': `${f.delay}s` } as React.CSSProperties}
            >
              <button
                className={`gm-fishy ${state}`}
                style={{ '--fc': f.color } as React.CSSProperties}
                onClick={() => pick(f)}
                aria-label={f.word.kanji || f.word.kana}
              >
                <span className="gm-fish-body">
                  <i className="gm-eye" />
                  <span className="gm-fish-img">
                    <WordImage word={f.word} size="thumb" />
                  </span>
                  <b lang="ja">{f.word.kanji || f.word.kana}</b>
                </span>
                <span className="gm-tail" />
              </button>
              {state === 'caught' && <span className="gm-plus">+1 đúng rồi!</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
