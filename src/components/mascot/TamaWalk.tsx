import React, { useId } from 'react'
import './TamaWalk.css'

/**
 * Tama bò bốn chân, kiểu chibi: đầu to (đúng khuôn mặt Tama của Mascot), thân tròn như hạt đậu,
 * bốn chân mini có đệm thịt, đuôi cuộn. Quay về bên phải; lật bằng scaleX(-1) để bò sang trái.
 *
 * Vẽ liền khối: mọi bộ phận (thân, đuôi, chân gần, đầu) được tô viền đen trước rồi phủ trắng lên trên,
 * nên chỗ nối không có đường kẻ — cử động thế nào cũng như một cơ thể liền, không như khớp búp bê.
 * Mỗi bộ phận vẽ 3 lượt (viền · màu · chi tiết) trong các thẻ g cùng class, nên chuyển động khớp nhau.
 *
 *   walking  chân bước chéo, người nhún, mông ngúng nguẩy, đầu gật
 *   (không)  đứng yên: thở, chớp mắt, giật tai, đuôi vẫy
 */

const INK = '#2b2d42'
const RED = '#e63946'
const PINK = '#ff9eaa'
const GOLD = '#f5b700'
const FAR = '#ece8f2'
/** Độ dày viền nhìn thấy (một nửa nét vẽ ở lượt viền) */
const LINE = 4

type Pass = 'ink' | 'paint' | 'detail'

const TAIL = 'M56 116 C26 116 14 92 24 70 C30 58 44 60 44 72'
const BODY = 'M46 120 C44 96 70 86 110 86 C150 86 178 96 178 120 C178 142 160 150 130 150 L82 150 C58 150 47 140 46 120 Z'

/** Hình một bộ phận ở từng lượt: viền (đen, nét dày) hoặc màu (trắng, không nét) */
const shape = (pass: Pass, fill = '#fff', scale = 1) =>
  pass === 'ink'
    ? { fill: INK, stroke: INK, strokeWidth: (LINE * 2) / scale, strokeLinejoin: 'round' as const }
    : { fill, stroke: 'none' }

/** Chân mini: cẳng ngắn bắt đầu từ sâu trong thân (xoay không lộ đầu chân) + bàn chân tròn */
const Leg: React.FC<{ x: number; cls: string; pass: Pass; fill?: string }> = ({ x, cls, pass, fill = '#fff' }) => (
  <g className={`tw-leg ${cls}`} style={{ transformOrigin: `${x}px 132px` }}>
    <g className="tw-lift">
      {pass === 'detail' ? (
        <ellipse cx={x + 4} cy="157" rx="4" ry="2.4" fill={PINK} />
      ) : (
        <>
          <path
            d={`M${x} 118 L${x} 150`}
            stroke={pass === 'ink' ? INK : fill}
            strokeWidth={pass === 'ink' ? 15 + LINE * 2 : 15}
            strokeLinecap="round"
          />
          <ellipse cx={x + 2} cy="155" rx="12" ry="7.5" {...shape(pass, fill)} />
        </>
      )}
    </g>
  </g>
)

/** Thân + đuôi (cùng nhún, cùng ngúng nguẩy) */
const Body: React.FC<{ pass: Pass }> = ({ pass }) => (
  <g className="tw-body-walk">
    <g className="tw-body">
      <g className="tw-tail">
        {pass === 'detail' ? (
          <path d="M30 62 C36 58 44 62 44 72" fill="none" stroke={RED} strokeWidth="10" strokeLinecap="round" />
        ) : (
          <path d={TAIL} fill="none" stroke={pass === 'ink' ? INK : '#fff'} strokeWidth={pass === 'ink' ? 10 + LINE * 2 : 10} strokeLinecap="round" />
        )}
      </g>
      {pass === 'detail' ? (
        <>
          <path d="M60 104 q10 -14 32 -14 q4 16 -12 24 q-14 4 -20 -10 z" fill={RED} />
          <path d="M104 92 q10 -4 18 0 q-2 9 -9 10 q-8 -2 -9 -10 z" fill={RED} opacity="0.85" />
        </>
      ) : (
        <path d={BODY} {...shape(pass)} />
      )}
    </g>
  </g>
)

const HEAD_SCALE = 0.86

