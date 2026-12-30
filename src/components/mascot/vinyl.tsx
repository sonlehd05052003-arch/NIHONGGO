import React from 'react'

/**
 * Chất liệu "vinyl 3D bóng mịn" dùng chung cho mọi Tama: không viền, khối tròn đầy,
 * ánh sáng từ trên-trái, hắt hồng từ dưới, đốm đỏ / vàng có độ sâu, mắt long lanh.
 *
 * Cách tô một khối: vẽ màu nền phẳng (V.fur), rồi phủ lớp `vol` (cùng hình) lên trên.
 * Lớp vol sáng ở góc trên-trái, tối dần ra mép, nên đốm đỏ nằm dưới cũng "cong" theo khối.
 */

export const V = {
  fur: '#fbf8f9',
  furShade: '#d9cfdf',
  ink: '#2b2d42',
  mouth: '#4a3f55',
  pink: '#ff8597',
  blush: '#ff8fa0',
  whisker: '#b3aabb',
  coinEdge: '#a86e00',
  coinRing: '#b97800',
  coinText: '#6b4300',
  coinTextHi: '#fff3c2',
  bellSlit: '#9a6500',
  shadow: '#3d2d52',
}

export const JP_FONT = "'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', sans-serif"

/** url(#…) của từng chất liệu, theo id riêng của mỗi hình SVG */
export const vinylIds = (id: string) => ({
  vol: `url(#${id}-vol)`,
  bounce: `url(#${id}-bounce)`,
  red: `url(#${id}-red)`,
  gold: `url(#${id}-gold)`,
  eye: `url(#${id}-eye)`,
  ear: `url(#${id}-ear)`,
  soft: `url(#${id}-soft)`,
  soft2: `url(#${id}-soft2)`,
})

export const VinylDefs: React.FC<{ id: string }> = ({ id }) => (
  <>
    <radialGradient id={`${id}-vol`} cx="0.36" cy="0.28" r="0.85">
      <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
      <stop offset="0.32" stopColor="#fff" stopOpacity="0" />
      <stop offset="0.72" stopColor="#57466b" stopOpacity="0.1" />
      <stop offset="1" stopColor="#3d2d52" stopOpacity="0.36" />
    </radialGradient>
    <linearGradient id={`${id}-bounce`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.55" stopColor="#ff9eaa" stopOpacity="0" />
      <stop offset="1" stopColor="#ff9eaa" stopOpacity="0.4" />
    </linearGradient>
    <radialGradient id={`${id}-red`} cx="0.35" cy="0.3" r="0.85">
      <stop offset="0" stopColor="#ff7d82" />
      <stop offset="0.5" stopColor="#e63946" />
      <stop offset="1" stopColor="#a81d2b" />
    </radialGradient>
    <radialGradient id={`${id}-gold`} cx="0.35" cy="0.3" r="0.85">
      <stop offset="0" stopColor="#fff1ad" />
      <stop offset="0.45" stopColor="#f8c21c" />
      <stop offset="1" stopColor="#c98400" />
    </radialGradient>
    <linearGradient id={`${id}-eye`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#12142a" />
      <stop offset="0.6" stopColor="#2b2d42" />
      <stop offset="1" stopColor="#5a67a0" />
    </linearGradient>
    <radialGradient id={`${id}-ear`} cx="0.5" cy="0.75" r="0.75">
      <stop offset="0" stopColor="#ffc6cd" />
      <stop offset="1" stopColor="#ff8597" />
    </radialGradient>
    <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="4" />
    </filter>
    <filter id={`${id}-soft2`} x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="1.6" />
    </filter>
  </>
)

/** Mắt tròn long lanh (2 đốm sáng) */
export const GlossEye: React.FC<{ cx: number; cy: number; rx: number; ry: number; fill: string }> = ({ cx, cy, rx, ry, fill }) => (
  <>
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} />
    <ellipse cx={cx + rx * 0.39} cy={cy - ry * 0.41} rx={rx * 0.43} ry={ry * 0.3} fill="#fff" />
    <circle cx={cx - rx * 0.36} cy={cy + ry * 0.42} r={rx * 0.17} fill="#fff" opacity="0.85" />
  </>
)
