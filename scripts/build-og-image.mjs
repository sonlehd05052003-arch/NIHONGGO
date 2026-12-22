// Tạo ảnh xem trước khi chia sẻ link (Messenger, Zalo, Facebook…): public/og-image.png (1200×630).
// Chạy: node scripts/build-og-image.mjs  — sửa chữ / ảnh minh hoạ ở dưới rồi chạy lại.
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const W = 1200
const H = 630

// 4 ảnh từ vựng đặt bên phải (mã từ trong src/data/n5.json)
const PICS = ['n5-1', 'n5-50', 'n5-120', 'n5-300']

// Mặt Tama (logo) từ src/assets/tama-face.svg, đặt trong ô đỏ bo góc như biểu tượng app
const face = readFileSync(resolve(ROOT, 'src/assets/tama-face.svg'), 'utf8')
const faceViewBox = face.match(/viewBox="([^"]+)"/)[1]
const faceInner = face.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
const LOGO = 112
const logo = (x, y) => {
  const w = LOGO * 0.92
  const h = (w * 128) / 156
  return `<g transform="translate(${x} ${y})">
    <defs><clipPath id="logo"><rect width="${LOGO}" height="${LOGO}" rx="27"/></clipPath></defs>
    <rect y="6" width="${LOGO}" height="${LOGO}" rx="27" fill="#9E1B28"/>
    <g clip-path="url(#logo)">
      <rect width="${LOGO}" height="${LOGO}" fill="#E63946"/>
      <svg x="${(LOGO - w) / 2}" y="${LOGO - h}" width="${w}" height="${h}" viewBox="${faceViewBox}">${faceInner}</svg>
    </g>
  </g>`
}

// Nền kem (bản logo cho ảnh chia sẻ theo bộ nhận diện)
const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#FFF8EF"/>
  <circle cx="1040" cy="315" r="300" fill="#FFE3E6"/>
  <circle cx="40" cy="660" r="160" fill="#FFF1D6"/>

  ${logo(80, 110)}
  <text x="216" y="196" font-family="Segoe UI, Arial, sans-serif" font-weight="800" font-size="80" fill="#23202E">Nihon<tspan fill="#E63946">Go</tspan></text>

  <text x="80" y="330" font-family="Segoe UI, Arial, sans-serif" font-weight="800" font-size="50" fill="#23202E">Học tiếng Nhật N5, N4</text>
  <text x="80" y="388" font-family="Segoe UI, Arial, sans-serif" font-weight="800" font-size="50" fill="#E63946">cùng Tama</text>
  <text x="80" y="446" font-family="Segoe UI, Arial, sans-serif" font-size="26" fill="#4A4455">Từ vựng có ảnh · Chữ Hán · Ngữ pháp · Luyện nghe</text>

  <rect x="80" y="496" width="372" height="56" rx="28" fill="#E2F4EA"/>
  <text x="266" y="533" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="700" font-size="24" fill="#1F7A50">Miễn phí · không cần đăng ký</text>
</svg>`

// Ô ảnh bo góc 2×2 bên phải
const TILE = 200
const GAP = 20
const X0 = 720
const Y0 = (H - (TILE * 2 + GAP)) / 2
const mask = Buffer.from(`<svg width="${TILE}" height="${TILE}"><rect width="${TILE}" height="${TILE}" rx="28" fill="#fff"/></svg>`)
const tiles = await Promise.all(
  PICS.map(async (id, i) => ({
    input: await sharp(resolve(ROOT, 'public/words', `${id}.webp`))
      .resize(TILE, TILE, { fit: 'cover' })
      .composite([{ input: mask, blend: 'dest-in' }])
      .png()
      .toBuffer(),
    left: X0 + (i % 2) * (TILE + GAP),
    top: Y0 + Math.floor(i / 2) * (TILE + GAP),
  })),
)

const out = resolve(ROOT, 'public/og-image.png')
await sharp(Buffer.from(svg)).composite(tiles).png({ compressionLevel: 9, palette: true }).toFile(out)
console.log('Đã tạo', out)
