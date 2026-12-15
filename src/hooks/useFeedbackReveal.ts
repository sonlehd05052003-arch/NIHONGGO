import { useEffect, useRef } from 'react'

/**
 * Khi vừa chấm xong (`shown` = true): cuộn khung kết quả vào màn hình (không nằm dưới
 * thanh điều hướng / mép màn hình) và chuyển focus sang nút "Câu tiếp" — Enter bấm được,
 * bàn phím điện thoại tự đóng để không che kết quả.
 */
export function useFeedbackReveal(shown: boolean) {
  const feedbackRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!shown) return
    nextRef.current?.focus({ preventScroll: true })
    feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [shown])
  return { feedbackRef, nextRef }
}
