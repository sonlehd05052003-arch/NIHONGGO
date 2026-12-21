// Nút "Cài app" (PWA):
// - Chrome / Edge / Android: trình duyệt bắn sự kiện beforeinstallprompt → giữ lại, bấm nút thì gọi prompt()
// - iPhone / iPad (Safari không có sự kiện này): nút mở hướng dẫn Chia sẻ → Thêm vào MH chính
// - Đã cài (đang mở như app) hoặc trình duyệt không cho cài: không hiện nút
// Sự kiện có thể bắn trước khi React dựng xong, nên main.tsx import file này ngay từ đầu.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallMode = 'prompt' | 'ios' | null

let deferred: BeforeInstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((fn) => fn())

const standalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  // iPad đời mới báo là Mac
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferred = e as BeforeInstallPromptEvent
  notify()
})
window.addEventListener('appinstalled', () => {
  installed = true
  deferred = null
  notify()
})

export function installMode(): InstallMode {
  if (installed || standalone()) return null
  if (deferred) return 'prompt'
  return isIos() ? 'ios' : null
}

/** Mở hộp thoại cài của trình duyệt (chỉ khi installMode() === 'prompt') */
export async function promptInstall() {
  const e = deferred
  if (!e) return
  await e.prompt()
  const { outcome } = await e.userChoice
  // Sự kiện chỉ dùng được một lần; từ chối thì trình duyệt sẽ bắn lại sau
  deferred = null
  if (outcome === 'accepted') installed = true
  notify()
}

export function subscribeInstall(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
