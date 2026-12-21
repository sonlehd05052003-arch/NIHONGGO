// Sinh dist/sw.js (service worker cho PWA) từ scripts/sw/sw.js, chạy sau `vite build`.
// Danh sách lưu sẵn: trang app (/), toàn bộ JS/CSS/dữ liệu bài học trong dist/assets, manifest và biểu tượng.
// Mã phiên bản lấy từ nội dung các file đó: build ra y hệt thì service worker không đổi, người dùng không phải tải lại.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const ROOT = path.resolve(import.meta.dirname, '..')
const DIST = path.join(ROOT, 'dist')

const assets = fs
  .readdirSync(path.join(DIST, 'assets'))
  .filter((f) => /\.(js|css|woff2?|svg|png|webp)$/.test(f))
  .map((f) => `/assets/${f}`)
const extra = ['/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png']
const precache = ['/', ...extra, ...assets]

const hash = crypto.createHash('sha256')
hash.update(fs.readFileSync(path.join(DIST, 'index.html')))
for (const url of precache.slice(1)) hash.update(url).update(fs.readFileSync(path.join(DIST, url)))
const version = hash.digest('hex').slice(0, 12)

const sw = fs
  .readFileSync(path.join(ROOT, 'scripts/sw/sw.js'), 'utf8')
  .replace("const VERSION = '__VERSION__'", `const VERSION = ${JSON.stringify(version)}`)
  .replace('const PRECACHE = __PRECACHE__', `const PRECACHE = ${JSON.stringify(precache)}`)
if (sw.includes("= '__VERSION__'") || sw.includes('= __PRECACHE__')) throw new Error('build-sw: không thay được VERSION / PRECACHE trong scripts/sw/sw.js')
fs.writeFileSync(path.join(DIST, 'sw.js'), sw)

const kb = precache.slice(1).reduce((n, url) => n + fs.statSync(path.join(DIST, url)).size, 0) / 1024
console.log(`SW: ${version}, lưu sẵn ${precache.length} file (${(kb / 1024).toFixed(1)} MB)`)
