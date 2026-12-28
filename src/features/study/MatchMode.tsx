import React, { useEffect, useMemo, useState } from 'react'
import { Timer } from 'lucide-react'
import { useProgress } from '@/hooks/useProgress'
import { WordImage } from '@/components/ui/WordImage'
import { optionMeaning, shuffle } from '@/services/vocabularyService'
import { sfx } from '@/services/sound'
import type { VocabularyItem } from '@/types'
import { ResultView, SessionHeader, type ModeProps } from './shared'
import { useSessionGame } from './useSessionGame'

const PAIRS_PER_ROUND = 6

interface Tile {
  key: string
  wordId: string
  text: string
  jp: boolean
  word: VocabularyItem
}

const JP_RUN = /\s*(?:của|như|=)?\s*[぀-ヿ一-鿿]+/g

/**
 * Nghĩa trên thẻ: bỏ chú thích có chữ Nhật trong ngoặc ("(thể thông thường của そちら)") vì gây nhiễu / lộ đáp án.
 * Nếu bỏ đi thì trùng nghĩa với từ khác trong vòng (こっち / こちら đều "phía này"): giữ chú thích, chỉ bỏ phần chữ Nhật
 * → "phía này (thể thông thường)".
 */
function tileMeanings(words: VocabularyItem[]): Map<string, string> {
  const short = new Map(words.map((w) => [w.id, optionMeaning(w)]))
  const seen = new Map<string, number>()
  for (const m of short.values()) seen.set(m, (seen.get(m) ?? 0) + 1)
  return new Map(
    words.map((w) => {
      const m = short.get(w.id)!
      if (seen.get(m)! < 2) return [w.id, m]
      const soft = w.meaningVi
        .replace(/[（(][^）)]*[）)]/g, (p) => p.replace(JP_RUN, '').replace(/^[（(]\s*[）)]$/, ''))
        .replace(/\s+/g, ' ')
        .trim()
      return [w.id, soft]
    }),
  )
}

function makeTiles(words: VocabularyItem[]): Tile[] {
  const meaning = tileMeanings(words)
  return shuffle(
    words.flatMap((w) => [
      { key: `${w.id}-jp`, wordId: w.id, text: w.kanji || w.kana, jp: true, word: w },
      { key: `${w.id}-vi`, wordId: w.id, text: meaning.get(w.id)!, jp: false, word: w },
    ]),
  )
}

const fmt = (ms: number) => `${(ms / 1000).toFixed(1)}s`

export const MatchMode: React.FC<ModeProps> = ({ deck, fullDeck, onExit, onRestart }) => {
  const { recordAnswer } = useProgress()
  const game = useSessionGame()
  const rounds = useMemo(() => {
    const r: VocabularyItem[][] = []
    for (let i = 0; i < deck.length; i += PAIRS_PER_ROUND) r.push(deck.slice(i, i + PAIRS_PER_ROUND))
    // Gộp vòng cuối quá ít cặp vào vòng trước
    if (r.length > 1 && r[r.length - 1].length < 3) r[r.length - 2].push(...r.pop()!)
    return r
  }, [deck])

  const [round, setRound] = useState(0)
  const [tiles, setTiles] = useState(() => makeTiles(rounds[0] ?? []))
  const [matched, setMatched] = useState<Set<string>>(new Set())
  const [picked, setPicked] = useState<Tile | null>(null)
  const [flash, setFlash] = useState<{ keys: string[]; ok: boolean } | null>(null)
  const [mistakes, setMistakes] = useState<Map<string, VocabularyItem>>(new Map())
  const [start] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())
  const [endTime, setEndTime] = useState<number | null>(null)

  const done = endTime !== null

  useEffect(() => {
    if (done) return
    const t = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(t)
  }, [done])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onExit()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onExit])

  const byId = useMemo(() => new Map(deck.map((w) => [w.id, w])), [deck])

  const click = (t: Tile) => {
    if (matched.has(t.key) || flash) return
    sfx.tap()
    if (!picked) return setPicked(t)
    if (picked.key === t.key) return setPicked(null)
    if (picked.jp === t.jp) return setPicked(t)

    const jpTile = picked.jp ? picked : t
    const viTile = picked.jp ? t : picked
    // Từ đồng nghĩa trong cùng vòng (朝 / 午前 đều "buổi sáng"): thẻ nghĩa giống hệt nhau thì ghép thẻ nào cũng đúng
    const ownText = tiles.find((x) => !x.jp && x.wordId === jpTile.wordId)?.text
    const ok = jpTile.wordId === viTile.wordId || ownText === viTile.text
    setFlash({ keys: [picked.key, t.key], ok })
    setPicked(null)
    if (!ok) {
      setMistakes((m) => new Map(m).set(picked.wordId, byId.get(picked.wordId)!).set(t.wordId, byId.get(t.wordId)!))
      recordAnswer(picked.wordId, false)
      game.miss()
    } else {
      recordAnswer(jpTile.wordId, !mistakes.has(jpTile.wordId))
      game.hit(5)
    }
    window.setTimeout(
      () => {
        setFlash(null)
        if (!ok) return
        const nextMatched = new Set(matched).add(jpTile.key).add(viTile.key)
        if (nextMatched.size < tiles.length) return setMatched(nextMatched)
        if (round + 1 < rounds.length) {
          setRound(round + 1)
          setTiles(makeTiles(rounds[round + 1]))
          setMatched(new Set())
        } else {
          setMatched(nextMatched)
          setEndTime(Date.now())
        }
      },
      ok ? 250 : 500,
    )
  }

  if (done) {
    const wrong = [...mistakes.values()]
    return (
      <ResultView
        title="Ghép xong toàn bộ!"
        accuracy={1 - wrong.length / deck.length}
        game={game}
        scoreText={
          <>
            Thời gian <b className="hl">{fmt(endTime - start)}</b> · {wrong.length} từ ghép nhầm
          </>
        }
        deck={fullDeck}
        wrong={wrong}
        onExit={onExit}
        onRestart={onRestart}
      />
    )
  }

  const doneBefore = rounds.slice(0, round).reduce((s, r) => s + r.length, 0)
  /** Số cặp đã ghép trong vòng (matched giữ khoá của cả hai thẻ) */
  const pairsDone = matched.size / 2

  return (
    <>
      <SessionHeader
        title={`Ghép thẻ · Vòng ${round + 1}/${rounds.length}`}
        current={doneBefore + pairsDone}
        resumeAt={doneBefore}
        total={deck.length}
        onExit={onExit}
        game={game}
        right={
          <span className="timer">
            <Timer size={15} /> {fmt(now - start)}
          </span>
        }
      />
      <div className="match-grid">
        {tiles.map((t) => {
          const isMatched = matched.has(t.key)
          const f = flash?.keys.includes(t.key) ? (flash.ok ? 'ok' : 'bad') : ''
          return (
            <button
              key={t.key}
              className={`match-tile ${t.jp ? 'jp' : t.word.image ? 'has-img' : ''} ${picked?.key === t.key ? 'picked' : ''} ${f} ${isMatched ? 'gone' : ''}`}
              onClick={() => click(t)}
              disabled={isMatched}
            >
              {!t.jp && t.word.image && <WordImage word={t.word} size="tile" />}
              <span className="match-text">{t.text}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}
