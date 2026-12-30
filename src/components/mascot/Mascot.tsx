import React, { useEffect, useId, useRef } from 'react'
import './Mascot.css'

/**
 * Tama (たま) — linh vật của NihonGo: mèo Maneki trắng đốm đỏ, vòng cổ chuông vàng,
 * một chân vẫy chào, chân kia ôm đồng koban chữ 学 (học).
 * Vẽ bằng SVG để nhân vật luôn giống nhau ở mọi biểu cảm và mọi cỡ.
 *
 *   hello  chào (mắt tròn, vẫy tay)        happy  vui (mắt cười, nhún nhảy, lấp lánh)
 *   oops   sai rồi, động viên (lo lắng)    sleep  ngủ (chưa có gì để làm)
 *   think  đang nghĩ / nhắc nhở
 */
export type MascotMood = 'hello' | 'happy' | 'oops' | 'sleep' | 'think'

export const MASCOT_NAME = 'Tama'

const INK = '#2b2d42'
const RED = '#e63946'
const PINK = '#ff9eaa'
const GOLD = '#f5b700'

interface MascotProps {
  mood?: MascotMood
  /** Chiều rộng (px); cao = rộng */
  size?: number
  /** Tắt chuyển động (vẫy tay, nhún, thở) */
  still?: boolean
  className?: string
  /** Mô tả cho trình đọc màn hình; bỏ trống = ảnh trang trí */
  label?: string
  /** Mắt nhìn theo con trỏ chuột / ngón tay */
  lookAt?: boolean
  /** Chỉ vẽ phần mặt (logo): khung cắt quanh đầu, không giơ tay */
  crop?: 'face'
}

/** Mắt nhìn theo con trỏ: đặt --mx / --my (px trong khung 200×200) trên thẻ svg */
function useLookAt(ref: React.RefObject<SVGSVGElement | null>, on: boolean) {
  useEffect(() => {
    const el = ref.current
    if (!on || !el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    let idle = 0
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const b = el.getBoundingClientRect()
        const dx = e.clientX - (b.left + b.width / 2)
        const dy = e.clientY - (b.top + b.height * 0.42)
        const d = Math.hypot(dx, dy) || 1
        const k = Math.min(1, d / 260)
        el.style.setProperty('--mx', `${((dx / d) * 5 * k).toFixed(2)}px`)
        el.style.setProperty('--my', `${((dy / d) * 4 * k).toFixed(2)}px`)
        el.classList.add('looking')
      })
      // Đứng yên một lúc thì Tama thôi nhìn, quay về nhìn thẳng
      window.clearTimeout(idle)
      idle = window.setTimeout(() => el.classList.remove('looking'), 2500)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      window.removeEventListener('pointermove', move)
      cancelAnimationFrame(raf)
      window.clearTimeout(idle)
    }
  }, [ref, on])
}

function Eyes({ mood }: { mood: MascotMood }) {
  const common = { stroke: INK, strokeWidth: 4, strokeLinecap: 'round' as const, fill: 'none' }
  switch (mood) {
    case 'happy':
      // ^ ^
      return (
        <g {...common}>
          <path d="M66 84 q10 -12 20 0" />
          <path d="M114 84 q10 -12 20 0" />
        </g>
      )
    case 'sleep':
      // ‿ ‿
      return (
        <g {...common}>
          <path d="M66 82 q10 9 20 0" />
          <path d="M114 82 q10 9 20 0" />
        </g>
      )
    case 'oops':
      return (
        <g>
          {/* lông mày chau */}
          <g {...common} strokeWidth={3}>
            <path d="M64 72 l18 -6" />
            <path d="M136 72 l-18 -6" />
          </g>
          <ellipse cx="76" cy="84" rx="6" ry="7.5" fill={INK} />
          <ellipse cx="124" cy="84" rx="6" ry="7.5" fill={INK} />
          <circle cx="78" cy="81" r="2.2" fill="#fff" />
          <circle cx="126" cy="81" r="2.2" fill="#fff" />
        </g>
      )
    case 'think':
      // nhìn lên trên, sang phải
      return (
        <g>
          <ellipse cx="76" cy="82" rx="7" ry="8.5" fill={INK} />
          <ellipse cx="124" cy="82" rx="7" ry="8.5" fill={INK} />
          <circle cx="79" cy="78" r="2.6" fill="#fff" />
          <circle cx="127" cy="78" r="2.6" fill="#fff" />
        </g>
      )
    default:
      return (
        <g>
          <ellipse cx="76" cy="84" rx="7.5" ry="9" fill={INK} />
          <ellipse cx="124" cy="84" rx="7.5" ry="9" fill={INK} />
          <circle cx="78.5" cy="80.5" r="2.8" fill="#fff" />
          <circle cx="126.5" cy="80.5" r="2.8" fill="#fff" />
        </g>
      )
  }
}

