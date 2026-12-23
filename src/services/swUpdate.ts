/**
 * PWA: đăng ký service worker (dist/sw.js) và tự cập nhật khi có bản mới.
 *
 * App cài trên điện thoại hầu như không bao giờ "tải lại trang": mở lại chỉ là đưa app đang chạy
 * lên trước, nên trình duyệt không kiểm tra sw.js mới và trang vẫn chạy mã cũ. Vì vậy:
 *   - mỗi lần app hiện lại (visibilitychange) và mỗi 30 phút: hỏi server có sw.js mới không;
 *   - sw.js mới cài xong sẽ tự nhận quyền (skipWaiting + clients.claim) → sự kiện controllerchange;
 *   - lúc đó: nếu vừa mở lại app (chưa kịp làm gì) thì tải lại luôn, còn đang dùng dở thì
 *     hiện thông báo "Có bản mới" để người dùng tự bấm Cập nhật (không mất bài đang làm).
 */

type Listener = (ready: boolean) => void

let ready = false
const listeners = new Set<Listener>()
const setReady = () => {
  ready = true
  listeners.forEach((fn) => fn(true))
}

export const isUpdateReady = () => ready
export function onUpdateReady(fn: Listener) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** Tải lại để chạy bản mới */
export const applyUpdate = () => window.location.reload()

const CHECK_EVERY = 30 * 60 * 1000
/** Mở lại app trong khoảng này mà có bản mới thì tải lại luôn (người dùng chưa kịp thao tác) */
const RESUME_WINDOW = 10 * 1000

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  // Lần đầu cài service worker cũng bắn controllerchange: không coi đó là "bản mới"
  const hadController = !!navigator.serviceWorker.controller
  let resumedAt = Date.now()
  let reloading = false

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return
    if (Date.now() - resumedAt < RESUME_WINDOW || document.visibilityState === 'hidden') {
      reloading = true
      applyUpdate()
    } else setReady()
  })

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        const check = () => {
          reg.update().catch(() => {})
        }
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState !== 'visible') return
          resumedAt = Date.now()
          // Đã có bản mới từ trước mà người dùng vừa quay lại: tải lại luôn
          if (ready && !reloading) {
            reloading = true
            applyUpdate()
            return
          }
          check()
        })
        window.setInterval(check, CHECK_EVERY)
      })
      .catch(() => {})
  })
}
