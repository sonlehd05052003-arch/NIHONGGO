// Link từ các trang tĩnh cho Google (scripts/build-seo.mjs) vào thẳng một chỗ trong app:
//   /?hoc=n5:L1    mở Bài 1 khoá N5 (đổi sang khoá đó nếu đang học khoá khác)
//   /?tra=kanji    mở Tra cứu → Chữ Hán
// Phải chạy trước khi nạp '@/services/course' (khoá đang học được đọc lúc import), nên main.tsx import file này đầu tiên.
import { courseById, isPlayable } from '@/courses/registry'

const set = (store: Storage, key: string, value: unknown) => store.setItem(key, JSON.stringify(value))

try {
  const params = new URLSearchParams(location.search)
  const hoc = params.get('hoc')
  const tra = params.get('tra')
  if (hoc || tra) {
    // Mở app bằng link này: không chuyển sang trang Giới thiệu như lúc mở app bình thường (xem App.tsx)
    sessionStorage.setItem('nihongo_session_open', '1')
    const [courseId, lessonId] = (hoc ?? '').split(':')
    const course = courseById(courseId)
    if (hoc && course && isPlayable(course) && /^[A-Za-z0-9]+$/.test(lessonId ?? '')) {
      set(localStorage, 'nihongo_course', course.id)
      localStorage.removeItem('nihongo_level')
      localStorage.removeItem('nihongo_course_view')
      set(localStorage, 'nihongo_tab', 'lessons')
      set(localStorage, 'nihongo_open_lesson', lessonId)
      sessionStorage.removeItem('nihongo_open_exam')
      sessionStorage.removeItem('nihongo_review_open')
      sessionStorage.removeItem('nihongo_review_kanji')
    } else if (tra === 'kanji') {
      set(localStorage, 'nihongo_tab', 'lookup')
      set(localStorage, 'nihongo_lookup', 'kanji')
    }
    params.delete('hoc')
    params.delete('tra')
    const rest = params.toString()
    history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : '') + location.hash)
  }
} catch {
  /* bỏ qua: không có localStorage (chế độ riêng tư…) thì mở app như bình thường */
}
