import React, { useEffect, useRef, useState } from 'react'
import { Mascot, type MascotMood } from '@/components/mascot/Mascot'
import { TamaWalk } from '@/components/mascot/TamaWalk'

/* ==================================================================
 * Chuyển động trang Giới thiệu: Tama kéo thả được, Tama chạy theo
 * thanh cuộn, hoa anh đào rơi, số đếm chạy.
 * ================================================================== */

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* ------------------------------------------------------------------ */
/* Tama đầu trang: rơi xuống, nghiêng 3D theo chuột, bấm để vuốt ve,   */
/* kéo đi rồi thả thì bật về như lò xo, quăng mạnh thì chóng mặt       */
/* ------------------------------------------------------------------ */

const HELLO_LINES = [
  'こんにちは! Mình là Tama 🐾',
  'Mỗi ngày 10 phút thôi nhé!',
  '一緒に頑張ろう! Cùng cố lên!',
  'Thử kéo mình đi xem 👆',
  'Hoặc bấm vào mình nè!',
]
const PET_LINES = ['にゃ〜! Thích quá!', 'Hihi, nhột quá đi!', 'ありがとう! 💕', 'Học Bài 1 với mình nha!', 'Thêm cái nữa! 😺']
const DRAG_LINE = 'Ối ối! Thả mình xuống!'
const FLING_LINES = ['Whee~! Lần nữa đi!', 'Bay cao quá! 🚀', 'Hehe, vui ghê!']
const DIZZY_LINE = 'Chóng mặt quá… @_@'

interface Heart {
  id: number
  x: number
  r: number
  d: number
}

