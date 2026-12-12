import { loadOceanBytes } from '@/services/oceanSound'
import type { ClipKind, Phase, QueueItem, Step } from './listenPlan'

/* =========================================================================
 * Ghép cả lượt Ôn bằng tai thành MỘT file âm thanh (WAV) ngay trên máy:
 * các đoạn giọng đọc tạo sẵn + khoảng dừng + tiếng sóng biển (tự nhỏ lại khi có giọng).
 * Điện thoại chỉ việc phát một file như nghe nhạc → khoá màn hình vẫn nghe tiếp,
 * điều khiển được từ màn hình khoá / tai nghe.
 * Từng từ được giải mã rồi ghép ngay (không giữ mọi đoạn đã giải mã) để đỡ tốn bộ nhớ.
 * ========================================================================= */

/** 22,05 kHz mono: đủ cho giọng nói + tiếng sóng, file nhẹ bằng 1/4 so với 44,1 kHz stereo */
const SR = 22050
/** Tiếng sóng: mức khi đang đọc / khi nghỉ, và thời gian chuyển giữa hai mức */
const DUCKED = 0.35
const DUCK_TAU = 0.3
/** Khoảng nghỉ ngắn hơn mức này (giữa hai lần đọc) vẫn giữ sóng nhỏ */
const LONG_WAIT_MS = 1000
const WAVES_GAIN = 0.7

export type AudioManifest = Record<string, string>

let manifestPromise: Promise<AudioManifest> | null = null
/** Danh sách từ đã có file âm thanh (src/data/audio.json, tải lười) */
export const loadAudioManifest = () =>
  (manifestPromise ??= import('@/data/audio.json').then((m) => m.default as AudioManifest).catch(() => ({})))

export const clipUrl = (id: string, kind: ClipKind, ver: string) =>
  `${import.meta.env.BASE_URL}audio/${id}.${kind}.mp3?v=${ver}`

export const canRender = () =>
  typeof window !== 'undefined' &&
  !!(window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: unknown }).webkitOfflineAudioContext)

/** Mốc thời gian (giây) của một từ trong file */
export interface Segment {
  start: number
  end: number
  /** Thời điểm bắt đầu từng giai đoạn, tăng dần */
  marks: { t: number; phase: Phase }[]
}

export interface Rendered {
  url: string
  segments: Segment[]
  duration: number
}

