import { useCallback, useEffect, useRef, useState } from 'react'
import { useLatest } from '@/hooks/useLatest'
import type { ListenEngine, Phase, QueueItem, Step } from './listenPlan'
import { jaWord } from './listenPlan'
import { renderSession, type AudioManifest, type Rendered } from './listenRender'

/* =========================================================================
 * Phát bằng file âm thanh tạo sẵn: cả lượt được ghép thành một file rồi phát
 * bằng một thẻ <audio> → nghe được khi khoá màn hình, điều khiển được từ màn
 * hình khoá / tai nghe (Media Session). Từ đang phát được suy ra từ vị trí phát.
 * ========================================================================= */

/** Tốc độ đã chọn (0.7 / 0.9 / 1.1) → tốc độ phát file (file được đọc ở tốc độ thường) */
const playbackRateOf = (rate: number) => Math.round((rate / 0.9) * 100) / 100

/** Vị trí phát → từ thứ mấy, đang ở giai đoạn nào */
function locate(r: Rendered, t: number): { idx: number; phase: Phase } {
  const segs = r.segments
  let lo = 0
  let hi = segs.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (segs[mid].start <= t) lo = mid
    else hi = mid - 1
  }
  const seg = segs[lo]
  let phase: Phase = seg.marks[0]?.phase ?? 'prompt'
  for (const m of seg.marks) if (m.t <= t) phase = m.phase
  return { idx: lo, phase }
}

