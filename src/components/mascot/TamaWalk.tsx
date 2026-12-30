import React, { useId } from 'react'
import './TamaWalk.css'
import { GlossEye, V, VinylDefs, vinylIds } from './vinyl'

/**
 * Tama bò bốn chân, kiểu chibi: đầu to (đúng khuôn mặt Tama của Mascot), thân tròn như hạt đậu,
 * bốn chân mini có đệm thịt, đuôi cuộn. Quay về bên phải; lật bằng scaleX(-1) để bò sang trái.
 *
 * Phong cách "vinyl 3D bóng mịn" (xem ./vinyl): không viền. Chân và đuôi vẽ trước, thân phủ lên
 * đầu chân, đầu phủ lên thân, nên cử động thế nào chỗ nối cũng liền như một cơ thể.
 *
 *   walking  chân bước chéo, người nhún, mông ngúng nguẩy, đầu gật
 *   (không)  đứng yên: thở, chớp mắt, giật tai, đuôi vẫy
 */

const FAR = '#e6dfeb'
const TAIL = 'M56 116 C26 116 14 92 24 70 C30 58 44 60 44 72'
const BODY = 'M46 120 C44 96 70 86 110 86 C150 86 178 96 178 120 C178 142 160 150 130 150 L82 150 C58 150 47 140 46 120 Z'
const EAR_L = 'M50 72 C48 54 49 38 53 28 C54 25 57 24 60 26 C70 32 80 39 88 46 Z'
const EAR_R = 'M150 72 C152 54 151 38 147 28 C146 25 143 24 140 26 C130 32 120 39 112 46 Z'

type Ids = ReturnType<typeof vinylIds>

/** Chân mini: cẳng ngắn bắt đầu từ sâu trong thân (thân che đầu chân) + bàn chân tròn có đệm thịt */
const Leg: React.FC<{ x: number; cls: string; u: Ids; far?: boolean }> = ({ x, cls, u, far }) => (
  <g className={`tw-leg ${cls}`} style={{ transformOrigin: `${x}px 132px` }}>
    <g className="tw-lift">
      <path d={`M${x} 118 L${x} 150`} stroke={far ? '#cfc4d6' : V.furShade} strokeWidth="15" strokeLinecap="round" />
      <path d={`M${x - 1.5} 118 L${x - 1.5} 149`} stroke={far ? FAR : V.fur} strokeWidth="10" strokeLinecap="round" />
      <ellipse cx={x + 2} cy="155" rx="12" ry="7.5" fill={far ? FAR : V.fur} />
      <ellipse cx={x + 2} cy="155" rx="12" ry="7.5" fill={u.vol} />
      {!far && <ellipse cx={x + 4} cy="158" rx="4" ry="2.2" fill={V.pink} />}
    </g>
  </g>
)

const HEAD_SCALE = 0.86

