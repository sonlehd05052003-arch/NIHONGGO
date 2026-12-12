/** Cài đặt chế độ Ôn bằng tai (lưu ở localStorage 'nihongo_listen_settings') */
export interface ListenSettings {
  /** jp-vi: nghe từ → tự nhớ nghĩa; vi-jp: nghe nghĩa → tự nói từ tiếng Nhật */
  direction: 'jp-vi' | 'vi-jp'
  /** Khoảng dừng để nhớ (giây) */
  pause: number
  /** Đọc câu ví dụ sau mỗi từ */
  example: boolean
  /** Tốc độ đọc tiếng Nhật */
  rate: number
}

export const DEFAULT_LISTEN: ListenSettings = { direction: 'jp-vi', pause: 3, example: true, rate: 0.9 }