export const HeroTama: React.FC = () => {
  const [line, setLine] = useState(0)
  const [say, setSay] = useState<string | null>(null)
  const [mood, setMood] = useState<MascotMood>('hello')
  const [dizzy, setDizzy] = useState(false)
  const [hearts, setHearts] = useState<Heart[]>([])
  const dragEl = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const count = useRef({ pet: 0, fling: 0 })
  /** Trạng thái kéo / lò xo (không cần vẽ lại React mỗi khung hình) */
  const s = useRef({ x: 0, y: 0, vx: 0, vy: 0, ox: 0, oy: 0, lx: 0, ly: 0, lt: 0, down: false, moved: false, raf: 0 })

  // Câu chào luân phiên khi không có gì xảy ra
  useEffect(() => {
    if (say) return
    const t = window.setInterval(() => setLine((l) => (l + 1) % HELLO_LINES.length), 3200)
    return () => window.clearInterval(t)
  }, [say])
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      cancelAnimationFrame(s.current.raf)
    },
    [],
  )

  /** Một lúc sau thì Tama về trạng thái chào */
  const settle = (ms: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setSay(null)
      setMood('hello')
      setDizzy(false)
      setHearts([])
    }, ms)
  }

  const place = () => {
    const { x, y, vx } = s.current
    const rot = Math.max(-28, Math.min(28, vx * 1.6))
    if (dragEl.current) dragEl.current.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg)`
  }

  const pet = () => {
    const n = count.current.pet++
    setMood('happy')
    setDizzy(false)
    setSay(PET_LINES[n % PET_LINES.length])
    const now = Date.now()
    setHearts((h) => [
      ...h.slice(-18),
      ...Array.from({ length: 7 }, (_, i) => ({
        id: now + i,
        x: (Math.random() - 0.5) * 240,
        r: (Math.random() - 0.5) * 60,
        d: Math.random() * 0.25,
      })),
    ])
    settle(1900)
  }

  /** Thả ra: lò xo kéo Tama về chỗ cũ, lắc lư theo đà */
  const spring = () => {
    const st = s.current
    const step = () => {
      st.vx = (st.vx - st.x * 0.09) * 0.84
      st.vy = (st.vy - st.y * 0.09) * 0.84
      st.x += st.vx
      st.y += st.vy
      place()
      if (Math.abs(st.x) + Math.abs(st.y) + Math.abs(st.vx) + Math.abs(st.vy) > 0.4) st.raf = requestAnimationFrame(step)
      else {
        st.x = st.y = st.vx = st.vy = 0
        place()
      }
    }
    cancelAnimationFrame(st.raf)
    st.raf = requestAnimationFrame(step)
  }

  const onPointerDown = (e: React.PointerEvent) => {
    // Điện thoại: chạm để vuốt ve, không kéo (để vuốt trên Tama vẫn cuộn được trang)
    if (e.pointerType === 'touch' || e.button !== 0) return
    const st = s.current
    cancelAnimationFrame(st.raf)
    e.currentTarget.setPointerCapture(e.pointerId)
    Object.assign(st, { down: true, moved: false, ox: e.clientX - st.x, oy: e.clientY - st.y, lx: e.clientX, ly: e.clientY, lt: performance.now() })
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const st = s.current
    if (!st.down) return
    let nx = e.clientX - st.ox
    let ny = e.clientY - st.oy
    // Kéo xa thì nặng tay dần (dây chun)
    const d = Math.hypot(nx, ny)
    if (d > 160) {
      const k = (160 + (d - 160) * 0.35) / d
      nx *= k
      ny *= k
    }
    const now = performance.now()
    const dt = Math.max(1, now - st.lt)
    // Vận tốc (px mỗi khung 16ms), làm mượt
    st.vx = st.vx * 0.5 + (((e.clientX - st.lx) / dt) * 16) * 0.5
    st.vy = st.vy * 0.5 + (((e.clientY - st.ly) / dt) * 16) * 0.5
    Object.assign(st, { lx: e.clientX, ly: e.clientY, lt: now, x: nx, y: ny })
    if (!st.moved && d > 6) {
      st.moved = true
      window.clearTimeout(timer.current)
      setMood('oops')
      setDizzy(false)
      setSay(DRAG_LINE)
    }
    if (st.moved) place()
  }

  const onPointerUp = () => {
    const st = s.current
    if (!st.down) return
    st.down = false
    if (!st.moved) return pet()
    const speed = Math.hypot(st.vx, st.vy)
    if (speed > 34) {
      setMood('oops')
      setDizzy(true)
      setSay(DIZZY_LINE)
      settle(2400)
    } else {
      setMood('happy')
      setSay(FLING_LINES[count.current.fling++ % FLING_LINES.length])
      settle(1800)
    }
    spring()
  }

  const text = say ?? HELLO_LINES[line]
  return (
    <button
      type="button"
      className={`landing-pet ${mood === 'happy' ? 'petted' : ''} ${mood === 'oops' ? 'grabbed' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      // Bàn phím (Enter / Space): vuốt ve; bấm chuột đã xử lý ở onPointerUp
      onClick={(e) => e.detail === 0 && pet()}
      aria-label="Vuốt ve Tama"
    >
      <div className="landing-drag" ref={dragEl}>
        <span key={text} className="landing-say" aria-live="polite">
          {text}
        </span>
        <div className="landing-tilt">
          <Mascot mood={mood} size={340} lookAt className="landing-hero-tama" />
        </div>
        {dizzy && (
          <span className="landing-dizzy" aria-hidden="true">
            <span>★</span>
            <span>✦</span>
            <span>★</span>
          </span>
        )}
      </div>
      {hearts.map((h) => (
        <span
          key={h.id}
          className="landing-heart"
          aria-hidden="true"
          style={{ '--hx': `${h.x}px`, '--hr': `${h.r}deg`, animationDelay: `${h.d}s` } as React.CSSProperties}
        >
          ♥
        </span>
      ))}
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Hoa anh đào rơi ở đầu trang                                          */
/* ------------------------------------------------------------------ */

const PETALS = Array.from({ length: 14 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  size: 10 + ((i * 7) % 9),
  dur: 9 + ((i * 5) % 7),
  delay: -((i * 13) % 15),
  sway: 30 + ((i * 11) % 50),
}))

export const Petals: React.FC = () => (
  <div className="landing-petals" aria-hidden="true">
    {PETALS.map((p, i) => (
      <span
        key={i}
        style={
          {
            left: `${p.left}%`,
            '--ps': `${p.size}px`,
            '--sway': `${p.sway}px`,
            animationDuration: `${p.dur}s`,
            animationDelay: `${p.delay}s`,
          } as React.CSSProperties
        }
      />
    ))}
  </div>
)

