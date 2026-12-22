// Tạo favicon + biểu tượng app từ mặt Tama (src/assets/tama-face.svg), theo "Logo & biểu tượng app"
// trong bộ nhận diện: nền đỏ son, mặt Tama rộng ~92% ô, đặt sát đáy.
// Chạy: node scripts/build-icons.mjs
//   public/favicon.svg                 favicon (trình duyệt tự co)
//   public/apple-touch-icon.png        180×180, kín ô (iOS tự bo góc)
//   public/icons/icon-192.png, -512    ô đỏ bo góc, góc trong suốt (purpose "any")
//   public/icons/icon-maskable-512.png kín ô, mặt nằm trong vùng an toàn (Android cắt tròn / bo góc)
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const RED = '#E63946'

// Phần trong của tama-face.svg (bỏ thẻ <svg> ngoài), giữ nguyên viewBox gốc
const face = readFileSync(resolve(ROOT, 'src/assets/tama-face.svg'), 'utf8')
const viewBox = face.match(/viewBox="([^"]+)"/)[1]
const inner = face.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
const [, , vbW, vbH] = viewBox.split(/\s+/).map(Number)

/**
 * Ô vuông `size`, nền đỏ, mặt Tama rộng `scale` × ô, căn giữa ngang, cách đáy `lift` × ô.
 * radius: bo góc theo tỉ lệ cạnh (0 = kín ô).
 */
function iconSvg(size, { scale = 0.92, lift = 0, radius = 0.243 } = {}) {
  const w = size * scale
  const h = (w * vbH) / vbW
  const x = (size - w) / 2
  const y = size - h - size * lift
  const r = size * radius
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<defs><clipPath id="tile"><rect width="${size}" height="${size}" rx="${r}"/></clipPath></defs>
<g clip-path="url(#tile)">
<rect width="${size}" height="${size}" fill="${RED}"/>
<svg x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" viewBox="${viewBox}">${inner}</svg>
</g>
</svg>`
}

// Vẽ ở độ phân giải cao rồi thu về đúng cỡ cho nét mịn
const png = (svg, file, size) =>
  sharp(Buffer.from(svg), { density: 288 })
    .resize(size, size)
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toFile(resolve(ROOT, file))
    .then(() => console.log('Đã tạo', file))

// favicon: vector, bo góc 1/4 như ô 56 / 32 px trong bộ nhận diện
writeFileSync(resolve(ROOT, 'public/favicon.svg'), iconSvg(64, { radius: 0.25 }).replace(/\n/g, ''))
console.log('Đã tạo public/favicon.svg')

await Promise.all([
  png(iconSvg(180, { radius: 0 }), 'public/apple-touch-icon.png', 180),
  png(iconSvg(192), 'public/icons/icon-192.png', 192),
  png(iconSvg(512), 'public/icons/icon-512.png', 512),
  // Maskable: Android tự cắt (tròn / bo góc) → mặt nhỏ lại cho tai nằm trong vùng an toàn, vẫn chạm đáy
  png(iconSvg(512, { scale: 0.74, radius: 0 }), 'public/icons/icon-maskable-512.png', 512),
])
