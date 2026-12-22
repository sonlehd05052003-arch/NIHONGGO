import React, { useEffect, useState } from 'react'
import { RotateCcw, Hash } from 'lucide-react'

// Thứ tự nét: KanjiVG (© Ulrich Apel, CC BY-SA 3.0) — tải từng chữ qua CDN khi cần
const KANJIVG = 'https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@r20250816/kanji/'

interface StrokeData {
  paths: string[]
  nums: { x: number; y: number; n: string }[]
}

const cache = new Map<string, Promise<StrokeData>>()

export function loadStrokes(c: string): Promise<StrokeData> {
  const hex = c.codePointAt(0)!.toString(16).padStart(5, '0')
  let p = cache.get(hex)
  if (!p) {
    p = fetch(`${KANJIVG}${hex}.svg`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.text()
      })
      .then((txt) => {
        const doc = new DOMParser().parseFromString(txt, 'image/svg+xml')
        const paths = [...doc.querySelectorAll('path')]
          .filter((el) => /-s\d+$/.test(el.getAttribute('id') ?? ''))
          .sort((a, b) => Number(a.id.split('-s').pop()) - Number(b.id.split('-s').pop()))
          .map((el) => el.getAttribute('d') ?? '')
        const nums = [...doc.querySelectorAll('text')].map((t) => {
          const m = /matrix\(1 0 0 1 ([\d.]+) ([\d.]+)\)/.exec(t.getAttribute('transform') ?? '')
          return { x: Number(m?.[1] ?? 0), y: Number(m?.[2] ?? 0), n: t.textContent ?? '' }
        })
        if (!paths.length) throw new Error('empty')
        return { paths, nums }
      })
    p.catch(() => cache.delete(hex))
    cache.set(hex, p)
  }
  return p
}

const STROKE_SEC = 0.55

/** Hoạt ảnh viết từng nét; lỗi mạng thì hiện chữ tĩnh */
/** `onPress`: bấm vào ô chữ (vd. để phát âm) — đồng thời vẽ lại từ đầu */
export const StrokeOrder: React.FC<{ char: string; size?: number; onPress?: () => void }> = ({ char, size = 200, onPress }) => {
  const [data, setData] = useState<{ c: string; d: StrokeData | null } | null>(null)
  const [run, setRun] = useState(0)
  const [showNums, setShowNums] = useState(false)

  useEffect(() => {
    let alive = true
    loadStrokes(char).then(
      (d) => alive && setData({ c: char, d }),
      () => alive && setData({ c: char, d: null }),
    )
    return () => {
      alive = false
    }
  }, [char])

  const cur = data?.c === char ? data : null
  return (
    <div className="kj-stroke" style={{ width: size }}>
      <div
        className={`kj-stroke-box ${onPress ? 'press' : ''}`}
        style={{ width: size, height: size }}
        {...(onPress && {
          role: 'button',
          tabIndex: 0,
          title: 'Bấm để nghe và xem lại cách viết',
          onClick: () => {
            setRun((r) => r + 1)
            onPress()
          },
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key !== 'Enter' && e.key !== ' ') return
            e.preventDefault()
            setRun((r) => r + 1)
            onPress()
          },
        })}
      >
        {!cur && <span className="kj-stroke-fallback dim">{char}</span>}
        {cur && !cur.d && <span className="kj-stroke-fallback">{char}</span>}
        {cur?.d && (
          <svg key={run} viewBox="0 0 109 109" width={size} height={size} aria-label={`Thứ tự nét chữ ${char}`}>
            <line x1="54.5" y1="0" x2="54.5" y2="109" className="kj-guide" />
            <line x1="0" y1="54.5" x2="109" y2="54.5" className="kj-guide" />
            {cur.d.paths.map((d, i) => (
              <path key={`b${i}`} d={d} className="kj-ghost" />
            ))}
            {cur.d.paths.map((d, i) => (
              <path
                key={i}
                d={d}
                pathLength={1}
                className="kj-ink"
                style={{ animationDelay: `${0.2 + i * STROKE_SEC}s`, animationDuration: `${STROKE_SEC * 0.9}s` }}
              />
            ))}
            {showNums &&
              cur.d.nums.map((t) => (
                <text key={t.n} x={t.x} y={t.y} className="kj-num">
                  {t.n}
                </text>
              ))}
          </svg>
        )}
      </div>
      {cur?.d && (
        <div className="kj-stroke-actions">
          <button className="icon-btn sm" onClick={() => setRun((r) => r + 1)} title="Viết lại">
            <RotateCcw size={16} />
          </button>
          <button
            className={`icon-btn sm ${showNums ? 'on' : ''}`}
            onClick={() => setShowNums((s) => !s)}
            title="Hiện số thứ tự nét"
          >
            <Hash size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
