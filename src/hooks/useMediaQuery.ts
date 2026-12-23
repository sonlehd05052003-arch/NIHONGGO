import { useCallback, useSyncExternalStore } from 'react'

const supported = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'

/** true khi media query khớp (vd. '(max-width: 600px)'), tự cập nhật khi xoay / đổi cỡ màn hình */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!supported()) return () => {}
      const mql = window.matchMedia(query)
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => supported() && window.matchMedia(query).matches,
    () => false,
  )
}

/** Điện thoại (cùng ngưỡng với CSS: max-width 600px) */
export const PHONE_QUERY = '(max-width: 600px)'
