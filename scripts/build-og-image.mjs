// Tạo ảnh xem trước khi chia sẻ link (Messenger, Zalo, Facebook…): public/og-image.png (1200×630).
// Chạy: node scripts/build-og-image.mjs  — sửa chữ / ảnh minh hoạ ở dưới rồi chạy lại.
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const W = 1200
const H = 630

// 4 ảnh từ vựng đặt bên phải (mã từ trong src/data/n5.json)
const PICS = ['n5-1', 'n5-50', 'n5-120', 'n5-300']

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0f172a"/><stop offset="1" stop-color="#1e1b2e"/>
    </linearGradient>
    <linearGradient id="red" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e63946"/><stop offset="1" stop-color="#b5171e"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="1080" cy="-40" r="260" fill="#e63946" opacity="0.10"/>
  <circle cx="80" cy="640" r="200" fill="#e63946" opacity="0.08"/>

  <rect x="80" y="150" width="96" height="96" rx="20" fill="url(#red)"/>
  <text x="128" y="217" text-anchor="middle" font-family="Yu Gothic UI, Meiryo, sans-serif" font-weight="700" font-size="58" fill="#fff">日</text>
  <text x="200" y="226" font-family="Segoe UI, Arial, sans-serif" font-weight="800" font-size="76" fill="#fff">Nihon<tspan fill="#e63946">Go</tspan></text>

  <text x="80" y="330" font-family="Segoe UI, Arial, sans-serif" font-weight="700" font-size="44" fill="#f1f5f9">Học tiếng Nhật từ N5</text>
  <text x="80" y="390" font-family="Segoe UI, Arial, sans-serif" font-size="30" fill="#94a3b8">Từ vựng có ảnh · Kanji · Ngữ pháp</text>
  <text x="80" y="432" font-family="Segoe UI, Arial, sans-serif" font-size="30" fill="#94a3b8">Luyện nghe · Luyện viết</text>

  <text x="80" y="540" font-family="Segoe UI, Arial, sans-serif" font-weight="600" font-size="26" fill="#e63946">nihongo.hoctiengnhat.workers.dev</text>
</svg>`

// Ô ảnh bo góc 2×2 bên phải
const TILE = 200
const GAP = 20
const X0 = 720
const Y0 = (H - (TILE * 2 + GAP)) / 2
const mask = Buffer.from(`<svg width="${TILE}" height="${TILE}"><rect width="${TILE}" height="${TILE}" rx="24" fill="#fff"/></svg>`)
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
