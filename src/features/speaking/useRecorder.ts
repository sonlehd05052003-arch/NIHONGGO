import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Bấm mic: vừa nhận dạng giọng nói tiếng Nhật (Web Speech API, tốt nhất trên Chrome / Edge)
 * vừa thu âm (MediaRecorder) để nghe lại giọng mình. Bấm lần nữa để dừng.
 */

interface SRAlternative {
  transcript: string
}
interface SREvent {
  results: ArrayLike<ArrayLike<SRAlternative> & { isFinal: boolean }>
}
interface SR {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  onresult: ((e: SREvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type SRCtor = new () => SR

const getSR = (): SRCtor | undefined => {
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export const canRecognize = () => typeof window !== 'undefined' && !!getSR()

export type RecState = 'idle' | 'listening' | 'done' | 'error'

export function useRecorder(onResult: (alternatives: string[]) => void) {
  const [state, setState] = useState<RecState>('idle')
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [level, setLevel] = useState(0)
  const srRef = useRef<SR | null>(null)
  const recRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const altsRef = useRef<string[]>([])
  const rafRef = useRef(0)
  const ctxRef = useRef<AudioContext | null>(null)
  const cbRef = useRef(onResult)
  cbRef.current = onResult
  const urlRef = useRef<string | null>(null)

  const cleanupStream = () => {
    cancelAnimationFrame(rafRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    void ctxRef.current?.close().catch(() => {})
    ctxRef.current = null
    setLevel(0)
  }

  const stop = useCallback(() => {
    srRef.current?.stop()
    if (recRef.current?.state === 'recording') recRef.current.stop()
  }, [])

  const reset = useCallback(() => {
    srRef.current?.abort()
    srRef.current = null
    if (recRef.current?.state === 'recording') recRef.current.stop()
    cleanupStream()
    setState('idle')
    setInterim('')
    setError('')
  }, [])

  const start = useCallback(async () => {
    setError('')
    setInterim('')
    altsRef.current = []
    const Ctor = getSR()
    // Thu âm để nghe lại (không bắt buộc: lỗi thì vẫn chấm được)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      if (typeof MediaRecorder !== 'undefined') {
        const chunks: Blob[] = []
        const rec = new MediaRecorder(stream)
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
        rec.onstop = () => {
          if (chunks.length) {
            if (urlRef.current) URL.revokeObjectURL(urlRef.current)
            urlRef.current = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType }))
            setAudioUrl(urlRef.current)
          }
          cleanupStream()
        }
        rec.start()
        recRef.current = rec
      }
      // Thanh sóng âm nhỏ cạnh nút mic
      try {
        const ctx = new AudioContext()
        ctxRef.current = ctx
        const an = ctx.createAnalyser()
        an.fftSize = 256
        ctx.createMediaStreamSource(stream).connect(an)
        const buf = new Uint8Array(an.fftSize)
        const tick = () => {
          an.getByteTimeDomainData(buf)
          let peak = 0
          for (const v of buf) peak = Math.max(peak, Math.abs(v - 128))
          setLevel(Math.min(1, peak / 64))
          rafRef.current = requestAnimationFrame(tick)
        }
        tick()
      } catch {
        /* không có AudioContext */
      }
    } catch {
      if (!Ctor) {
        setError('Không mở được micro. Hãy cho phép app dùng micro trong trình duyệt.')
        setState('error')
        return
      }
    }
    if (!Ctor) {
      setState('listening')
      return
    }
    const sr = new Ctor()
    sr.lang = 'ja-JP'
    sr.interimResults = true
    sr.continuous = false
    sr.maxAlternatives = 5
    sr.onresult = (e) => {
      let text = ''
      const finals: string[] = []
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i]
        text += r[0]?.transcript ?? ''
        if (r.isFinal) for (let k = 0; k < r.length; k++) finals.push(r[k].transcript)
      }
      setInterim(text)
      if (finals.length) altsRef.current = [text, ...finals.filter((f) => f !== text)]
    }
    sr.onerror = (e) => {
      if (e.error === 'no-speech') setError('Chưa nghe thấy gì. Bấm mic rồi nói to, rõ hơn nhé.')
      else if (e.error === 'not-allowed' || e.error === 'service-not-allowed')
        setError('Trình duyệt chưa cho dùng micro. Bấm biểu tượng ổ khoá cạnh địa chỉ web để cho phép.')
      else if (e.error === 'network') setError('Cần mạng để chấm giọng nói. Kiểm tra kết nối rồi thử lại.')
      else if (e.error !== 'aborted') setError('Không nhận được giọng nói. Thử lại nhé.')
    }
    sr.onend = () => {
      srRef.current = null
      if (recRef.current?.state === 'recording') recRef.current.stop()
      const alts = altsRef.current
      if (alts.length) {
        setState('done')
        cbRef.current(alts)
      } else setState((s) => (s === 'listening' ? 'error' : s))
    }
    srRef.current = sr
    try {
      sr.start()
      setState('listening')
    } catch {
      setError('Không bật được nhận dạng giọng nói.')
      setState('error')
    }
  }, [])

  /** Không có nhận dạng: dừng thu âm thủ công */
  const stopManual = useCallback(() => {
    if (recRef.current?.state === 'recording') recRef.current.stop()
    setState('done')
  }, [])

  useEffect(
    () => () => {
      srRef.current?.abort()
      if (recRef.current?.state === 'recording') recRef.current.stop()
      cleanupStream()
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    },
    [],
  )

  const clearAudio = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
    setAudioUrl(null)
  }, [])

  return { state, interim, error, audioUrl, level, start, stop: canRecognize() ? stop : stopManual, reset, clearAudio }
}
