import React, { useEffect, useId, useRef } from 'react'
import './Mascot.css'
import { GlossEye, JP_FONT, V, VinylDefs, vinylIds } from './vinyl'

/**
 * Tama (たま) — linh vật của NihonGo: mèo Maneki trắng đốm đỏ, vòng cổ chuông vàng,
 * một chân vẫy chào, chân kia ôm đồng koban chữ 学 (học).
 * Vẽ bằng SVG để nhân vật luôn giống nhau ở mọi biểu cảm và mọi cỡ.
 * Phong cách "vinyl 3D bóng mịn" (xem ./vinyl): không viền, khối tròn, mắt long lanh.
 *
 *   hello  chào (mắt tròn, vẫy tay)        happy  vui (mắt cười, nhún nhảy, lấp lánh)
 *   oops   sai rồi, động viên (lo lắng)    sleep  ngủ (chưa có gì để làm)
 *   think  đang nghĩ / nhắc nhở
 */
export type MascotMood = 'hello' | 'happy' | 'oops' | 'sleep' | 'think'

export const MASCOT_NAME = 'Tama'

const INK = V.ink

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

function Eyes({ mood, eye }: { mood: MascotMood; eye: string }) {
  const common = { stroke: INK, strokeWidth: 4, strokeLinecap: 'round' as const, fill: 'none' }
  switch (mood) {
    case 'happy':
      // ^ ^
      return (
        <g {...common}>
          <path d="M66 85 q10 -12 20 0" />
          <path d="M114 85 q10 -12 20 0" />
        </g>
      )
    case 'sleep':
      // ‿ ‿
      return (
        <g {...common}>
          <path d="M66 83 q10 9 20 0" />
          <path d="M114 83 q10 9 20 0" />
        </g>
      )
    case 'oops':
      return (
        <g>
          {/* lông mày chau */}
          <g {...common} strokeWidth={3} stroke={V.mouth}>
            <path d="M64 71 l18 -6" />
            <path d="M136 71 l-18 -6" />
          </g>
          <GlossEye cx={76} cy={85} rx={7} ry={8.5} fill={eye} />
          <GlossEye cx={124} cy={85} rx={7} ry={8.5} fill={eye} />
        </g>
      )
    case 'think':
      // nhìn lên trên, sang phải
      return (
        <g>
          <GlossEye cx={77} cy={82} rx={8.5} ry={10.5} fill={eye} />
          <GlossEye cx={125} cy={82} rx={8.5} ry={10.5} fill={eye} />
        </g>
      )
    default:
      return (
        <g>
          <GlossEye cx={76} cy={85} rx={9} ry={11} fill={eye} />
          <GlossEye cx={124} cy={85} rx={9} ry={11} fill={eye} />
        </g>
      )
  }
}

