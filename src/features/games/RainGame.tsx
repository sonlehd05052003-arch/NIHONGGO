import React, { useEffect, useRef, useState } from 'react'
import { sfx } from '@/services/sound'
import { ROMAJI, ROMAJI_ALT } from '@/features/kana/kanaData'
import { GameBar } from './GameBar'
import type { GameResult } from './games'

const HEARTS = 3
const MAX_DROPS = 7

interface Drop {
  id: number
  ch: string
  /** 0..1 theo chiều ngang / dọc của khung mưa */
  x: number
  y: number
  speed: number
}

const toHira = (c: string) => c.replace(/[ァ-ヶ]/g, (k) => String.fromCharCode(k.charCodeAt(0) - 0x60))
const readings = (c: string) => {
  const h = toHira(c)
  return [ROMAJI[h], ...(ROMAJI_ALT[h] ?? [])].filter(Boolean)
}

/** Mưa kana: chữ rơi xuống, gõ romaji để hứng trước khi chạm đất. 3 mạng, càng lâu càng nhanh. */
export const RainGame: React.FC<{
  chars: string[]
  label: string
  onEnd: (r: Omit<GameResult, 'game'>) => void
  onExit: () => void
}> = ({ chars, label, onEnd, onExit }) => {
  const [drops, setDrops] = useState<Drop[]>([])
  const [score, setScore] = useState(0)
  const [hearts, setHearts] = useState(HEARTS)
  const [typed, setTyped] = useState('')
  const [bad, setBad] = useState(false)
  const [pops, setPops] = useState<{ id: number; x: number; y: number; ch: string }[]>([])
  const st = useRef({ drops: [] as Drop[], score: 0, hearts: HEARTS, nextId: 1, spawnIn: 0.3, missed: [] as string[], over: false, started: Date.now() })
  const input = useRef<HTMLInputElement>(null)
  const endRef = useRef(onEnd)
  useEffect(() => {
    endRef.current = onEnd
  })

  useEffect(() => {
    input.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const s = st.current
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (s.over) return
      // Tốc độ & nhịp rơi tăng dần theo số chữ đã hứng
      const level = Math.min(1, s.score / 40)
      s.spawnIn -= dt
      if (s.spawnIn <= 0 && s.drops.length < MAX_DROPS) {
        s.spawnIn = 1.9 - level * 1.15
        const recent = s.drops.slice(-3).map((d) => d.x)
        let x = 0.05 + Math.random() * 0.8
        for (let k = 0; k < 6 && recent.some((r) => Math.abs(r - x) < 0.14); k++) x = 0.05 + Math.random() * 0.8
        const onScreen = new Set(s.drops.map((d) => d.ch))
        const pool = chars.filter((c) => !onScreen.has(c))
        const ch = (pool.length ? pool : chars)[Math.floor(Math.random() * (pool.length || chars.length))]
        s.drops.push({ id: s.nextId++, ch, x, y: -0.08, speed: 0.075 + level * 0.11 + Math.random() * 0.02 })
      }
      let lost = 0
      s.drops = s.drops.filter((d) => {
        d.y += d.speed * dt
        if (d.y >= 1) {
          lost++
          s.missed.push(d.ch)
          return false
        }
        return true
      })
      if (lost) {
        s.hearts = Math.max(0, s.hearts - lost)
        setHearts(s.hearts)
        sfx.wrong()
        if (s.hearts === 0) {
          s.over = true
          setDrops([...s.drops])
          window.setTimeout(
            () =>
              endRef.current({
                score: s.score,
                wrong: [],
                missed: [...new Set(s.missed)],
                note: `trụ được ${Math.round((Date.now() - s.started) / 1000)} giây`,
              }),
            700,
          )
          return
        }
      }
      setDrops(s.drops.map((d) => ({ ...d })))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [chars])

  /** Hứng chữ thấp nhất khớp với cách đọc vừa gõ */
  const catchDrop = (v: string) => {
    const s = st.current
    const hits = s.drops.filter((d) => readings(d.ch).includes(v))
    if (!hits.length) return false
    const d = hits.reduce((a, b) => (b.y > a.y ? b : a))
    s.drops = s.drops.filter((x) => x.id !== d.id)
    s.score += 1
    setScore(s.score)
    setDrops(s.drops.map((x) => ({ ...x })))
    sfx.correct(Math.min(s.score, 8))
    const pid = d.id
    setPops((p) => [...p, { id: pid, x: d.x, y: d.y, ch: d.ch }])
    window.setTimeout(() => setPops((p) => p.filter((q) => q.id !== pid)), 500)
    return true
  }

  const onType = (raw: string) => {
    if (st.current.over) return
    const v = raw.toLowerCase().replace(/[^a-z]/g, '')
    const all = st.current.drops.flatMap((d) => readings(d.ch))
    // Khớp trọn và không còn chữ nào dài hơn bắt đầu bằng phần đã gõ (n / na) → hứng luôn
    if (all.includes(v) && !all.some((r) => r !== v && r.startsWith(v)) && catchDrop(v)) {
      setTyped('')
      return
    }
    if (v && !all.some((r) => r.startsWith(v))) {
      setBad(true)
      window.setTimeout(() => setBad(false), 300)
      setTyped('')
      return
    }
    setTyped(v)
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    if (typed && catchDrop(typed)) setTyped('')
    else if (typed) {
      setBad(true)
      window.setTimeout(() => setBad(false), 300)
      setTyped('')
    }
  }

  return (
    <div className="gm-play gm-rain" onClick={() => input.current?.focus({ preventScroll: true })}>
      <GameBar title={`Mưa kana · ${label}`} score={score} hearts={{ left: hearts, max: HEARTS }} onExit={onExit} dark />
      <div className="gm-sky">
        {drops.map((d) => (
          <span
            key={d.id}
            lang="ja"
            className={`gm-drop ${d.y > 0.72 ? 'hot' : ''}`}
            style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%` }}
          >
            {d.ch}
          </span>
        ))}
        {pops.map((p) => (
          <span key={p.id} lang="ja" className="gm-drop gm-drop-pop" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}>
            {p.ch}
          </span>
        ))}
        <div className="gm-ground" />
      </div>
      <div className="gm-rain-input">
        <input
          ref={input}
          className={bad ? 'bad' : ''}
          value={typed}
          onChange={(e) => onType(e.target.value)}
          onKeyDown={onKey}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          aria-label="Gõ romaji"
          placeholder="Gõ romaji, vd. ka"
        />
        <span className="gm-hint">Gõ đúng romaji là hứng được chữ · ん: gõ n rồi Enter</span>
      </div>
    </div>
  )
}