/** Dữ liệu mp3 đã tải (nén, nhẹ) — giữ lại để ghép lại nhanh khi đổi tiếng sóng */
const bytesCache = new Map<string, Promise<ArrayBuffer>>()
const fetchBytes = (url: string) => {
  let p = bytesCache.get(url)
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Không tải được ${url} (HTTP ${r.status})`)
      return r.arrayBuffer()
    })
    p.catch(() => bytesCache.delete(url))
    bytesCache.set(url, p)
  }
  return p
}

let decoder: BaseAudioContext | null = null
/** Giải mã về mono SR (decodeAudioData tự đổi tần số lấy mẫu theo context) */
async function decodeMono(bytes: ArrayBuffer): Promise<Float32Array> {
  if (!decoder) {
    const OAC: typeof OfflineAudioContext =
      window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext
    decoder = new OAC(1, 1, SR)
  }
  const buf = await decoder.decodeAudioData(bytes.slice(0))
  if (buf.numberOfChannels === 1) return buf.getChannelData(0)
  const a = buf.getChannelData(0)
  const b = buf.getChannelData(1)
  const out = new Float32Array(a.length)
  for (let i = 0; i < a.length; i++) out[i] = (a[i] + b[i]) / 2
  return out
}

let oceanPcm: Promise<Float32Array> | null = null
const loadOceanPcm = () => {
  oceanPcm ??= loadOceanBytes().then(decodeMono)
  oceanPcm.catch(() => (oceanPcm = null))
  return oceanPcm
}

function wavHeader(samples: number): ArrayBuffer {
  const h = new DataView(new ArrayBuffer(44))
  const str = (o: number, s: string) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  h.setUint32(4, 36 + samples * 2, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  h.setUint32(16, 16, true)
  h.setUint16(20, 1, true) // PCM
  h.setUint16(22, 1, true) // mono
  h.setUint32(24, SR, true)
  h.setUint32(28, SR * 2, true)
  h.setUint16(32, 2, true)
  h.setUint16(34, 16, true)
  str(36, 'data')
  h.setUint32(40, samples * 2, true)
  return h.buffer
}

/**
 * Ghép cả lượt. `steps(item)`: kịch bản của từng từ; `waves`: âm lượng sóng 0..1 (0 = tắt).
 * `signal`: huỷ giữa chừng (đổi tiếng sóng liên tục, thoát lượt…).
 */
export async function renderSession(
  queue: QueueItem[],
  steps: (item: QueueItem) => Step[],
  manifest: AudioManifest,
  opts: { waves: number; onProgress?: (p: number) => void; signal?: AbortSignal },
): Promise<Rendered> {
  const ocean = opts.waves > 0 ? await loadOceanPcm() : null
  const parts: BlobPart[] = []
  const segments: Segment[] = []
  let pos = 0 // số mẫu đã ghi
  let oceanPos = ocean ? Math.floor(Math.random() * ocean.length) : 0
  let env = DUCKED
  const k = 1 / (DUCK_TAU * SR)
  const wavesGain = opts.waves * WAVES_GAIN

  // Tải trước vài từ phía sau trong lúc ghép từ hiện tại
  const urlsOf = (it: QueueItem) =>
    steps(it).flatMap((s) => ('clip' in s ? [clipUrl(it.w.id, s.clip, manifest[it.w.id])] : []))
  const prefetch = (i: number) => queue[i] && urlsOf(queue[i]).forEach((u) => void fetchBytes(u).catch(() => {}))
  for (let i = 0; i < 4; i++) prefetch(i)

  for (let qi = 0; qi < queue.length; qi++) {
    if (opts.signal?.aborted) throw new DOMException('aborted', 'AbortError')
    prefetch(qi + 4)
    const item = queue[qi]
    const plan = steps(item)
    const ver = manifest[item.w.id]
    const pcm = await Promise.all(
      plan.map((s) => ('clip' in s ? fetchBytes(clipUrl(item.w.id, s.clip, ver)).then(decodeMono) : Promise.resolve(null))),
    )
    const lens = plan.map((s, i) => ('clip' in s ? pcm[i]!.length : Math.round((s.wait / 1000) * SR)))
    const total = lens.reduce((a, b) => a + b, 0)
    const out = new Int16Array(total)
    const seg: Segment = { start: pos / SR, end: (pos + total) / SR, marks: [] }
    let o = 0
    plan.forEach((s, i) => {
      if (!seg.marks.length || seg.marks[seg.marks.length - 1].phase !== s.phase) seg.marks.push({ t: (pos + o) / SR, phase: s.phase })
      const voice = pcm[i]
      const target = 'clip' in s || s.wait < LONG_WAIT_MS ? DUCKED : 1
      for (let j = 0; j < lens[i]; j++) {
        let v = voice ? voice[j] : 0
        if (ocean) {
          env += (target - env) * k
          v += ocean[oceanPos] * env * wavesGain
          if (++oceanPos >= ocean.length) oceanPos = 0
        }
        // Giới hạn mềm để chỗ giọng + sóng cộng lại không bị rè
        if (v > 0.9) v = 0.9 + 0.1 * Math.tanh((v - 0.9) / 0.1)
        else if (v < -0.9) v = -0.9 - 0.1 * Math.tanh((-v - 0.9) / 0.1)
        out[o + j] = Math.max(-32768, Math.min(32767, Math.round(v * 32767)))
      }
      o += lens[i]
    })
    parts.push(out)
    segments.push(seg)
    pos += total
    opts.onProgress?.((qi + 1) / queue.length)
    // Nhường luồng chính để giao diện không bị đứng
    await new Promise((r) => setTimeout(r, 0))
  }

  const blob = new Blob([wavHeader(pos), ...parts], { type: 'audio/wav' })
  return { url: URL.createObjectURL(blob), segments, duration: pos / SR }
}
