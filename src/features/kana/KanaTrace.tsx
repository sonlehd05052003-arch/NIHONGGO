import React, { useEffect, useRef, useState } from 'react'
import { Eye, RotateCcw } from 'lucide-react'
import { loadStrokes } from '@/features/kanji/StrokeOrder'
import { sfx } from '@/services/sound'

type Pt = { x: number; y: number }
type Strokes = { paths: string[] } | null

/** Sai số cho phép (đơn vị khung 109×109 của KanjiVG) */
const TOL = 22
const MAX_TRIES = 3

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)
const polyLen = (pts: Pt[]) => pts.reduce((s, p, i) => (i ? s + dist(pts[i - 1], p) : 0), 0)

/**
 * Tập viết một chữ: tô lần lượt từng nét theo thứ tự (dữ liệu nét KanjiVG).
 * Mỗi nét được chấm theo điểm đầu, điểm cuối và độ dài; sai 3 lần thì vẽ giúp nét đó.
 * Không tải được dữ liệu nét thì cho viết tự do trên chữ mờ.
 */
export const KanaTrace: React.FC<{ char: string; onStatus: (done: boolean, msg: React.ReactNode, ok: boolean | null) => void }> = ({
  char,
  onStatus,
}) => {
  const [data, setData] = useState<{ c: string; d: Strokes } | null>(null)
  const [done, setDone] = useState(0)
  const [tries, setTries] = useState(0)
  const [cur, setCur] = useState<Pt[]>([])
  const [free, setFree] = useState<Pt[][]>([])
  const [demo, setDemo] = useState(0)
  const svgRef = useRef<SVGSVGElement>(null)
  const pathRefs = useRef<(SVGPathElement | null)[]>([])
  const drawing = useRef(false)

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

  const strokes = data?.c === char ? data.d : undefined
  const total = strokes?.paths.length ?? 0

  const reset = () => {
    setDone(0)
    setTries(0)
    setCur([])
    setFree([])
    onStatus(false, strokes ? <>Viết nét 1 / {total}: bắt đầu từ chấm đỏ.</> : 'Tô theo chữ mờ.', null)
  }

  useEffect(() => {
    if (strokes === undefined) return
    reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strokes])

  const toPt = (e: React.PointerEvent): Pt => {
    const r = svgRef.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * 109, y: ((e.clientY - r.top) / r.height) * 109 }
  }

  const finishStroke = (pts: Pt[]) => {
    if (strokes === null) {
      // Không có dữ liệu nét: viết tự do, có nét là xong
      const next = [...free, pts]
      setFree(next)
      onStatus(true, 'Viết xong thì bấm Tiếp, hoặc Viết lại để tập thêm.', true)
      return
    }
    const path = pathRefs.current[done]
    if (!path || pts.length < 2) return
    const L = path.getTotalLength()
    const s = path.getPointAtLength(0)
    const e = path.getPointAtLength(L)
    const ok =
      dist(pts[0], s) < TOL && dist(pts[pts.length - 1], e) < TOL && polyLen(pts) > Math.max(L * 0.4, 4)
    if (ok || tries + 1 >= MAX_TRIES) {
      const n = done + 1
      setDone(n)
      setTries(0)
      if (ok) sfx.correct(n)
      if (n >= total) {
        onStatus(true, ok ? <>Đẹp lắm! Viết xong chữ <span className="jp">{char}</span>.</> : 'Mình vẽ giúp nét cuối rồi. Bấm Viết lại để tập thêm nhé.', true)
      } else {
        onStatus(
          false,
          ok ? (
            <>
              <b>Nét {n} chuẩn!</b> Tiếp nét {n + 1} / {total}.
            </>
          ) : (
            <>Mình vẽ giúp nét {n} rồi. Tiếp nét {n + 1} / {total}.</>
          ),
          ok,
        )
      }
    } else {
      setTries(tries + 1)
      const reverse = dist(pts[0], e) < TOL && dist(pts[pts.length - 1], s) < TOL
      onStatus(
        false,
        reverse
          ? <>Ngược chiều rồi: nét {done + 1} đi từ chấm đỏ theo hướng mũi tên.</>
          : <>Chưa khớp nét {done + 1}. Bắt đầu từ chấm đỏ, đi theo nét gạch đỏ (còn {MAX_TRIES - tries - 1} lần).</>,
        false,
      )
    }
  }

  const onDown = (e: React.PointerEvent) => {
    if (strokes && done >= total) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = true
    setCur([toPt(e)])
  }
  const onMove = (e: React.PointerEvent) => {
    if (!drawing.current) return
    const p = toPt(e)
    setCur((c) => (c.length && dist(c[c.length - 1], p) < 0.8 ? c : [...c, p]))
  }
  const onUp = () => {
    if (!drawing.current) return
    drawing.current = false
    finishStroke(cur)
    setCur([])
  }

  // Điểm đầu + hướng của nét đang viết (để vẽ chấm đỏ và mũi tên)
  const [hint, setHint] = useState<{ s: Pt; a: Pt } | null>(null)
  useEffect(() => {
    const path = pathRefs.current[done]
    if (!strokes || !path || done >= total) return setHint(null)
    const L = path.getTotalLength()
    const s = path.getPointAtLength(0)
    const a = path.getPointAtLength(Math.min(L, 12))
    setHint({ s: { x: s.x, y: s.y }, a: { x: a.x, y: a.y } })
  }, [strokes, done, total])

  const line = (pts: Pt[]) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

  return (
    <div className="kn-trace">
      <svg
        ref={svgRef}
        viewBox="0 0 109 109"
        className="kn-trace-pad"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        aria-label={`Ô tập viết chữ ${char}`}
      >
        <line x1="54.5" y1="0" x2="54.5" y2="109" className="kn-guide" />
        <line x1="0" y1="54.5" x2="109" y2="54.5" className="kn-guide" />
        {strokes === null && (
          <text x="54.5" y="56" className="kn-ghost-char" textAnchor="middle" dominantBaseline="middle">
            {char}
          </text>
        )}
        {strokes?.paths.map((d, i) => (
          <path
            key={`${char}${i}`}
            ref={(el) => {
              pathRefs.current[i] = el
            }}
            d={d}
            className={i < done ? 'kn-s done' : i === done ? 'kn-s now' : 'kn-s'}
          />
        ))}
        {demo > 0 &&
          strokes?.paths.map((d, i) => (
            <path
              key={`demo${demo}-${i}`}
              d={d}
              pathLength={1}
              className="kn-demo"
              style={{ animationDelay: `${i * 0.6}s` }}
            />
          ))}
        {hint && (
          <g className="kn-hint">
            <circle cx={hint.s.x} cy={hint.s.y} r="4.2" />
            <line x1={hint.s.x} y1={hint.s.y} x2={hint.a.x} y2={hint.a.y} />
          </g>
        )}
        {free.map((pts, i) => (
          <polyline key={i} points={line(pts)} className="kn-ink" />
        ))}
        {cur.length > 1 && <polyline points={line(cur)} className="kn-ink live" />}
      </svg>
      <div className="kn-trace-tools">
        <button className="kn-chip" onClick={reset}>
          <RotateCcw size={15} /> Viết lại
        </button>
        {strokes && (
          <button className="kn-chip" onClick={() => setDemo((d) => d + 1)}>
            <Eye size={15} /> Xem mẫu
          </button>
        )}
        {strokes && (
          <span className="kn-trace-count">
            Nét {Math.min(done + 1, total)}/{total}
          </span>
        )}
      </div>
    </div>
  )
}