/** Đầu to: đúng khuôn mặt Tama (vẽ trong khung 200×200 rồi thu nhỏ) */
const Head: React.FC<{ pass: Pass; clip: string }> = ({ pass, clip }) => (
  <g className="tw-head-walk">
    <g className="tw-head">
      <g transform={`translate(82 6) scale(${HEAD_SCALE})`}>
        {pass !== 'detail' ? (
          <>
            <g className="tw-ear-l">
              <path d="M50 70 L54 26 L88 46 Z" {...shape(pass, '#fff', HEAD_SCALE)} />
            </g>
            <g className="tw-ear-r">
              <path d="M150 70 L146 26 L112 46 Z" {...shape(pass, '#fff', HEAD_SCALE)} />
            </g>
            <ellipse cx="100" cy="86" rx="60" ry="50" {...shape(pass, '#fff', HEAD_SCALE)} />
          </>
        ) : (
          <>
            <g className="tw-ear-l">
              <path d="M58 58 L60 36 L78 47 Z" fill={PINK} />
            </g>
            <g className="tw-ear-r">
              <path d="M142 58 L140 36 L122 47 Z" fill={RED} />
            </g>
            <g clipPath={`url(#${clip})`}>
              <path d="M118 30 q34 2 46 40 q-20 8 -36 -6 q-14 -12 -10 -34 z" fill={RED} />
              <path d="M58 46 q12 -8 22 2 q-4 12 -18 12 q-8 -4 -4 -14 z" fill={RED} opacity="0.9" />
            </g>
            {/* mặt hơi quay về hướng đang bò */}
            <g transform="translate(7 2)">
              <ellipse cx="62" cy="99" rx="10" ry="6" fill={PINK} opacity="0.6" />
              <ellipse cx="138" cy="99" rx="10" ry="6" fill={PINK} opacity="0.6" />
              <g className="tw-eyes">
                <ellipse cx="76" cy="84" rx="8" ry="9.5" fill={INK} />
                <ellipse cx="124" cy="84" rx="8" ry="9.5" fill={INK} />
                <circle cx="79" cy="80" r="3" fill="#fff" />
                <circle cx="127" cy="80" r="3" fill="#fff" />
                <circle cx="73.5" cy="88" r="1.4" fill="#fff" />
                <circle cx="121.5" cy="88" r="1.4" fill="#fff" />
              </g>
              <path d="M96 93 h8 l-4 4.5 z" fill={PINK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
              <path d="M89 99 q5.5 6 11 0 q5.5 6 11 0" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </g>
            {/* ria (chỉ bên phải, bên trái sẽ đè lên thân) */}
            <g stroke={INK} strokeWidth="2.4" strokeLinecap="round" opacity="0.7">
              <path d="M160 92 l15 -3" />
              <path d="M160 99 l16 2" />
            </g>
            {/* vòng cổ + chuông */}
            <path d="M66 130 q34 16 68 0" fill="none" stroke={RED} strokeWidth="9" strokeLinecap="round" />
            <g className="tw-bell">
              <circle cx="100" cy="141" r="7.5" fill={GOLD} stroke={INK} strokeWidth="3" />
              <path d="M94.5 140 h11" stroke={INK} strokeWidth="2" />
              <circle cx="100" cy="144" r="1.5" fill={INK} />
            </g>
          </>
        )}
      </g>
    </g>
  </g>
)

export const TamaWalk: React.FC<{
  size?: number
  walking?: boolean
  className?: string
}> = ({ size = 120, walking = false, className = '' }) => {
  const clip = `${useId().replace(/:/g, '')}-face`
  return (
    <svg
      className={`tama-walk ${walking ? 'walking' : ''} ${className}`}
      width={size}
      height={Math.round((size * 176) / 240)}
      viewBox="0 0 240 176"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clip}>
          <ellipse cx="100" cy="86" rx="60" ry="50" />
        </clipPath>
      </defs>

      <ellipse className="tw-shadow" cx="118" cy="163" rx="78" ry="7" fill={INK} opacity="0.12" />

      {/* chân phía xa: có viền riêng, nằm sau cả khối */}
      <Leg x={66} cls="tw-b" pass="ink" />
      <Leg x={66} cls="tw-b" pass="paint" fill={FAR} />
      <Leg x={146} cls="tw-a" pass="ink" />
      <Leg x={146} cls="tw-a" pass="paint" fill={FAR} />

      {/* lượt viền: cả khối liền một đường viền ngoài */}
      <Body pass="ink" />
      <Leg x={80} cls="tw-a" pass="ink" />
      <Leg x={160} cls="tw-b" pass="ink" />
      <Head pass="ink" clip={clip} />

      {/* lượt màu: phủ trắng lên, xoá mọi đường kẻ ở chỗ nối */}
      <Body pass="paint" />
      <Leg x={80} cls="tw-a" pass="paint" />
      <Leg x={160} cls="tw-b" pass="paint" />
      <Head pass="paint" clip={clip} />

      {/* lượt chi tiết: đốm, mặt, vòng cổ, đệm thịt */}
      <Body pass="detail" />
      <Leg x={80} cls="tw-a" pass="detail" />
      <Leg x={160} cls="tw-b" pass="detail" />
      <Head pass="detail" clip={clip} />
    </svg>
  )
}
