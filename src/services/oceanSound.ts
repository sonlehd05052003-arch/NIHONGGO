/* =========================================================================
 * Tiếng sóng biển làm nhạc nền khi Ôn bằng tai.
 * Bản ghi thật: "Ocean waves crushing" của Luftrum (CC BY 3.0, Wikimedia Commons),
 * đã nối đuôi vào đầu để lặp liền mạch. Phát bằng Web Audio để vòng lặp không bị hở
 * (thẻ <audio loop> có khoảng lặng ở chỗ nối trên một số trình duyệt).
 * ========================================================================= */

export const OCEAN_CREDIT = {
  title: 'Ocean waves crushing',
  author: 'Luftrum',
  license: 'CC BY 3.0',
  url: 'https://commons.wikimedia.org/wiki/File:Oceanwavescrushing.ogg',
}

export interface Ocean {
  /** Bật / tắt dần (âm lượng 0..1) */
  setVolume: (v: number) => void
  /** Hạ nhỏ khi máy đang đọc để không át giọng */
  duck: (on: boolean) => void
  close: () => void
}

const SRC = `${import.meta.env.BASE_URL}sounds/ocean-waves.mp3`
const FADE_SEC = 0.8
/** Bỏ một chút ở hai đầu: file mp3 có khoảng lặng do bộ mã hoá chèn vào */
const EDGE_SEC = 0.06

/** Dữ liệu tải một lần, dùng lại cho các lượt sau */
let bytes: Promise<ArrayBuffer> | null = null
/** Dữ liệu mp3 tiếng sóng (dùng chung với phần ghép file Ôn bằng tai) */
export const loadOceanBytes = () =>
  (bytes ??= fetch(SRC).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.arrayBuffer()
  }))

export function createOcean(): Ocean | null {
  const AC: typeof AudioContext | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  const ctx = new AC()
  const duckGain = ctx.createGain()
  const master = ctx.createGain()
  master.gain.value = 0
  duckGain.connect(master).connect(ctx.destination)

  let volume = 0
  let closed = false
  let src: AudioBufferSourceNode | null = null

  loadOceanBytes()
    // decodeAudioData "tiêu" buffer được truyền vào → đưa bản sao
    .then((b) => ctx.decodeAudioData(b.slice(0)))
    .then((buf) => {
      if (closed) return
      src = ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      src.loopStart = EDGE_SEC
      src.loopEnd = buf.duration - EDGE_SEC
      src.connect(duckGain)
      // Mỗi lượt bắt đầu ở một đoạn khác nhau của bản ghi
      src.start(0, EDGE_SEC + Math.random() * (buf.duration - 2 * EDGE_SEC))
    })
    .catch(() => {
      bytes = null // lỗi mạng → lần sau thử tải lại
    })

  const ramp = (p: AudioParam, v: number, sec: number) => {
    const t = ctx.currentTime
    p.cancelScheduledValues(t)
    p.setValueAtTime(p.value, t)
    p.linearRampToValueAtTime(v, t + sec)
  }

  return {
    setVolume(v) {
      if (closed) return
      volume = v
      if (v > 0 && ctx.state === 'suspended') ctx.resume().catch(() => {})
      ramp(master.gain, v, FADE_SEC)
      // Tắt hẳn thì tạm ngừng AudioContext cho đỡ tốn pin
      if (v === 0)
        window.setTimeout(() => {
          if (!closed && volume === 0) ctx.suspend().catch(() => {})
        }, FADE_SEC * 1000 + 100)
    },
    duck(on) {
      if (!closed) ramp(duckGain.gain, on ? 0.4 : 1, on ? 0.3 : 1)
    },
    close() {
      closed = true
      ramp(master.gain, 0, 0.3)
      window.setTimeout(() => {
        try {
          src?.stop()
        } catch {
          /* chưa start */
        }
        ctx.close().catch(() => {})
      }, 350)
    },
  }
}
