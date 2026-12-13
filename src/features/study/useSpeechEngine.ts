import { useCallback, useEffect, useRef, useState } from 'react'
import { useLatest } from '@/hooks/useLatest'
import { createOcean, type Ocean } from '@/services/oceanSound'
import type { ListenEngine, Phase, QueueItem, Step } from './listenPlan'

/* =========================================================================
 * Phát bằng giọng đọc của trình duyệt (Web Speech API) — dùng khi chưa có file
 * âm thanh tạo sẵn. Tiếng sóng phát trực tiếp bằng Web Audio. Màn hình được giữ
 * sáng khi đang phát vì nhiều điện thoại ngừng đọc khi khoá màn hình.
 * ========================================================================= */

export function pickVoices() {
  const all = 'speechSynthesis' in window ? window.speechSynthesis.getVoices() : []
  const by = (lang: string) => all.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang))
  const pick = (vs: SpeechSynthesisVoice[]) => vs.find((v) => v.localService) ?? vs[0]
  return { ja: pick(by('ja')), vi: pick(by('vi')), loaded: all.length > 0 }
}

export type Voices = ReturnType<typeof pickVoices>

/** Danh sách giọng đọc của máy (nạp không đồng bộ) */
export function useVoices(enabled: boolean): Voices {
  const [voices, setVoices] = useState(pickVoices)
  useEffect(() => {
    if (!enabled || !('speechSynthesis' in window)) return
    const update = () => setVoices(pickVoices())
    window.speechSynthesis.addEventListener('voiceschanged', update)
    update()
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update)
  }, [enabled])
  return voices
}

export function useSpeechEngine(
  enabled: boolean,
  queue: QueueItem[],
  stepsOf: (item: QueueItem) => Step[],
  voices: Voices,
  rate: number,
  waves: { on: boolean; volume: number },
): ListenEngine {
  const canSpeak = 'speechSynthesis' in window
  const [idx, setIdx] = useState(0)
  const [playing, setPlaying] = useState(canSpeak)
  const [phase, setPhase] = useState<Phase>('prompt')
  const done = idx >= queue.length
  const active = enabled && canSpeak

  /** Mỗi lần chạy có một mã riêng; đổi mã = huỷ mọi bước đang chờ của lần chạy cũ */
  const run = useRef(0)
  const ocean = useRef<Ocean | null>(null)
  const timer = useRef<number | undefined>(undefined)
  /** Giữ tham chiếu tới câu đang đọc (Chrome có lỗi bỏ sự kiện onend nếu câu bị thu gom) */
  const utter = useRef<SpeechSynthesisUtterance | null>(null)
  /**
   * Kịch bản và giọng đọc được đọc qua ref: câu ví dụ / giọng đọc nạp xong giữa chừng chỉ áp dụng
   * cho các bước sau, không làm đọc lại từ đang phát.
   */
  const stepsRef = useLatest(stepsOf)
  const voicesRef = useLatest(voices)
  const queueRef = useLatest(queue)

  const halt = useCallback(() => {
    run.current++
    window.clearTimeout(timer.current)
    utter.current = null
    if (canSpeak) window.speechSynthesis.cancel()
  }, [canSpeak])

  // Phát các bước của từ hiện tại; tạm dừng thì huỷ, phát tiếp thì đọc lại từ đầu từ đó
  useEffect(() => {
    if (!active || !playing || done) return
    halt()
    const my = run.current
    const synth = window.speechSynthesis
    const steps = () => stepsRef.current(queueRef.current[idx])
    const next = (i: number) => {
      if (run.current !== my) return
      const plan = steps()
      if (i >= plan.length) return setIdx((x) => x + 1)
      const st = plan[i]
      setPhase(st.phase)
      // Sóng nhỏ lại khi đọc; chỉ dâng lại ở các khoảng nghỉ dài (lúc tự nhớ, chuyển từ)
      ocean.current?.duck('say' in st || st.wait < 1000)
      if ('wait' in st) {
        timer.current = window.setTimeout(() => next(i + 1), st.wait)
        return
      }
      const u = new SpeechSynthesisUtterance(st.say)
      u.lang = st.lang === 'ja' ? 'ja-JP' : 'vi-VN'
      const v = st.lang === 'ja' ? voicesRef.current.ja : voicesRef.current.vi
      try {
        if (v) u.voice = v
      } catch {
        /* giọng không hợp lệ → dùng giọng mặc định theo u.lang */
      }
      u.rate = st.lang === 'ja' ? rate * st.speed : st.speed
      let finished = false
      const finish = () => {
        if (finished) return
        finished = true
        window.clearTimeout(timer.current)
        next(i + 1)
      }
      u.onend = finish
      u.onerror = finish
      utter.current = u
      // Phòng khi trình duyệt không báo đọc xong
      timer.current = window.setTimeout(finish, 3000 + (st.say.length * 350) / (u.rate || 1))
      synth.speak(u)
    }
    // Chờ một nhịp sau cancel(): một số trình duyệt bỏ qua câu được đọc ngay sau khi huỷ
    timer.current = window.setTimeout(() => next(0), 80)
    return halt
  }, [active, playing, done, idx, rate, halt, stepsRef, queueRef, voicesRef])

  useEffect(() => halt, [halt])

  // Nhạc nền sóng biển: chạy cùng lúc phát, tắt dần khi tạm dừng / hết lượt
  const oceanOn = active && waves.on && playing && !done
  useEffect(() => {
    if (oceanOn && !ocean.current) ocean.current = createOcean()
    ocean.current?.setVolume(oceanOn ? waves.volume : 0)
    if (!oceanOn) ocean.current?.duck(false)
  }, [oceanOn, waves.volume])
  useEffect(
    () => () => {
      ocean.current?.close()
      ocean.current = null
    },
    [],
  )

  // Giữ màn hình sáng khi đang phát (khoá màn hình thì giọng đọc thường bị dừng)
  useEffect(() => {
    if (!active || !playing || done || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let alive = true
    const acquire = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (alive) lock = l
          else l.release().catch(() => {})
        })
        .catch(() => {})
    }
    acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', acquire)
      lock?.release().catch(() => {})
    }
  }, [active, playing, done])

  const go = useCallback(
    (d: number) => {
      halt()
      setPhase('prompt')
      setIdx((i) => Math.max(0, Math.min(queueRef.current.length, i + d)))
    },
    [halt, queueRef],
  )

  return {
    status: canSpeak ? 'ready' : 'unavailable',
    progress: 1,
    idx,
    phase,
    playing: active && playing,
    done,
    setPlaying,
    go,
  }
}