function Mouth({ mood }: { mood: MascotMood }) {
  const line = { stroke: V.mouth, strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' }
  if (mood === 'happy')
    return (
      <g>
        <path d="M91 100 q9 14 18 0 z" fill="#b81f2d" />
        <path d="M95 106 q5 4 10 0" fill={V.pink} />
      </g>
    )
  if (mood === 'oops') return <path d="M93 105 q7 -5 14 0" {...line} />
  if (mood === 'sleep') return <path d="M96 102 q4 3 8 0" {...line} />
  // ω
  return <path d="M89 100.5 q5.5 6 11 0 q5.5 6 11 0" {...line} />
}

const BODY = 'M60 126 C46 150 50 182 70 184 L130 184 C150 182 154 150 140 126 Z'
const EAR_L = 'M50 72 C48 54 49 38 53 28 C54 25 57 24 60 26 C70 32 80 39 88 46 Z'
const EAR_R = 'M150 72 C152 54 151 38 147 28 C146 25 143 24 140 26 C130 32 120 39 112 46 Z'

/** Khối trắng: màu nền + lớp khối (sáng trên-trái, tối ra mép) */
const Fur: React.FC<React.SVGProps<SVGEllipseElement> & { vol: string }> = ({ vol, ...p }) => (
  <>
    <ellipse {...p} fill={V.fur} />
    <ellipse {...p} fill={vol} />
  </>
)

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
  const u = vinylIds(id)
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
        <VinylDefs id={id} />
        <clipPath id={`${id}-head`}>
          <ellipse cx="100" cy="86" rx="62" ry="50" />
        </clipPath>
        <clipPath id={`${id}-body`}>
          <path d={BODY} />
        </clipPath>
      </defs>

      {/* bóng mềm dưới chân */}
      <ellipse className="mascot-shadow" cx="100" cy="187" rx="58" ry="8" fill={V.shadow} opacity="0.22" filter={u.soft} />

      <g className="mascot-figure">
        {/* đuôi (ve vẩy quanh gốc đuôi) */}
        <g className="mascot-tail">
          <path d="M146 168 q32 -4 28 -36 q-2 -10 -10 -8" fill="none" stroke={V.furShade} strokeWidth="13" strokeLinecap="round" />
          <path d="M144.5 166.5 q32 -4 28 -36 q-2 -10 -10 -8" fill="none" stroke={V.fur} strokeWidth="8" strokeLinecap="round" />
          <path d="M171 133 q-1 -7 -7 -9" fill="none" stroke="#c42a38" strokeWidth="13" strokeLinecap="round" />
          <path d="M170 132 q-1 -6 -6 -8" fill="none" stroke="#f05a63" strokeWidth="7" strokeLinecap="round" />
        </g>

        {/* thân + đốm đỏ trên lưng + bóng đổ dưới cằm */}
        <path d={BODY} fill={V.fur} />
        <g clipPath={`url(#${id}-body)`}>
          <path d="M141 138 q11 15 6 36 q-13 -4 -15 -21 q2 -10 9 -15 z" fill={u.red} />
          <ellipse cx="100" cy="127" rx="52" ry="13" fill="#4a3a5e" opacity="0.3" filter={u.soft} />
        </g>
        <path d={BODY} fill={u.vol} />
        <path d={BODY} fill={u.bounce} />

        {/* chân trước */}
        <Fur vol={u.vol} cx="80" cy="181" rx="14.5" ry="8" />
        <Fur vol={u.vol} cx="120" cy="181" rx="14.5" ry="8" />

        {/* đồng koban chữ 学 ôm trước bụng: dày, có cạnh, chữ nổi */}
        <g className="mascot-koban">
          <ellipse cx="102" cy="165" rx="16" ry="18" fill={V.coinEdge} />
          <ellipse cx="100" cy="163" rx="16" ry="18" fill={u.gold} />
          <ellipse cx="100" cy="163" rx="11" ry="13" fill="none" stroke={V.coinRing} strokeWidth="1.6" opacity="0.7" />
          <text x="100.7" y="169.7" textAnchor="middle" fontSize="15" fontWeight="800" fill={V.coinTextHi} fontFamily={JP_FONT}>
            学
          </text>
          <text x="100" y="169" textAnchor="middle" fontSize="15" fontWeight="800" fill={V.coinText} fontFamily={JP_FONT}>
            学
          </text>
          <ellipse cx="93" cy="153" rx="4.5" ry="2.2" fill="#fff" opacity="0.8" transform="rotate(-35 93 153)" />
        </g>
        {/* chân trái ôm đồng xu */}
        <Fur vol={u.vol} cx="83" cy="165" rx="10.5" ry="12" />

        {/* chân phải đặt xuống (khi không vẫy) */}
        {!raised && <Fur vol={u.vol} cx="117" cy="165" rx="10.5" ry="12" />}

        {/* vòng cổ + chuông */}
        <path d="M60 127 q40 18 80 0" fill="none" stroke="#a81d2b" strokeWidth="10" strokeLinecap="round" />
        <path d="M60 126 q40 18 80 0" fill="none" stroke="#e63946" strokeWidth="7" strokeLinecap="round" />
        <path d="M64 125 q36 15 72 0" fill="none" stroke="#ff8f94" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
        <g className="mascot-bell">
          <circle cx="100" cy="139" r="8.5" fill={u.gold} />
          <path d="M93.8 138.5 h12.4" stroke={V.bellSlit} strokeWidth="1.6" />
          <circle cx="100" cy="142.6" r="1.7" fill={V.coinText} />
          <ellipse cx="97" cy="135.4" rx="2.8" ry="1.7" fill="#fff" opacity="0.9" />
        </g>

        {/* đầu */}
        <g className="mascot-head">
          {/* tai */}
          <g className="mascot-ear-l">
            <path d={EAR_L} fill={V.fur} />
            <path d={EAR_L} fill={u.vol} />
            <path d="M58 58 C57 50 58 42 61 37 C67 40 73 44 78 48 Z" fill={u.ear} />
          </g>
          <g className="mascot-ear-r">
            <path d={EAR_R} fill={V.fur} />
            <path d={EAR_R} fill={u.vol} />
            <path d="M142 58 C143 50 142 42 139 37 C133 40 127 44 122 48 Z" fill={u.red} />
          </g>

          <ellipse cx="100" cy="86" rx="62" ry="50" fill={V.fur} />
          {/* đốm đỏ trên đầu (cắt theo khuôn mặt) */}
          <g clipPath={`url(#${id}-head)`}>
            <path d="M118 30 q34 2 46 40 q-20 8 -36 -6 q-14 -12 -10 -34 z" fill={u.red} />
            <path d="M58 46 q12 -8 22 2 q-4 12 -18 12 q-8 -4 -4 -14 z" fill={u.red} />
          </g>
          <ellipse cx="100" cy="86" rx="62" ry="50" fill={u.vol} />
          {/* ánh bóng trên trán */}
          <ellipse cx="80" cy="55" rx="20" ry="9" fill="#fff" opacity="0.7" filter={u.soft2} transform="rotate(-18 80 55)" />

          {/* má hồng */}
          <ellipse cx="63" cy="101" rx="11" ry="6.5" fill={V.blush} opacity="0.55" filter={u.soft2} />
          <ellipse cx="137" cy="101" rx="11" ry="6.5" fill={V.blush} opacity="0.55" filter={u.soft2} />

          {/* ria */}
          <g className="mascot-whiskers" stroke={V.whisker} strokeWidth="1.8" strokeLinecap="round">
            <path d="M42 90 l-15 -3" />
            <path d="M42 97 l-16 2" />
            <path d="M158 90 l15 -3" />
            <path d="M158 97 l16 2" />
          </g>

          <g className={blinks ? 'mascot-blink' : undefined}>
            <g className="mascot-eyes">
              <Eyes mood={mood} eye={u.eye} />
            </g>
          </g>
          {/* mũi */}
          <path d="M95.5 93 h9 q-1 4 -4.5 5 q-3.5 -1 -4.5 -5 z" fill={V.pink} />
          <ellipse cx="98.4" cy="94.2" rx="1.6" ry="0.9" fill="#fff" opacity="0.8" />
          <Mouth mood={mood} />
        </g>
        {/* chân phải giơ lên vẫy (hello, happy): vẽ sau đầu để nằm phía trước */}
        {raised && (
          <g className="mascot-paw">
            <path d="M138 140 C156 128 168 108 171 88" fill="none" stroke={V.furShade} strokeWidth="21" strokeLinecap="round" />
            <path d="M136.5 138.5 C154.5 126.5 166.5 106.5 169.5 86.5" fill="none" stroke={V.fur} strokeWidth="15" strokeLinecap="round" />
            <Fur vol={u.vol} cx="172" cy="78" rx="15" ry="15" />
            <circle cx="172" cy="82" r="5" fill={V.pink} />
            <circle cx="165.4" cy="73.4" r="2.8" fill={V.pink} />
            <circle cx="172" cy="70.6" r="2.8" fill={V.pink} />
            <circle cx="178.6" cy="73.4" r="2.8" fill={V.pink} />
          </g>
        )}
      </g>

      {/* hiệu ứng theo biểu cảm */}
      {mood === 'happy' && (
        <g className="mascot-sparkles" fill={u.gold}>
          <path d="M28 52 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" />
          <path d="M176 30 l2.2 6 6 2.2 -6 2.2 -2.2 6 -2.2 -6 -6 -2.2 6 -2.2z" />
          <path d="M184 112 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
        </g>
      )}
      {mood === 'oops' && <path className="mascot-drop" d="M152 56 q8 11 0 16.5 q-8 -5.5 0 -16.5 z" fill="#7cc6fe" />}
      {mood === 'sleep' && (
        <g className="mascot-zzz" fill={INK} fontWeight="800" fontFamily="system-ui, sans-serif">
          <text x="150" y="44" fontSize="20">z</text>
          <text x="166" y="28" fontSize="15">z</text>
          <text x="178" y="15" fontSize="11">z</text>
        </g>
      )}
      {mood === 'think' && (
        <text className="mascot-q" x="160" y="48" fontSize="30" fontWeight="800" fill={u.red} fontFamily="system-ui, sans-serif">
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
