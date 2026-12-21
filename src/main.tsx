// Đầu tiên: link /?hoc=… ghi khoá / bài cần mở trước khi course.ts đọc khoá đang học
import '@/services/deepLink'
// Giữ sự kiện "có thể cài app" (có thể bắn trước khi React dựng xong) cho nút Cài app
import '@/services/installPrompt'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { initCourse } from '@/services/course'

// Nạp từ vựng + bài học của khoá đang học trước, rồi mới tải app (các service đọc dữ liệu lúc khởi tạo)
initCourse()
  .then(() => import('./App.tsx'))
  .then(({ default: App }) => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })

// PWA: service worker (dist/sw.js) lưu app để mở được khi mất mạng. Chỉ bản build, không chạy lúc dev.
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