export const TamaWalk: React.FC<{
  size?: number
  walking?: boolean
  className?: string
}> = ({ size = 120, walking = false, className = '' }) => {
  const id = useId().replace(/:/g, '')
  const u = vinylIds(id)
  return (
    <svg
      className={`tama-walk ${walking ? 'walking' : ''} ${className}`}
      width={size}
      height={Math.round((size * 176) / 240)}
      viewBox="0 0 240 176"
      aria-hidden="true"
    >
      <defs>
        <VinylDefs id={id} />
        <clipPath id={`${id}-face`}>
          <ellipse cx="100" cy="86" rx="60" ry="50" />
        </clipPath>
        <clipPath id={`${id}-body`}>
          <path d={BODY} />
        </clipPath>
      </defs>

      <ellipse className="tw-shadow" cx="118" cy="164" rx="80" ry="8" fill={V.shadow} opacity="0.2" filter={u.soft} />

      {/* chân phía xa: tối hơn, nằm sau cả khối */}
      <Leg x={66} cls="tw-b" u={u} far />
      <Leg x={146} cls="tw-a" u={u} far />

      <g className="tw-body-walk">
        <g className="tw-body">
          {/* đuôi cuộn, chóp đỏ */}
          <g className="tw-tail">
            <path d={TAIL} fill="none" stroke={V.furShade} strokeWidth="12" strokeLinecap="round" />
            <path d={TAIL} fill="none" stroke={V.fur} strokeWidth="7" strokeLinecap="round" transform="translate(-1 -1)" />
            <path d="M30 62 C36 58 44 62 44 72" fill="none" stroke="#c42a38" strokeWidth="12" strokeLinecap="round" />
            <path d="M31 62 C36 59 42 62 42.5 70" fill="none" stroke="#f05a63" strokeWidth="6" strokeLinecap="round" />
          </g>
        </g>
      </g>

      {/* chân phía gần: vẽ trước thân để thân che đầu chân */}
      <Leg x={80} cls="tw-a" u={u} />
      <Leg x={160} cls="tw-b" u={u} />

      <g className="tw-body-walk">
        <g className="tw-body">
          <path d={BODY} fill={V.fur} />
          <g clipPath={`url(#${id}-body)`}>
            <path d="M60 104 q10 -14 32 -14 q4 16 -12 24 q-14 4 -20 -10 z" fill={u.red} />
            <path d="M104 92 q10 -4 18 0 q-2 9 -9 10 q-8 -2 -9 -10 z" fill={u.red} />
            {/* bóng đầu đổ xuống lưng */}
            <ellipse cx="160" cy="116" rx="30" ry="22" fill="#4a3a5e" opacity="0.28" filter={u.soft} />
          </g>
          <path d={BODY} fill={u.vol} />
          <path d={BODY} fill={u.bounce} />
          {/* ánh bóng trên lưng */}
          <ellipse cx="92" cy="95" rx="22" ry="5.5" fill="#fff" opacity="0.75" filter={u.soft2} transform="rotate(-6 92 95)" />
        </g>
      </g>

      {/* đầu to: đúng khuôn mặt Tama (vẽ trong khung 200×200 rồi thu nhỏ) */}
      <g className="tw-head-walk">
        <g className="tw-head">
          <g transform={`translate(82 6) scale(${HEAD_SCALE})`}>
            <g className="tw-ear-l">
              <path d={EAR_L} fill={V.fur} />
              <path d={EAR_L} fill={u.vol} />
              <path d="M58 58 C57 50 58 42 61 37 C67 40 73 44 78 48 Z" fill={u.ear} />
            </g>
            <g className="tw-ear-r">
              <path d={EAR_R} fill={V.fur} />
              <path d={EAR_R} fill={u.vol} />
              <path d="M142 58 C143 50 142 42 139 37 C133 40 127 44 122 48 Z" fill={u.red} />
            </g>
            <ellipse cx="100" cy="86" rx="60" ry="50" fill={V.fur} />
            <g clipPath={`url(#${id}-face)`}>
              <path d="M118 30 q34 2 46 40 q-20 8 -36 -6 q-14 -12 -10 -34 z" fill={u.red} />
              <path d="M58 46 q12 -8 22 2 q-4 12 -18 12 q-8 -4 -4 -14 z" fill={u.red} />
            </g>
            <ellipse cx="100" cy="86" rx="60" ry="50" fill={u.vol} />
            <ellipse cx="80" cy="56" rx="19" ry="8.5" fill="#fff" opacity="0.7" filter={u.soft2} transform="rotate(-18 80 56)" />

            {/* mặt hơi quay về hướng đang bò */}
            <g transform="translate(7 2)">
              <ellipse cx="63" cy="100" rx="10.5" ry="6.2" fill={V.blush} opacity="0.55" filter={u.soft2} />
              <ellipse cx="137" cy="100" rx="10.5" ry="6.2" fill={V.blush} opacity="0.55" filter={u.soft2} />
              <g className="tw-eyes">
                <GlossEye cx={76} cy={84} rx={8.5} ry={10.5} fill={u.eye} />
                <GlossEye cx={124} cy={84} rx={8.5} ry={10.5} fill={u.eye} />
              </g>
              <path d="M95.5 93 h9 q-1 4 -4.5 5 q-3.5 -1 -4.5 -5 z" fill={V.pink} />
              <ellipse cx="98.4" cy="94.2" rx="1.6" ry="0.9" fill="#fff" opacity="0.8" />
              <path d="M89 100 q5.5 6 11 0 q5.5 6 11 0" fill="none" stroke={V.mouth} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            </g>
            {/* ria (chỉ bên phải, bên trái sẽ đè lên thân) */}
            <g stroke={V.whisker} strokeWidth="2" strokeLinecap="round">
              <path d="M160 92 l15 -3" />
              <path d="M160 99 l16 2" />
            </g>
            {/* vòng cổ + chuông */}
            <path d="M66 131 q34 16 68 0" fill="none" stroke="#a81d2b" strokeWidth="10" strokeLinecap="round" />
            <path d="M66 130 q34 16 68 0" fill="none" stroke="#e63946" strokeWidth="7" strokeLinecap="round" />
            <path d="M70 129 q30 13 60 0" fill="none" stroke="#ff8f94" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
            <g className="tw-bell">
              <circle cx="100" cy="141" r="8.5" fill={u.gold} />
              <path d="M93.8 140.5 h12.4" stroke={V.bellSlit} strokeWidth="1.6" />
              <circle cx="100" cy="144.6" r="1.7" fill={V.coinText} />
              <ellipse cx="97" cy="137.4" rx="2.8" ry="1.7" fill="#fff" opacity="0.9" />
            </g>
          </g>
        </g>
      </g>
    </svg>
  )
}
