// Đầu tiên: link /?hoc=… ghi khoá / bài cần mở trước khi course.ts đọc khoá đang học
import '@/services/deepLink'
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
