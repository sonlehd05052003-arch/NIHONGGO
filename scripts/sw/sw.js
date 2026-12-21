// Service worker: cho app chạy khi mất mạng. scripts/build-sw.mjs chép file này vào dist/sw.js
// và thay __VERSION__ / __PRECACHE__ bằng mã phiên bản + danh sách file của bản build.
//   - Trang (/, /n5/bai-1/…): lấy mạng trước, mất mạng thì dùng bản đã lưu (app một trang → trả /)
//   - /assets/* (JS, CSS, dữ liệu bài học): lưu sẵn hết lúc cài, dùng bản lưu
//   - /words/*, /audio/* (có ?v=, đổi file là đổi địa chỉ): mở lần nào lưu lần đó, dùng bản lưu
//   - Ảnh / âm thanh khác cùng trang: dùng bản lưu, đồng thời tải bản mới cho lần sau
//   - Firebase, Google Fonts… (khác tên miền): không đụng tới
const VERSION = '__VERSION__'
const PRECACHE = __PRECACHE__
const CORE = `core-${VERSION}`
const PAGES = 'pages'
const MEDIA = 'media'
/** Giới hạn số file ảnh / âm thanh lưu lại (file cũ nhất bị xoá trước) */
const MEDIA_MAX = 3000

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CORE)
      await Promise.all(
        PRECACHE.map(async (url) => {
          const res = await fetch(url, { cache: 'reload' })
          if (res.ok && !res.redirected) await cache.put(url, res)
        }),
      )
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith('core-') && key !== CORE) await caches.delete(key)
      await self.clients.claim()
    })(),
  )
})

async function trim(cache) {
  const keys = await cache.keys()
  for (let i = 0; i < keys.length - MEDIA_MAX; i++) await cache.delete(keys[i])
}

/** Trả một đoạn (206) từ file đã lưu: thẻ <audio> hỏi theo đoạn (Range), Safari bắt buộc trả 206 */
async function partial(res, range) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range || '')
  const blob = await res.blob()
  if (!m) return new Response(blob, { status: 200, headers: res.headers })
  const size = blob.size
  let start = m[1] === '' ? size - Number(m[2]) : Number(m[1])
  let end = m[1] === '' || m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)
  start = Math.max(0, start)
  if (start > end || start >= size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
  const headers = new Headers(res.headers)
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`)
  headers.set('Content-Length', String(end - start + 1))
  return new Response(blob.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers })
}

/** Có bản lưu thì dùng, không thì tải nguyên file (bỏ Range) rồi lưu */
async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName)
  const range = request.headers.get('range')
  let res = await caches.match(request.url)
  if (!res) {
    res = await fetch(request.url)
    if (!res.ok) return res
    await cache.put(request.url, res.clone())
    if (cacheName === MEDIA) trim(cache)
  }
  return range ? partial(res, range) : res
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(MEDIA)
  const cached = await cache.match(event.request)
  const update = fetch(event.request).then((res) => {
    if (res.ok && res.status === 200) cache.put(event.request, res.clone()).then(() => trim(cache))
    return res
  })
  if (cached) {
    event.waitUntil(update.catch(() => {}))
    return cached
  }
  return update
}

async function page(request) {
  const cache = await caches.open(PAGES)
  try {
    const res = await fetch(request)
    if (res.ok && !res.redirected) cache.put(request, res.clone())
    return res
  } catch (err) {
    // Trang đã mở lần nào thì có bản lưu; không thì mở app (app một trang, luôn lưu sẵn ở /)
    const cached = (await cache.match(request, { ignoreSearch: true })) || (await caches.match('/'))
    if (cached) return cached
    throw err
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname === '/sw.js') return

  if (request.mode === 'navigate') return event.respondWith(page(request))
  if (url.pathname.startsWith('/assets/')) return event.respondWith(cacheFirst(request, CORE))
  if (url.pathname.startsWith('/words/') || url.pathname.startsWith('/audio/'))
    return event.respondWith(cacheFirst(request, MEDIA))
  if (PRECACHE.includes(url.pathname)) return event.respondWith(caches.match(url.pathname).then((r) => r || fetch(request)))
  event.respondWith(staleWhileRevalidate(event))
})
