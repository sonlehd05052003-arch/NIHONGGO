import { useEffect, useRef } from 'react'

/**
 * Nút Quay lại của trình duyệt / điện thoại cho app một trang không đổi URL.
 *
 * Mỗi "lớp" đang mở (tab khác Tổng quan, bài học, phiên luyện tập, bài kiểm tra, hộp thoại…)
 * ghi thêm một mục vào lịch sử trình duyệt. Bấm Quay lại thì đóng lớp sâu nhất đang mở
 * (level lớn nhất; cùng level thì lớp mở sau cùng), thay vì thoát khỏi app.
 *
 * Lớp đóng bằng nút trong app (←, ✕…) để lại một mục "thừa" trong lịch sử. Không gọi
 * history.back() ngay lúc đó (dễ đua với lớp vừa mở), mà khi người dùng bấm Quay lại mà
 * không còn lớp nào để đóng thì tự lùi tiếp qua các mục thừa.
 *
 * Level gợi ý: 1 = tab, 2 = trang con (lộ trình → bài học, danh mục khoá…),
 * 3 = màn trong trang con, 4 = phiên luyện tập / bài làm, 5 = hộp thoại.
 */

interface Layer {
  level: number
  seq: number
  close: () => void | boolean
}

const live: Layer[] = []
let seq = 0
/** Vị trí mục lịch sử hiện tại (đánh số trong history.state) để phân biệt Quay lại / Tiến tới */
let pos = 0
let ready = false

const KEY = 'nihongoIdx'

function setup() {
  if (ready || typeof window === 'undefined') return
  ready = true
  // Tự cuộn trang khi đóng lớp (các hàm đóng đã cuộn về đầu), không để trình duyệt nhảy lung tung
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  const s = history.state as Record<string, unknown> | null
  if (s && typeof s[KEY] === 'number') pos = s[KEY] as number
  else history.replaceState({ ...(s ?? {}), [KEY]: 0 }, '')

  window.addEventListener('popstate', (e) => {
    const s = e.state as Record<string, unknown> | null
    const k = s && typeof s[KEY] === 'number' ? (s[KEY] as number) : -1
    const isBack = k < pos
    pos = k
    if (!isBack) return
    if (live.length) {
      const top = live.reduce((a, b) => (b.level > a.level || (b.level === a.level && b.seq > a.seq) ? b : a))
      live.splice(live.indexOf(top), 1)
      // close() trả về false = không đóng (vd. người dùng bấm Huỷ ở hộp xác nhận): giữ lớp, ghi lại mục lịch sử
      if (top.close() === false) {
        live.push(top)
        history.pushState({ ...(history.state ?? {}), [KEY]: ++pos }, '')
      }
    } else if (k >= 0) {
      // Không còn gì để đóng: mục vừa lùi tới là mục thừa → lùi tiếp (tới đầu thì rời app như bình thường)
      history.back()
    }
  })
}

/**
 * Khi `open` là true, nút Quay lại sẽ gọi `close` (thay vì rời app).
 * `close` trả về false nếu không đóng (vd. hỏi xác nhận và người dùng chọn ở lại).
 */
export function useBackLayer(open: boolean, close: () => void | boolean, level = 2) {
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })

  useEffect(() => {
    if (!open) return
    setup()
    const layer: Layer = { level, seq: ++seq, close: () => closeRef.current() }
    live.push(layer)
    history.pushState({ ...(history.state ?? {}), [KEY]: ++pos }, '')
    return () => {
      const i = live.indexOf(layer)
      if (i >= 0) live.splice(i, 1)
    }
  }, [open, level])
}
