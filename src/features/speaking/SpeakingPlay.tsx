import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Mic, Play, Square, Volume2, RotateCcw, ExternalLink } from 'lucide-react'
import type { SpeakingLine, SpeakingVideo } from '@/types'
import { Ruby } from '@/components/ui/Ruby'
import { Mascot } from '@/components/mascot/Mascot'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { bumpToday, lineKey, loadVideo, readProgress, saveProgress, scoreTone, type SpeakingProgress } from './data'
import { loadYouTube, ytWatch, YT_PLAYING, type YTPlayer } from './youtube'
import { scoreSpeech, type ScoreResult } from './score'
import { canRecognize, useRecorder } from './useRecorder'

interface Prefs {
  mode: 'watch' | 'speak'
  autoStop: boolean
  furi: boolean
  hide: boolean
  rate: number
}
const DEFAULT_PREFS: Prefs = { mode: 'speak', autoStop: true, furi: true, hide: false, rate: 1 }
/** Tự dừng bật: chấm xong đạt từ mức này thì tự phát câu tiếp sau AUTO_NEXT_MS */
const AUTO_NEXT_MIN = 60
const AUTO_NEXT_MS = 2200

const Toggle: React.FC<{ on: boolean; onChange: (v: boolean) => void; label: string; short?: string }> = ({ on, onChange, label, short }) => (
  <button type="button" role="switch" aria-checked={on} className="spk-toggle" onClick={() => onChange(!on)}>
    <span className={`spk-tog ${on ? 'on' : ''}`} aria-hidden="true" />
    <span className={short ? 'spk-long' : undefined}>{label}</span>
    {short && <span className="spk-short">{short}</span>}
  </button>
)

const feedback = (s: number) =>
  s >= 90
    ? { text: 'Tuyệt vời! Nói rất rõ', mood: 'happy' as const }
    : s >= 75
      ? { text: 'Tốt lắm! Chỉ vài chỗ chưa rõ', mood: 'happy' as const }
      : s >= 50
        ? { text: 'Khá rồi, nói lại chỗ đỏ nhé', mood: 'think' as const }
        : { text: 'Máy chưa nghe rõ, thử lại nhé', mood: 'oops' as const }

const initials = (name: string) => (name.trim()[0] ?? '?').toUpperCase()

