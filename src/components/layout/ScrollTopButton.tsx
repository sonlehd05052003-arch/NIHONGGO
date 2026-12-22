import { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'
import './ScrollTopButton.css'

/** Cuộn quá chừng này (px) mới hiện nút */
const SHOW_AFTER = 600

/** Nút lên đầu trang (chỉ desktop: mobile đã có thanh điều hướng dưới, ẩn bằng CSS) */
export function ScrollTopButton() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > SHOW_AFTER)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const toTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <button
      type="button"
      className={`scroll-top ${show ? 'show' : ''}`}
      onClick={toTop}
      aria-label="Lên đầu trang"
      title="Lên đầu trang"
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
    >
      <ArrowUp size={22} strokeWidth={2.6} />
    </button>
  )
}