export function useFileEngine(
  enabled: boolean,
  queue: QueueItem[],
  stepsOf: (item: QueueItem) => Step[],
  manifest: AudioManifest | null,
  rate: number,
  waves: { on: boolean; volume: number },
  /** Ghép thất bại (mất mạng…) → chuyển sang giọng đọc của trình duyệt */
  onFail: (err: unknown) => void,
): ListenEngine {
  const [rendered, setRendered] = useState<Rendered | null>(null)
  const [progress, setProgress] = useState(0)
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('prompt')
  const [playing, setPlayingState] = useState(false)
  const [done, setDone] = useState(false)
  const audio = useRef<HTMLAudioElement | null>(null)
  /** Phát ngay khi file sẵn sàng (lần đầu) / tiếp tục sau khi ghép lại vì đổi tiếng sóng */
  const resume = useRef<{ at: number; play: boolean }>({ at: 0, play: true })
  const stepsRef = useLatest(stepsOf)
  const failRef = useLatest(onFail)

  const wavesLevel = waves.on ? waves.volume : 0
  /** Đổi âm lượng sóng liên tục (kéo thanh trượt) → chỉ ghép lại khi đã dừng tay */
  const [wavesApplied, setWavesApplied] = useState(wavesLevel)
  useEffect(() => {
    const t = window.setTimeout(() => setWavesApplied(wavesLevel), rendered ? 500 : 0)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wavesLevel])

  // Ghép file (lần đầu và mỗi khi đổi tiếng sóng)
  useEffect(() => {
    if (!enabled || !manifest) return
    const ctrl = new AbortController()
    setProgress(0)
    renderSession(queue, (it) => stepsRef.current(it), manifest, {
      waves: wavesApplied,
      onProgress: setProgress,
      signal: ctrl.signal,
    })
      .then((r) => {
        if (ctrl.signal.aborted) return URL.revokeObjectURL(r.url)
        const a = audio.current
        if (a && !a.paused) resume.current = { at: a.currentTime, play: true }
        else if (a && a.src) resume.current = { at: a.currentTime, play: false }
        setRendered((old) => {
          if (old) URL.revokeObjectURL(old.url)
          return r
        })
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) failRef.current(e)
      })
    return () => ctrl.abort()
  }, [enabled, manifest, queue, wavesApplied, stepsRef, failRef])

  // Thẻ <audio> dùng suốt lượt
  useEffect(() => {
    if (!enabled) return
    const a = new Audio()
    a.preload = 'auto'
    audio.current = a
    return () => {
      a.pause()
      a.removeAttribute('src')
      a.load()
      audio.current = null
    }
  }, [enabled])

  useEffect(
    () => () => {
      setRendered((old) => {
        if (old) URL.revokeObjectURL(old.url)
        return null
      })
    },
    [],
  )

  // Nạp file mới vào thẻ <audio>, giữ vị trí đang nghe
  useEffect(() => {
    const a = audio.current
    if (!a || !rendered) return
    const { at, play } = resume.current
    a.src = rendered.url
    a.playbackRate = playbackRateOf(rate)
    const onMeta = () => {
      a.currentTime = Math.min(at, rendered.duration)
      a.playbackRate = playbackRateOf(rate)
      if (play) a.play().catch(() => setPlayingState(false))
    }
    a.addEventListener('loadedmetadata', onMeta, { once: true })
    return () => a.removeEventListener('loadedmetadata', onMeta)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rendered])

  useEffect(() => {
    if (audio.current) audio.current.playbackRate = playbackRateOf(rate)
  }, [rate])

  // Theo dõi vị trí phát → từ / giai đoạn hiện tại
  useEffect(() => {
    const a = audio.current
    if (!a || !rendered) return
    let raf = 0
    const sync = () => {
      const loc = locate(rendered, a.currentTime)
      setIdx(loc.idx)
      setPhase(loc.phase)
    }
    // Khi đang xem: cập nhật mượt theo khung hình; khoá màn hình thì timeupdate là đủ
    const tick = () => {
      sync()
      raf = requestAnimationFrame(tick)
    }
    const onPlay = () => {
      setPlayingState(true)
      setDone(false)
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(tick)
    }
    const onPause = () => {
      setPlayingState(false)
      cancelAnimationFrame(raf)
      sync()
    }
    const onEnded = () => {
      setPlayingState(false)
      cancelAnimationFrame(raf)
      setDone(true)
    }
    a.addEventListener('play', onPlay)
    a.addEventListener('pause', onPause)
    a.addEventListener('ended', onEnded)
    a.addEventListener('timeupdate', sync)
    a.addEventListener('seeked', sync)
    if (!a.paused) onPlay()
    return () => {
      cancelAnimationFrame(raf)
      a.removeEventListener('play', onPlay)
      a.removeEventListener('pause', onPause)
      a.removeEventListener('ended', onEnded)
      a.removeEventListener('timeupdate', sync)
      a.removeEventListener('seeked', sync)
    }
  }, [rendered])

  const setPlaying = useCallback((p: boolean | ((p: boolean) => boolean)) => {
    const a = audio.current
    if (!a || !a.src) return
    const want = typeof p === 'function' ? p(!a.paused) : p
    if (want) a.play().catch(() => {})
    else a.pause()
  }, [])

  const go = useCallback(
    (d: number) => {
      const a = audio.current
      if (!a || !rendered) return
      const cur = locate(rendered, a.currentTime).idx
      const target = cur + d
      if (target >= rendered.segments.length) {
        a.pause()
        setDone(true)
        return
      }
      a.currentTime = rendered.segments[Math.max(0, target)].start
    },
    [rendered],
  )

  // Điều khiển từ màn hình khoá / tai nghe / thông báo
  useEffect(() => {
    const ms = navigator.mediaSession
    if (!enabled || !rendered || !ms) return
    const set = (action: MediaSessionAction, fn: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, fn)
      } catch {
        /* trình duyệt không hỗ trợ thao tác này */
      }
    }
    set('play', () => setPlaying(true))
    set('pause', () => setPlaying(false))
    set('previoustrack', () => go(-1))
    set('nexttrack', () => go(1))
    set('seekto', (e) => {
      if (audio.current && e.seekTime != null) audio.current.currentTime = e.seekTime
    })
    return () => {
      for (const a of ['play', 'pause', 'previoustrack', 'nexttrack', 'seekto'] as MediaSessionAction[]) set(a, null)
    }
  }, [enabled, rendered, setPlaying, go])

  // Tên từ đang nghe trên màn hình khoá
  const item = queue[Math.min(idx, queue.length - 1)]
  useEffect(() => {
    const ms = navigator.mediaSession
    if (!enabled || !rendered || !ms || !item || typeof MediaMetadata === 'undefined') return
    const w = item.w
    ms.metadata = new MediaMetadata({
      title: w.kanji ? `${w.kanji} (${jaWord(w)})` : jaWord(w),
      artist: w.meaningVi,
      album: `Ôn bằng tai · từ ${idx + 1}/${queue.length}`,
      artwork: [{ src: `${import.meta.env.BASE_URL}favicon.svg`, sizes: '512x512', type: 'image/svg+xml' }],
    })
  }, [enabled, rendered, item, idx, queue.length])

  useEffect(() => {
    const ms = navigator.mediaSession
    if (!enabled || !ms) return
    ms.playbackState = playing ? 'playing' : rendered ? 'paused' : 'none'
    const a = audio.current
    if (a && rendered && ms.setPositionState)
      try {
        ms.setPositionState({ duration: rendered.duration, position: Math.min(a.currentTime, rendered.duration), playbackRate: a.playbackRate })
      } catch {
        /* bỏ qua */
      }
  }, [enabled, playing, rendered, idx])

  useEffect(
    () => () => {
      if (navigator.mediaSession) {
        navigator.mediaSession.metadata = null
        navigator.mediaSession.playbackState = 'none'
      }
    },
    [],
  )

  return {
    status: !enabled ? 'unavailable' : rendered ? 'ready' : 'loading',
    progress,
    idx: done ? queue.length : idx,
    phase,
    playing,
    done,
    setPlaying,
    go,
  }
}