export const SpeakingPlay: React.FC<{ videoId: string; onBack: () => void }> = ({ videoId, onBack }) => {
  const [video, setVideo] = useState<SpeakingVideo | null | undefined>(undefined)
  const [prefs, setPrefs] = useLocalStorage<Prefs>('nihongo_speaking_prefs', DEFAULT_PREFS)
  const p = { ...DEFAULT_PREFS, ...prefs }
  const setPref = <K extends keyof Prefs>(k: K, v: Prefs[K]) => setPrefs((old) => ({ ...DEFAULT_PREFS, ...old, [k]: v }))

  const [progress, setProgress] = useState<SpeakingProgress>(readProgress)
  const saved = progress[videoId]
  const [ci, setCi] = useState(saved?.conv ?? 0)
  const [li, setLi] = useState(saved?.line ?? 0)
  /** Vai người học nói ('' = nói cả hai vai) */
  const [role, setRole] = useState('')
  const [result, setResult] = useState<ScoreResult | null>(null)
  const [ytState, setYtState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [playing, setPlaying] = useState(false)
  /** Đã bấm Bắt đầu (hoặc đã phát / nói câu nào) trong hội thoại này */
  const [started, setStarted] = useState(false)
  /** Bấm "Ở lại câu này": không tự sang câu tiếp */
  const [hold, setHold] = useState(false)

  useEffect(() => {
    let alive = true
    loadVideo(videoId).then((v) => alive && setVideo(v))
    return () => {
      alive = false
    }
  }, [videoId])

  const conv = video?.conversations[Math.min(ci, (video?.conversations.length ?? 1) - 1)]
  const line: SpeakingLine | undefined = conv?.lines[Math.min(li, conv.lines.length - 1)]
  const speakMode = p.mode === 'speak'

  // Lưu chỗ đang luyện
  useEffect(() => {
    if (!video) return
    setProgress((old) => {
      const cur = old[videoId] ?? { best: {}, conv: 0, line: 0, at: 0 }
      if (cur.conv === ci && cur.line === li && cur.at) return old
      const next = { ...old, [videoId]: { ...cur, conv: ci, line: li, at: Date.now() } }
      saveProgress(next)
      return next
    })
  }, [video, videoId, ci, li])

  /* ---------------- Trình phát YouTube ---------------- */
  const hostRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YTPlayer | null>(null)
  /** Dừng khi tới mốc này (giây) */
  const stopAtRef = useRef<number | null>(null)
  /** Đang phát một câu lẻ (Nghe lại / tự dừng) → hết câu thì xử lý đóng vai */
  const lineModeRef = useRef(false)
  const st = useRef({ video, ci, li, role, speakMode, autoStop: p.autoStop })
  st.current = { video, ci, li, role, speakMode, autoStop: p.autoStop }

  const hasVideo = !!video
  useEffect(() => {
    if (!hasVideo || !hostRef.current) return
    let player: YTPlayer | null = null
    let dead = false
    const startAt = Math.floor(st.current.video?.conversations[st.current.ci]?.s ?? 0)
    const el = document.createElement('div')
    hostRef.current.appendChild(el)
    loadYouTube()
      .then((YT) => {
        if (dead) return
        player = new YT.Player(el, {
          videoId,
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, cc_load_policy: 0, start: startAt },
          events: {
            onReady: () => {
              if (dead) return
              playerRef.current = player
              setYtState('ready')
            },
            onStateChange: (e) => setPlaying(e.data === YT_PLAYING),
            onError: () => setYtState('error'),
          },
        })
      })
      .catch(() => !dead && setYtState('error'))
    return () => {
      dead = true
      playerRef.current = null
      try {
        player?.destroy()
      } catch {
        /* bỏ qua */
      }
      el.remove()
    }
  }, [hasVideo, videoId])

  useEffect(() => {
    if (ytState === 'ready') playerRef.current?.setPlaybackRate(p.rate)
  }, [ytState, p.rate])

  /** Phát câu i của hội thoại hiện tại; stop = tự dừng ở cuối câu */
  const playLine = useCallback((i: number, stop: boolean) => {
    const pl = playerRef.current
    const c = st.current.video?.conversations[st.current.ci]
    const l = c?.lines[i]
    if (!pl || !c || !l) return
    setStarted(true)
    setLi(i)
    stopAtRef.current = stop ? l.e : c.e
    lineModeRef.current = stop
    pl.seekTo(Math.max(0, l.s - 0.05), true)
    pl.playVideo()
  }, [])

  /** Hết một câu khi đang đóng vai: vai kia thì phát tiếp, tới vai mình thì dừng chờ */
  const afterLine = useCallback(() => {
    const { video: v, ci: c, li: i, role: r } = st.current
    const lines = v?.conversations[c]?.lines
    if (!r || !lines) return
    const next = i + 1
    if (next >= lines.length) return
    if (lines[next].spk === r) setLi(next)
    else playLine(next, true)
  }, [playLine])

  useEffect(() => {
    if (ytState !== 'ready') return
    const id = window.setInterval(() => {
      const pl = playerRef.current
      const { video: v, ci: c } = st.current
      const cv = v?.conversations[c]
      if (!pl || !cv) return
      if (pl.getPlayerState() !== YT_PLAYING) return
      const t = pl.getCurrentTime()
      if (stopAtRef.current != null && t >= stopAtRef.current - 0.04) {
        stopAtRef.current = null
        pl.pauseVideo()
        if (lineModeRef.current) {
          lineModeRef.current = false
          afterLine()
        }
        return
      }
      // Theo dõi câu đang phát (bấm phát trực tiếp trên YouTube cũng theo được)
      if (!lineModeRef.current) {
        const idx = cv.lines.findIndex((l, k) => t >= l.s - 0.1 && t < (cv.lines[k + 1]?.s ?? l.e + 0.6))
        if (idx >= 0 && idx !== st.current.li) {
          setLi(idx)
          setResult(null)
        }
        if (idx < 0 && (t < cv.s - 1 || t > cv.e + 1) && stopAtRef.current == null) {
          const other = v!.conversations.findIndex((x) => t >= x.s - 0.2 && t <= x.e + 0.5)
          if (other >= 0 && other !== c) {
            setCi(other)
            setLi(0)
            setResult(null)
          }
        }
      }
    }, 80)
    return () => window.clearInterval(id)
  }, [ytState, afterLine])

  const pause = () => {
    stopAtRef.current = null
    lineModeRef.current = false
    playerRef.current?.pauseVideo()
  }

  /* ---------------- Chọn hội thoại / câu ---------------- */
  const recorder = useRecorder((alts) => {
    const { video: v, ci: c, li: i } = st.current
    const l = v?.conversations[c]?.lines[i]
    if (!l) return
    const r = scoreSpeech(l.jp, alts)
    setHold(false)
    setResult(r)
    bumpToday()
    setProgress((old) => {
      const cur = old[videoId] ?? { best: {}, conv: c, line: i, at: Date.now() }
      const k = lineKey(c, i)
      const next = { ...old, [videoId]: { ...cur, best: { ...cur.best, [k]: Math.max(cur.best[k] ?? 0, r.score) }, at: Date.now() } }
      saveProgress(next)
      return next
    })
  })

  const resetLine = () => {
    setResult(null)
    recorder.reset()
    recorder.clearAudio()
  }

  const selectConv = (i: number) => {
    if (!video) return
    pause()
    setCi(i)
    setLi(0)
    setStarted(false)
    resetLine()
    const pl = playerRef.current
    const c = video.conversations[i]
    if (pl && c) {
      pl.seekTo(c.s, true)
      pl.pauseVideo()
    }
  }

  const selectLine = (i: number) => {
    resetLine()
    st.current.li = i
    if (!speakMode) {
      playLine(i, false)
      return
    }
    // Đóng vai: câu của mình thì không phát, chờ mình nói
    if (role && conv?.lines[i]?.spk === role) {
      pause()
      setLi(i)
      return
    }
    playLine(i, true)
  }

  const goNext = () => {
    if (!video || !conv) return
    resetLine()
    if (li + 1 < conv.lines.length) {
      const n = li + 1
      st.current.li = n
      if (role && conv.lines[n].spk === role) {
        pause()
        setLi(n)
      } else playLine(n, p.autoStop || !!role)
    } else if (ci + 1 < video.conversations.length) selectConv(ci + 1)
  }

  const replay = () => {
    resetLine()
    playLine(li, true)
  }

  /** Bắt đầu: video đọc câu hiện tại rồi dừng chờ mình nói (đóng vai mà tới lượt mình thì nói luôn) */
  const begin = () => {
    setStarted(true)
    if (role && line?.spk === role) return
    replay()
  }

  const mic = () => {
    if (recorder.state === 'listening') {
      recorder.stop()
      return
    }
    setStarted(true)
    pause()
    setResult(null)
    recorder.clearAudio()
    void recorder.start()
  }

  const playMine = () => {
    if (!recorder.audioUrl) return
    pause()
    void new Audio(recorder.audioUrl).play().catch(() => {})
  }

  // Đổi vai thì về đầu hội thoại
  const chooseRole = (r: string) => {
    setRole(r)
    resetLine()
    pause()
    setLi(0)
  }

  // Phím tắt: Space = mic (chưa bắt đầu thì Bắt đầu), → = câu tiếp, R = nghe lại
  const keys = useRef({ mic, goNext, replay, begin, started })
  keys.current = { mic, goNext, replay, begin, started }
  useEffect(() => {
    if (!speakMode) return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space' && tag !== 'BUTTON') {
        e.preventDefault()
        if (keys.current.started) keys.current.mic()
        else keys.current.begin()
      } else if (e.key === 'ArrowRight') keys.current.goNext()
      else if (e.key === 'r' || e.key === 'R') keys.current.replay()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [speakMode])

  // Giống luồng shadowing: câu phát xong tự dừng → mình nói → chấm điểm → tự phát câu tiếp
  const autoNext = !!result && speakMode && p.autoStop && !hold && result.score >= AUTO_NEXT_MIN
  useEffect(() => {
    if (!autoNext) return
    const t = window.setTimeout(() => keys.current.goNext(), AUTO_NEXT_MS)
    return () => window.clearTimeout(t)
  }, [autoNext, result])

  // Cuộn chip hội thoại đang chọn / câu đang luyện vào giữa
  const chipsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = chipsRef.current?.querySelector<HTMLElement>('.on')
    if (el && chipsRef.current) chipsRef.current.scrollTo({ left: el.offsetLeft - chipsRef.current.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' })
  }, [ci, video])

  // Cuộn danh sách lời thoại (chỉ khung danh sách, không cuộn cả trang) tới câu đang phát
  const linesRef = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const box = linesRef.current
    const el = box?.querySelector<HTMLElement>('.spk-ln.cur')
    if (!box || !el || box.scrollHeight <= box.clientHeight) return
    const top = el.offsetTop
    if (top < box.scrollTop || top + el.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTo({ top: top - box.clientHeight / 3, behavior: 'smooth' })
  }, [li, ci, video])

  const best = progress[videoId]?.best ?? {}
  const convDone = useMemo(
    () => video?.conversations.map((c, i) => c.lines.every((_, k) => best[lineKey(i, k)] != null)) ?? [],
    [video, best],
  )

  if (video === undefined)
    return (
      <div className="spk-page">
        <p className="spk-empty">Đang tải video…</p>
      </div>
    )
  if (!video || !conv || !line)
    return (
      <div className="spk-page">
        <button type="button" className="spk-iconb" onClick={onBack} aria-label="Về danh sách">
          <ArrowLeft size={22} />
        </button>
        <p className="spk-empty">Không tìm thấy video này.</p>
      </div>
    )

  const roleName = (k: string) => conv.roles[k] ?? k
  const doneInConv = conv.lines.filter((_, k) => best[lineKey(ci, k)] != null).length
  const myTurn = !!role && line.spk === role
  const hideText = speakMode && p.hide && !result
  const fb = result && feedback(result.score)
  const bad = result?.chunks.filter((c) => c.state === 'bad') ?? []
  const roles = Object.keys(conv.roles)
  const srOk = canRecognize()

  return (
    <div className={`spk-page spk-play ${p.furi ? '' : 'spk-nofuri'}`}>
      <header className="spk-top spk-play-top">
        <button type="button" className="spk-iconb" onClick={onBack} aria-label="Về danh sách">
          <ArrowLeft size={22} />
        </button>
        <div className="spk-grow">
          <div className="spk-crumb">
            Luyện nói / Hội thoại {video.level}
          </div>
          <h1 className="spk-h1 spk-title">{video.title}</h1>
        </div>
        <div className="spk-seg" role="tablist" aria-label="Chế độ">
          <button type="button" role="tab" aria-selected={!speakMode} className={!speakMode ? 'on' : ''} onClick={() => setPref('mode', 'watch')}>
            <Play size={16} fill="currentColor" aria-hidden="true" /> Xem
          </button>
          <button type="button" role="tab" aria-selected={speakMode} className={speakMode ? 'on' : ''} onClick={() => setPref('mode', 'speak')}>
            <Mic size={16} aria-hidden="true" /> Luyện nói
          </button>
        </div>
      </header>

      <div className="spk-layout">
        <div className="spk-main">
          <div className="spk-convs" ref={chipsRef} role="tablist" aria-label="Hội thoại">
            {video.conversations.map((c, i) => (
              <button
                key={c.n}
                type="button"
                role="tab"
                aria-selected={i === ci}
                className={`spk-chip ${i === ci ? 'on' : ''} ${convDone[i] ? 'done' : ''}`}
                onClick={() => selectConv(i)}
              >
                {convDone[i] && <Check size={14} strokeWidth={3.4} aria-hidden="true" />}
                {c.n}. {c.title}
              </button>
            ))}
          </div>

          {/* Điện thoại: chọn hội thoại bằng ô thả xuống thay cho dải chip cuộn ngang */}
          <label className="spk-convsel">
            <span className="spk-lab">Hội thoại</span>
            <select value={ci} onChange={(e) => selectConv(Number(e.target.value))}>
              {video.conversations.map((c, i) => (
                <option key={c.n} value={i}>
                  {convDone[i] ? '✓ ' : ''}
                  {c.n}. {c.title}
                </option>
              ))}
            </select>
            <ChevronDown size={18} aria-hidden="true" />
          </label>

          <div className="spk-video">
            <div ref={hostRef} className="spk-video-host" />
            {ytState === 'loading' && <div className="spk-video-msg">Đang tải video…</div>}
            {ytState === 'error' && (
              <div className="spk-video-msg">
                Không phát được video trong app.
                <a href={ytWatch(video.id, conv.s)} target="_blank" rel="noreferrer">
                  Mở trên YouTube <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
            )}
          </div>

          {speakMode ? (
            <section className="spk-card spk-practice">
              <div className="spk-ctrls">
                <Toggle on={p.autoStop} onChange={(v) => setPref('autoStop', v)} label="Tự dừng sau mỗi câu" short="Tự dừng" />
                <Toggle on={p.furi} onChange={(v) => setPref('furi', v)} label="Furigana" />
                <Toggle on={p.hide} onChange={(v) => setPref('hide', v)} label="Ẩn chữ (nghe rồi nói)" short="Ẩn chữ" />
                <div className="spk-rate" role="group" aria-label="Tốc độ">
                  {[0.75, 1].map((r) => (
                    <button key={r} type="button" className={p.rate === r ? 'on' : ''} aria-pressed={p.rate === r} onClick={() => setPref('rate', r)}>
                      {r}×
                    </button>
                  ))}
                </div>
              </div>

              <div className="spk-line">
                <div className="spk-lab">
                  Câu {li + 1}/{conv.lines.length} · {roleName(line.spk)}
                  {myTurn && <span className="spk-turn">Lượt của bạn</span>}
                </div>
                <div className={`spk-jp ${hideText ? 'spk-blur' : ''}`} aria-hidden={hideText || undefined}>
                  <Ruby text={line.jp} />
                </div>
                <div className={`spk-vi ${hideText ? 'spk-blur' : ''}`}>{line.vi}</div>
                {hideText && <div className="spk-hint">Chữ đang ẩn: nghe câu mẫu rồi nói theo, nói xong sẽ hiện.</div>}
              </div>

              {!started ? (
                <div className="spk-begin">
                  <button type="button" className="spk-btn red spk-start" onClick={begin} disabled={ytState !== 'ready' && !myTurn}>
                    <Play size={20} fill="currentColor" aria-hidden="true" /> Bắt đầu
                  </button>
                  <p className="spk-hint">
                    {p.autoStop
                      ? 'Video đọc từng câu rồi dừng chờ bạn nói. Nói xong Tama chấm điểm rồi tự phát câu tiếp.'
                      : 'Video phát liền cả hội thoại, bạn bấm mic để nói theo bất cứ lúc nào.'}
                  </p>
                </div>
              ) : (
              <>
              <div className="spk-actions">
                <button type="button" className="spk-btn ghost spk-act" onClick={replay} disabled={ytState !== 'ready'} aria-label="Nghe lại câu">
                  <Volume2 size={18} aria-hidden="true" />
                  <span>Nghe lại câu</span>
                </button>
                <button
                  type="button"
                  className={`spk-rec ${recorder.state === 'listening' ? 'on' : ''}`}
                  onClick={mic}
                  aria-label={recorder.state === 'listening' ? 'Dừng nói' : 'Bấm để nói'}
                  style={{ '--lvl': recorder.level } as React.CSSProperties}
                >
                  {recorder.state === 'listening' ? <Square size={24} fill="currentColor" /> : <Mic size={28} strokeWidth={2.4} />}
                </button>
                <button type="button" className="spk-btn ghost spk-act" onClick={playMine} disabled={!recorder.audioUrl} aria-label="Nghe giọng mình">
                  <Play size={18} fill="currentColor" aria-hidden="true" />
                  <span>Nghe giọng mình</span>
                </button>
              </div>
              <div className="spk-hint" aria-live="polite">
                {recorder.state === 'listening'
                  ? recorder.interim
                    ? <span lang="ja">{recorder.interim}</span>
                    : 'Đang nghe… đọc to câu trên'
                  : recorder.error ||
                    (srOk
                      ? myTurn
                        ? 'Đến lượt bạn: bấm mic rồi đọc câu trên'
                        : 'Bấm mic rồi đọc to · bấm lần nữa để dừng'
                      : 'Trình duyệt này chưa chấm được giọng nói (dùng Chrome hoặc Edge). Bạn vẫn thu âm và nghe lại được.')}
              </div>
              </>
              )}

              {result && fb && (
                <div className="spk-result">
                  <div className={`spk-ring spk-tone-${scoreTone(result.score)}`} style={{ '--p': result.score } as React.CSSProperties}>
                    <span>{result.score}</span>
                  </div>
                  <div className="spk-result-body">
                    <div className="spk-result-head">
                      <Mascot mood={fb.mood} size={40} still />
                      <b className={`spk-tone-${scoreTone(result.score)}`}>{fb.text}</b>
                    </div>
                    <div className="spk-words" lang="ja">
                      {result.chunks.map((c, i) => (
                        <span key={i} className={`spk-w ${c.state}`}>
                          <span className="f">{c.rt ?? ''}</span>
                          {c.base}
                        </span>
                      ))}
                    </div>
                    <div className="spk-heard">
                      Máy nghe được: <span lang="ja">{result.heard || '…'}</span>
                      {bad.length > 0 && result.score < 100 && (
                        <>
                          {' '}
                          · chưa rõ:{' '}
                          <b lang="ja">
                            {bad
                              .slice(0, 3)
                              .map((c) => (c.rt ? `${c.base}(${c.rt})` : c.base))
                              .join('、')}
                          </b>
                          . Nghe lại câu mẫu rồi nói chậm, rõ từng âm.
                        </>
                      )}
                    </div>
                  </div>
                  <div className="spk-result-act">
                    <button type="button" className="spk-btn ghost" onClick={mic}>
                      <RotateCcw size={16} aria-hidden="true" /> Nói lại
                    </button>
                    <button type="button" className={`spk-btn red ${autoNext ? 'spk-counting' : ''}`} onClick={goNext} style={{ '--auto-ms': `${AUTO_NEXT_MS}ms` } as React.CSSProperties}>
                      Câu tiếp <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                  {autoNext && (
                    <div className="spk-autonext">
                      Tự phát câu tiếp…{' '}
                      <button type="button" className="spk-link" onClick={() => setHold(true)}>
                        Ở lại câu này
                      </button>
                    </div>
                  )}
                </div>
              )}
              {started && !result && recorder.state !== 'listening' && (
                <div className="spk-skip">
                  <button type="button" className="spk-link" onClick={goNext}>
                    Bỏ qua câu này <ArrowRight size={14} aria-hidden="true" />
                  </button>
                  <span className="spk-keys">Phím tắt: Space = mic · R = nghe lại · → = câu tiếp</span>
                </div>
              )}
            </section>
          ) : (
            <section className="spk-card spk-watch">
              <div className="spk-ctrls">
                <button type="button" className="spk-btn red" onClick={() => (playing ? pause() : playLine(li, false))} disabled={ytState !== 'ready'}>
                  {playing ? <Square size={16} fill="currentColor" aria-hidden="true" /> : <Play size={16} fill="currentColor" aria-hidden="true" />}
                  {playing ? 'Dừng' : li > 0 ? 'Phát tiếp' : 'Phát hội thoại'}
                </button>
                <Toggle on={p.furi} onChange={(v) => setPref('furi', v)} label="Furigana" />
                <div className="spk-rate" role="group" aria-label="Tốc độ">
                  {[0.75, 1].map((r) => (
                    <button key={r} type="button" className={p.rate === r ? 'on' : ''} aria-pressed={p.rate === r} onClick={() => setPref('rate', r)}>
                      {r}×
                    </button>
                  ))}
                </div>
              </div>
              <p className="spk-hint">Xem cả hội thoại, lời thoại bên cạnh chạy theo video. Bấm câu nào để nghe câu đó. Sẵn sàng thì chuyển sang Luyện nói.</p>
            </section>
          )}
        </div>

        <aside className="spk-card spk-side">
          <div className="spk-side-head">
            <h2 className="spk-h3">Lời thoại · {conv.title}</h2>
            <span className="spk-tag green">
              {doneInConv}/{conv.lines.length} câu
            </span>
          </div>
          <div className="spk-bar green">
            <i style={{ width: `${(doneInConv / conv.lines.length) * 100}%` }} />
          </div>
          <ol className="spk-lines" ref={linesRef}>
            {conv.lines.map((l, k) => {
              const sc = best[lineKey(ci, k)]
              const cur = k === li
              const roleIdx = roles.indexOf(l.spk)
              return (
                <li key={k}>
                  <button
                    type="button"
                    className={`spk-ln ${cur ? 'cur' : ''} ${sc != null ? 'done' : ''}`}
                    onClick={() => selectLine(k)}
                    aria-current={cur || undefined}
                  >
                    <span className="spk-ln-hd">
                      <span className={`spk-who r${roleIdx % 3}`} aria-hidden="true">
                        {initials(roleName(l.spk))}
                      </span>
                      #{k + 1} · {roleName(l.spk)}
                      {role === l.spk && <span className="spk-me">bạn</span>}
                      {cur && speakMode ? (
                        <span className="spk-sc now">đang luyện</span>
                      ) : sc != null ? (
                        <span className={`spk-sc ${scoreTone(sc)}`}>{sc}</span>
                      ) : null}
                    </span>
                    <span className="spk-ln-jp">
                      <Ruby text={l.jp} />
                    </span>
                    <span className="spk-ln-vi">{l.vi}</span>
                  </button>
                </li>
              )
            })}
          </ol>
          {speakMode && roles.length > 1 && (
            <div className="spk-roles">
              <div className="spk-lab">Đóng vai</div>
              <div className="spk-roles-row">
                <button type="button" className={`spk-chip ${!role ? 'on' : ''}`} onClick={() => chooseRole('')}>
                  Nói cả hai vai
                </button>
                {roles.map((r) => (
                  <button key={r} type="button" className={`spk-chip ${role === r ? 'on' : ''}`} onClick={() => chooseRole(r)}>
                    Tôi là {roleName(r)}
                  </button>
                ))}
              </div>
              <div className="spk-muted spk-small">
                {role
                  ? `Video tự đọc vai ${roles.filter((r) => r !== role).map(roleName).join(', ')}, đến lượt ${roleName(role)} thì dừng chờ bạn nói.`
                  : 'Chọn một vai: video đọc vai kia, đến lượt bạn thì dừng chờ bạn nói.'}
              </div>
            </div>
          )}
          <a className="spk-yt-link" href={ytWatch(video.id, conv.s)} target="_blank" rel="noreferrer">
            Xem trên YouTube · Nhật Ngữ 365 <ExternalLink size={13} aria-hidden="true" />
          </a>
        </aside>
      </div>
    </div>
  )
}