/* ------------------------------------------------------------------ */
/* Số đếm chạy từ 0 khi cuộn tới                                        */
/* ------------------------------------------------------------------ */

export const CountUp: React.FC<{ value: number | null; ms?: number }> = ({ value, ms = 1400 }) => {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState<number | null>(null)
  useEffect(() => {
    const el = ref.current
    if (value === null || !el) return
    if (reduced() || !('IntersectionObserver' in window)) {
      setShown(value)
      return
    }
    let raf = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / ms)
        setShown(Math.round(value * (1 - Math.pow(1 - k, 3))))
        if (k < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [value, ms])
  return <b ref={ref}>{shown === null ? (value === null ? '…' : '0') : shown.toLocaleString('vi-VN')}</b>
}

/* ------------------------------------------------------------------ */
/* Tama đồng hành: chạy dọc thanh tiến độ ở đáy màn hình khi cuộn,      */
/* tới mục nào nói về mục đó (các mục có data-buddy="lời Tama nói")     */
/* ------------------------------------------------------------------ */

export const ScrollBuddy: React.FC<{ root: React.RefObject<HTMLElement | null> }> = ({ root }) => {
  const ref = useRef<HTMLDivElement>(null)
  const [running, setRunning] = useState(false)
  const [back, setBack] = useState(false)
  const [show, setShow] = useState(false)
  const [text, setText] = useState<string | null>(null)

  // Vị trí, tiến độ cuộn, hướng chạy
  useEffect(() => {
    const el = ref.current
    const host = root.current
    if (!el || !host) return
    let raf = 0
    /** Vị trí đang vẽ (0..1), trôi dần về vị trí cuộn thật cho mượt */
    let cur = -1
    let target = 0
    let walking = false
    let facingBack = false
    let stopAt = 0
    const layout = () => {
      const b = host.getBoundingClientRect()
      const nav = document.querySelector<HTMLElement>('.bottom-nav')
      const navH = nav && getComputedStyle(nav).display !== 'none' ? nav.offsetHeight : 0
      el.style.setProperty('--bl', `${b.left}px`)
      el.style.setProperty('--bw', `${b.width}px`)
      el.style.setProperty('--bb', `${navH}px`)
    }
    const readTarget = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      target = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      setShow(window.scrollY > window.innerHeight * 0.35)
    }
    const tick = (t: number) => {
      if (cur < 0) cur = target
      const d = target - cur
      // Lò xo mềm: đi nhanh khi còn xa, chậm dần khi gần tới (không khựng)
      cur += d * 0.085
      el.style.setProperty('--p', cur.toFixed(5))
      const moving = Math.abs(d) > 0.0008
      if (moving) {
        stopAt = t
        if (d < 0 !== facingBack) setBack((facingBack = d < 0))
        if (!walking) setRunning((walking = true))
      } else if (walking && t - stopAt > 120) setRunning((walking = false))
      if (moving || walking) raf = requestAnimationFrame(tick)
      else raf = 0
    }
    const kick = () => {
      readTarget()
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const onResize = () => {
      layout()
      kick()
    }
    layout()
    kick()
    window.addEventListener('scroll', kick, { passive: true })
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('scroll', kick)
      window.removeEventListener('resize', onResize)
      cancelAnimationFrame(raf)
    }
  }, [root])

  // Lời Tama theo mục đang xem
  useEffect(() => {
    const host = root.current
    if (!host || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (hit) setText((hit.target as HTMLElement).dataset.buddy ?? null)
      },
      { rootMargin: '-35% 0px -35% 0px' },
    )
    host.querySelectorAll('[data-buddy]').forEach((s) => io.observe(s))
    return () => io.disconnect()
  }, [root])

  return (
    <div ref={ref} className={`landing-buddy ${show ? 'show' : ''} ${running ? 'run' : ''} ${back ? 'back' : ''}`} aria-hidden="true">
      <div className="landing-buddy-track">
        <div className="landing-buddy-fill" />
      </div>
      <div className="landing-buddy-cat">
        {text && !running && (
          <span key={text} className="landing-buddy-say">
            {text}
          </span>
        )}
        <div className="landing-buddy-flip">
          <TamaWalk walking={running} size={104} />
        </div>
      </div>
    </div>
  )
}