function Mouth({ mood }: { mood: MascotMood }) {
  const line = { stroke: INK, strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' }
  if (mood === 'happy')
    return (
      <g>
        <path d="M91 99 q9 14 18 0 z" fill="#c1121f" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        <path d="M95 105 q5 4 10 0" fill={PINK} />
      </g>
    )
  if (mood === 'oops') return <path d="M93 104 q7 -5 14 0" {...line} />
  if (mood === 'sleep') return <path d="M96 101 q4 3 8 0" {...line} />
  // ω
  return <path d="M89 99 q5.5 6 11 0 q5.5 6 11 0" {...line} />
}

export const Mascot: React.FC<MascotProps> = ({
  mood = 'hello',
  size = 120,
  still = false,
  className = '',
  label,
  lookAt = false,
  crop,
}) => {
  const id = useId().replace(/:/g, '')
  const ref = useRef<SVGSVGElement>(null)
  useLookAt(ref, lookAt && !still)
  const face = crop === 'face'
  const raised = !face && (mood === 'hello' || mood === 'happy')
  /** Mắt tròn thì chớp được (mắt cười / mắt ngủ là nét cong) */
  const blinks = mood !== 'happy' && mood !== 'sleep'
  return (
    <svg
      ref={ref}
      className={`mascot mascot-${mood} ${still ? 'still' : ''} ${face ? 'mascot-face' : ''} ${className}`}
      width={size}
      height={face ? Math.round((size * 128) / 156) : size}
      viewBox={face ? '22 16 156 128' : '0 0 200 200'}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <clipPath id={`${id}-head`}>
          <ellipse cx="100" cy="86" rx="60" ry="50" />
        </clipPath>
      </defs>

      {/* bóng dưới chân */}
      <ellipse className="mascot-shadow" cx="100" cy="188" rx="52" ry="7" fill={INK} opacity="0.12" />

      <g className="mascot-figure">
        {/* đuôi (ve vẩy quanh gốc đuôi) */}
        <g className="mascot-tail">
          <path d="M146 166 q30 -4 26 -34 q-2 -10 -10 -8" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
          <path d="M146 166 q30 -4 26 -34 q-2 -10 -10 -8" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
          <path d="M168 134 q-1 -7 -6 -9" fill="none" stroke={RED} strokeWidth="7" strokeLinecap="round" />
        </g>

        {/* thân */}
        <path
          d="M58 128 C50 150 52 176 64 182 L136 182 C148 176 150 150 142 128 Z"
          fill="#fff"
          stroke={INK}
          strokeWidth="4"
          strokeLinejoin="round"
        />
        {/* đốm đỏ trên lưng */}
        <path d="M138 140 q8 14 4 30 q-10 -4 -12 -18 q2 -9 8 -12 z" fill={RED} />
        {/* chân trước */}
        <ellipse cx="80" cy="180" rx="13" ry="7" fill="#fff" stroke={INK} strokeWidth="3.5" />
        <ellipse cx="120" cy="180" rx="13" ry="7" fill="#fff" stroke={INK} strokeWidth="3.5" />

        {/* đồng koban chữ 学 ôm trước bụng */}
        <g className="mascot-koban">
          <ellipse cx="100" cy="164" rx="15" ry="17" fill={GOLD} stroke={INK} strokeWidth="3.5" />
          <ellipse cx="100" cy="164" rx="10" ry="12" fill="none" stroke="#c98f00" strokeWidth="2" />
          <text x="100" y="170" textAnchor="middle" fontSize="15" fontWeight="700" fill={INK} fontFamily="'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', sans-serif">
            学
          </text>
        </g>
        {/* chân trái ôm đồng xu */}
        <ellipse cx="83" cy="165" rx="9.5" ry="11" fill="#fff" stroke={INK} strokeWidth="3.5" />

        {/* chân phải đặt xuống (khi không vẫy) */}
        {!raised && <ellipse cx="117" cy="165" rx="9.5" ry="11" fill="#fff" stroke={INK} strokeWidth="3.5" />}

        {/* vòng cổ + chuông */}
        <path d="M60 128 q40 18 80 0" fill="none" stroke={RED} strokeWidth="9" strokeLinecap="round" />
        <path d="M60 128 q40 18 80 0" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" opacity="0.25" />
        <g className="mascot-bell">
          <circle cx="100" cy="139" r="7.5" fill={GOLD} stroke={INK} strokeWidth="3" />
          <path d="M94.5 138 h11" stroke={INK} strokeWidth="2" />
          <circle cx="100" cy="142" r="1.5" fill={INK} />
        </g>

        {/* đầu */}
        <g className="mascot-head">
          {/* tai */}
          <g className="mascot-ear-l">
            <path d="M50 70 L54 26 L88 46 Z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <path d="M58 58 L60 36 L78 47 Z" fill={PINK} />
          </g>
          <g className="mascot-ear-r">
            <path d="M150 70 L146 26 L112 46 Z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <path d="M142 58 L140 36 L122 47 Z" fill={RED} />
          </g>

          <ellipse cx="100" cy="86" rx="60" ry="50" fill="#fff" />
          {/* đốm đỏ trên đầu (cắt theo khuôn mặt) */}
          <g clipPath={`url(#${id}-head)`}>
            <path d="M118 30 q34 2 46 40 q-20 8 -36 -6 q-14 -12 -10 -34 z" fill={RED} />
            <path d="M58 46 q12 -8 22 2 q-4 12 -18 12 q-8 -4 -4 -14 z" fill={RED} opacity="0.9" />
          </g>
          <ellipse cx="100" cy="86" rx="60" ry="50" fill="none" stroke={INK} strokeWidth="4" />

          {/* má hồng */}
          <ellipse cx="62" cy="99" rx="10" ry="6" fill={PINK} opacity="0.6" />
          <ellipse cx="138" cy="99" rx="10" ry="6" fill={PINK} opacity="0.6" />

          {/* ria */}
          <g className="mascot-whiskers" stroke={INK} strokeWidth="2.2" strokeLinecap="round" opacity="0.7">
            <path d="M44 90 l-16 -3" />
            <path d="M44 97 l-17 2" />
            <path d="M156 90 l16 -3" />
            <path d="M156 97 l17 2" />
          </g>

          <g className={blinks ? 'mascot-blink' : undefined}>
            <g className="mascot-eyes">
              <Eyes mood={mood} />
            </g>
          </g>
          {/* mũi */}
          <path d="M96 93 h8 l-4 4.5 z" fill={PINK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <Mouth mood={mood} />
        </g>
        {/* chân phải giơ lên vẫy (hello, happy): vẽ sau đầu để nằm phía trước */}
        {raised && (
          <g className="mascot-paw">
            <path d="M138 140 C156 128 168 108 171 86" fill="none" stroke={INK} strokeWidth="25" strokeLinecap="round" />
            <path d="M138 140 C156 128 168 108 171 86" fill="none" stroke="#fff" strokeWidth="18" strokeLinecap="round" />
            <circle cx="172" cy="78" r="14" fill="#fff" stroke={INK} strokeWidth="3.5" />
            <circle cx="172" cy="81" r="4.5" fill={PINK} />
            <circle cx="165.5" cy="73" r="2.6" fill={PINK} />
            <circle cx="172" cy="70.5" r="2.6" fill={PINK} />
            <circle cx="178.5" cy="73" r="2.6" fill={PINK} />
          </g>
        )}
      </g>

      {/* hiệu ứng theo biểu cảm */}
      {mood === 'happy' && (
        <g className="mascot-sparkles" fill={GOLD}>
          <path d="M28 52 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" />
          <path d="M176 30 l2.2 6 6 2.2 -6 2.2 -2.2 6 -2.2 -6 -6 -2.2 6 -2.2z" />
          <path d="M184 112 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
        </g>
      )}
      {mood === 'oops' && (
        <path className="mascot-drop" d="M150 58 q7 10 0 15 q-7 -5 0 -15 z" fill="#7cc6fe" stroke={INK} strokeWidth="2" />
      )}
      {mood === 'sleep' && (
        <g className="mascot-zzz" fill={INK} fontWeight="800" fontFamily="system-ui, sans-serif">
          <text x="150" y="44" fontSize="20">z</text>
          <text x="166" y="28" fontSize="15">z</text>
          <text x="178" y="15" fontSize="11">z</text>
        </g>
      )}
      {mood === 'think' && (
        <text className="mascot-q" x="160" y="48" fontSize="30" fontWeight="800" fill={RED} fontFamily="system-ui, sans-serif">
          ?
        </text>
      )}
    </svg>
  )
}

/** Tama + bong bóng lời nói */
export const MascotSays: React.FC<{
  mood?: MascotMood
  size?: number
  children: React.ReactNode
  className?: string
}> = ({ mood = 'hello', size = 76, children, className = '' }) => (
  <div className={`mascot-says ${className}`}>
    <Mascot mood={mood} size={size} />
    <div className="mascot-bubble" role="status">
      <span className="mascot-name">{MASCOT_NAME}</span>
      <div>{children}</div>
    </div>
  </div>
)
