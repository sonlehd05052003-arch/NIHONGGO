import { useLayoutEffect, useRef } from 'react'

/** Ref luôn giữ giá trị mới nhất (đọc trong effect / callback mà không phải khai báo phụ thuộc) */
export function useLatest<T>(value: T) {
  const ref = useRef(value)
  useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}
