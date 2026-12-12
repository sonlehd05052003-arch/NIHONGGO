import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Play, Pause, SkipBack, SkipForward, Star, Eye, EyeOff, Headphones, RotateCcw, ListChecks, AlertTriangle, Waves } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Ruby } from '@/components/ui/Ruby'
import { useContent } from '@/hooks/useContent'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useProgress } from '@/hooks/useProgress'
import { rubySpeech } from '@/services/lessons'
import { createOcean, OCEAN_CREDIT, type Ocean } from '@/services/oceanSound'
import type { VocabularyItem, WordProgress } from '@/types'
import { SessionHeader } from './shared'
import { isFromControl } from './keys'
import { DEFAULT_LISTEN, type ListenSettings } from './listenSettings'

/* =========================================================================
 * Ôn bằng tai: máy đọc lần lượt từng từ, có khoảng dừng để người học tự nhớ
 * nghĩa (hoặc tự nói từ tiếng Nhật) trước khi nghe đáp án.
 * Dùng giọng đọc của trình duyệt (Web Speech API). Màn hình được giữ sáng
 * khi đang phát vì nhiều điện thoại ngừng đọc khi khoá màn hình.
 * ========================================================================= */


type Phase = 'prompt' | 'think' | 'answer' | 'example' | 'gap'
type Step = { say: string; lang: 'ja' | 'vi'; rate?: number; phase: Phase } | { wait: number; phase: Phase }

/** Từ hay sai / đã gắn sao: được đọc thêm một lần nữa ở cuối lượt */
const isWeak = (p: WordProgress) => !!p.starred || ((p.wrong ?? 0) > 0 && (p.wrong ?? 0) > (p.correct ?? 0) / 2)

/** Nghĩa để đọc: bỏ phần ghi chú trong ngoặc, đổi ";" / "/" thành dấu phẩy để giọng đọc ngắt nghỉ */
const viSpeech = (s: string) =>
  s
    .replace(/\([^)]*\)/g, '')
    .replace(/\s*[;/]\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()

/** Cách đọc đầu tiên (một số từ có nhiều cách đọc ngăn bởi "、") */
const jaWord = (w: VocabularyItem) => w.kana.split('、')[0]

function pickVoices() {
  const all = 'speechSynthesis' in window ? window.speechSynthesis.getVoices() : []
  const by = (lang: string) => all.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang))
  const pick = (vs: SpeechSynthesisVoice[]) => vs.find((v) => v.localService) ?? vs[0]
  return { ja: pick(by('ja')), vi: pick(by('vi')), loaded: all.length > 0 }
}

export const ListenMode: React.FC<{
  deck: VocabularyItem[]
  onExit: () => void
  onRestart: (deck: VocabularyItem[]) => void
  onQuiz?: (deck: VocabularyItem[]) => void
}> = ({ deck, onExit, onRestart, onQuiz }) => {
  const { get, toggleStar } = useProgress()
  const content = useContent()
  const [settings] = useLocalStorage<ListenSettings>('nihongo_listen_settings', DEFAULT_LISTEN)
  const [hideText, setHideText] = useLocalStorage<boolean>('nihongo_listen_hide', false)
  /** Âm lượng tiếng sóng biển; bật / tắt giữ lại mức đã chỉnh */
  const [waves, setWaves] = useLocalStorage<{ on: boolean; volume: number }>('nihongo_listen_waves', { on: true, volume: 0.5 })
  const canSpeak = 'speechSynthesis' in window

  /** Hàng đợi: cả bộ, rồi các từ yếu được đọc lại lần nữa */
  const queue = useMemo(() => {
    const weak = deck.filter((w) => isWeak(get(w.id)))
    return [...deck.map((w) => ({ w, again: false })), ...weak.map((w) => ({ w, again: true }))]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck])

  const [idx, setIdx] = useState(0)
  const [playing, setPlaying] = useState(canSpeak)
  const [phase, setPhase] = useState<Phase>('prompt')
  const [voices, setVoices] = useState(pickVoices)

  const done = idx >= queue.length
  const item = queue[idx]
  const word = item?.w
  const example = useMemo(
    () => (word ? content?.examples[word.id] ?? (word.example && { jp: word.example.japanese, vi: word.example.vietnamese }) : undefined),
    [word, content],
  )

  // Danh sách giọng đọc được nạp không đồng bộ
  useEffect(() => {
    if (!canSpeak) return
    const update = () => setVoices(pickVoices())
    window.speechSynthesis.addEventListener('voiceschanged', update)
    update()
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update)
  }, [canSpeak])

  const steps = useMemo<Step[]>(() => {
    if (!word) return []
    const r = settings.rate
    const ja: Step[] = [
      { say: jaWord(word), lang: 'ja', rate: r, phase: settings.direction === 'jp-vi' ? 'prompt' : 'answer' },
      { wait: 500, phase: settings.direction === 'jp-vi' ? 'prompt' : 'answer' },
      { say: jaWord(word), lang: 'ja', rate: r * 0.8, phase: settings.direction === 'jp-vi' ? 'prompt' : 'answer' },
    ]
    const vi: Step[] = voices.vi
      ? [{ say: viSpeech(word.meaningVi), lang: 'vi', phase: settings.direction === 'jp-vi' ? 'answer' : 'prompt' }]
      : // Máy không có giọng tiếng Việt: hiện nghĩa trên màn hình một lúc thay cho đọc
        [{ wait: 1800, phase: settings.direction === 'jp-vi' ? 'answer' : 'prompt' }]
    const think: Step = { wait: settings.pause * 1000, phase: 'think' }
    const out: Step[] = settings.direction === 'jp-vi' ? [...ja, think, ...vi] : [...vi, think, ...ja]
    if (settings.example && example) {
      // Câu ví dụ đọc 2 lần (lần sau chậm hơn) rồi mới đọc nghĩa
      const exJp = rubySpeech(example.jp)
      out.push(
        { wait: 700, phase: 'example' },
        { say: exJp, lang: 'ja', rate: r, phase: 'example' },
        { wait: 600, phase: 'example' },
        { say: exJp, lang: 'ja', rate: r * 0.85, phase: 'example' },
      )
      if (voices.vi) out.push({ wait: 400, phase: 'example' }, { say: example.vi, lang: 'vi', phase: 'example' })
      else out.push({ wait: 2000, phase: 'example' })
    }
    out.push({ wait: 1200, phase: 'gap' })
    return out
  }, [word, example, settings, voices.vi])

  /** Mỗi lần chạy có một mã riêng; đổi mã = huỷ mọi bước đang chờ của lần chạy cũ */
  const run = useRef(0)
  const ocean = useRef<Ocean | null>(null)
  const timer = useRef<number | undefined>(undefined)
  /** Giữ tham chiếu tới câu đang đọc (Chrome có lỗi bỏ sự kiện onend nếu câu bị thu gom) */
  const utter = useRef<SpeechSynthesisUtterance | null>(null)

  /**
   * Các bước và giọng đọc được đọc qua ref: câu ví dụ / giọng đọc nạp xong giữa chừng chỉ áp dụng
   * cho các bước sau, không làm đọc lại từ đang phát.
   */
  const stepsRef = useRef(steps)
  stepsRef.current = steps
  const voicesRef = useRef(voices)
  voicesRef.current = voices

  const halt = useCallback(() => {
    run.current++
    window.clearTimeout(timer.current)
    utter.current = null
    if (canSpeak) window.speechSynthesis.cancel()
  }, [canSpeak])

  // Phát các bước của từ hiện tại; tạm dừng thì huỷ, phát tiếp thì đọc lại từ đầu từ đó
  useEffect(() => {
    if (!playing || done || !canSpeak) return
    halt()
    const my = run.current
    const synth = window.speechSynthesis
    const next = (i: number) => {
      if (run.current !== my) return
      const steps = stepsRef.current
      if (i >= steps.length) return setIdx((x) => x + 1)
      const st = steps[i]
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
      u.rate = st.rate ?? 1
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
  }, [playing, done, idx, canSpeak, halt])

  useEffect(() => halt, [halt])

  // Nhạc nền sóng biển: chạy cùng lúc phát, tắt dần khi tạm dừng / hết lượt
  const oceanOn = waves.on && playing && !done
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
    if (!playing || done || !('wakeLock' in navigator)) return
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
  }, [playing, done])

  const go = useCallback(
    (d: number) => {
      halt()
      setPhase('prompt')
      setIdx((i) => Math.max(0, Math.min(queue.length, i + d)))
    },
    [halt, queue.length],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onExit()
      if (done) return
      if ((e.key === ' ' || e.key === 'Enter') && isFromControl(e)) return
      if (e.key === ' ') {
        e.preventDefault()
        setPlaying((p) => !p)
      } else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key.toLowerCase() === 's' && word) toggleStar(word.id)
      else if (e.key.toLowerCase() === 'h') setHideText((h) => !h)
      else if (e.key.toLowerCase() === 'w') setWaves((w) => ({ ...w, on: !w.on }))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done, go, onExit, toggleStar, word, setHideText, setWaves])

  if (done) {
    const starred = deck.filter((w) => get(w.id).starred)
    return (
      <Card glass hoverEffect={false} className="result-card">
        <Headphones size={48} className="ls-done-icon" />
        <h2 className="result-title">Xong lượt ôn bằng tai!</h2>
        <p className="result-score">
          Đã nghe <b className="hl">{deck.length}</b> từ
          {queue.length > deck.length && <> (nghe lại {queue.length - deck.length} từ hay sai / gắn sao)</>}
        </p>
        <p className="ls-done-tip">Kiểm tra nhanh bằng trắc nghiệm để chắc là đã nhớ, kết quả sẽ được lưu vào lịch ôn.</p>
        <div className="result-actions">
          {onQuiz && (
            <Button icon={<ListChecks size={18} />} onClick={() => onQuiz(deck)}>
              Kiểm tra nhanh
            </Button>
          )}
          {starred.length > 0 && starred.length < deck.length && (
            <Button variant="outline" icon={<Star size={18} />} onClick={() => onRestart(starred)}>
              Nghe lại {starred.length} từ gắn sao
            </Button>
          )}
          <Button variant="outline" icon={<RotateCcw size={18} />} onClick={() => onRestart(deck)}>
            Nghe lại cả bộ
          </Button>
          <Button variant="ghost" onClick={onExit}>
            Thoát
          </Button>
        </div>
      </Card>
    )
  }

  const jpFirst = settings.direction === 'jp-vi'
  const order: Phase[] = ['prompt', 'think', 'answer', 'example', 'gap']
  const reached = (p: Phase) => order.indexOf(phase) >= order.indexOf(p)
  // Chỉ hiện đáp án khi máy đã đọc tới, để khoảng dừng vẫn là lúc tự nhớ
  const showJp = jpFirst || reached('answer')
  const showVi = !jpFirst || reached('answer')
  const isStarred = !!get(word.id).starred

  return (
    <>
      <SessionHeader title="Ôn bằng tai" current={idx} total={queue.length} onExit={onExit} />

      {!canSpeak ? (
        <p className="ls-warn">
          <AlertTriangle size={16} /> Trình duyệt này không hỗ trợ đọc thành tiếng.
        </p>
      ) : (
        voices.loaded &&
        (!voices.vi || !voices.ja) && (
          <p className="ls-warn">
            <AlertTriangle size={16} />
            {!voices.ja
              ? 'Máy chưa có giọng đọc tiếng Nhật, phát âm có thể không đúng.'
              : 'Máy chưa có giọng đọc tiếng Việt: nghĩa sẽ chỉ hiện trên màn hình. Cài thêm giọng tiếng Việt trong cài đặt chuyển văn bản thành giọng nói của máy để nghe được nghĩa.'}
          </p>
        )
      )}

      <div className={`ls-stage phase-${phase}`} onClick={() => setPlaying((p) => !p)}>
        {item.again && <span className="ls-again">Nghe lại</span>}
        {hideText ? (
          <div className="ls-blind">
            <Headphones size={64} />
            <span>{phase === 'think' ? (jpFirst ? 'Nghĩa là gì?' : 'Tiếng Nhật nói thế nào?') : 'Đang nghe…'}</span>
          </div>
        ) : (
          <>
            <div className={`ls-jp ${showJp ? '' : 'concealed'}`}>
              {showJp ? word.kanji || jaWord(word) : '？'}
              {showJp && word.kanji && <span className="ls-kana">{jaWord(word)}</span>}
            </div>
            <div className={`ls-vi ${showVi ? '' : 'concealed'}`}>{showVi ? word.meaningVi : '…'}</div>
            {phase === 'think' && <div className="ls-think">{jpFirst ? 'Tự nhớ nghĩa…' : 'Tự nói từ tiếng Nhật…'}</div>}
            {settings.example && example && reached('example') && (
              <div className="ls-example">
                <Ruby text={example.jp} />
                <p>{example.vi}</p>
              </div>
            )}
          </>
        )}
      </div>

      <div className="ls-controls">
        <button className="icon-btn" onClick={() => setHideText((h) => !h)} title={hideText ? 'Hiện chữ (H)' : 'Ẩn chữ, chỉ nghe (H)'}>
          {hideText ? <Eye size={20} /> : <EyeOff size={20} />}
        </button>
        <button className="icon-btn ls-skip" onClick={() => go(-1)} disabled={idx === 0} title="Từ trước (←)">
          <SkipBack size={22} />
        </button>
        <button className="ls-play" onClick={() => setPlaying((p) => !p)} disabled={!canSpeak} title={playing ? 'Tạm dừng (Space)' : 'Phát (Space)'}>
          {playing ? <Pause size={30} /> : <Play size={30} />}
        </button>
        <button className="icon-btn ls-skip" onClick={() => go(1)} title="Từ tiếp (→)">
          <SkipForward size={22} />
        </button>
        <button className={`icon-btn ${isStarred ? 'starred' : ''}`} onClick={() => toggleStar(word.id)} title="Gắn sao từ khó (S)">
          <Star size={20} fill={isStarred ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="ls-ambient">
        <button
          className={`ls-ambient-toggle ${waves.on ? 'on' : ''}`}
          onClick={() => setWaves((w) => ({ ...w, on: !w.on }))}
          title={waves.on ? 'Tắt tiếng sóng biển (W)' : 'Bật tiếng sóng biển (W)'}
        >
          <Waves size={18} /> Sóng biển {waves.on ? 'bật' : 'tắt'}
        </button>
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={waves.volume}
          disabled={!waves.on}
          onChange={(e) => setWaves((w) => ({ ...w, volume: Number(e.target.value) }))}
          aria-label="Âm lượng sóng biển"
        />
        {waves.on && (
          <a className="ls-credit" href={OCEAN_CREDIT.url} target="_blank" rel="noreferrer">
            Tiếng sóng: {OCEAN_CREDIT.author} ({OCEAN_CREDIT.license})
          </a>
        )}
      </div>
      <p className="ls-hint">
        Gặp từ chưa nhớ thì bấm ☆ để gắn sao: từ gắn sao được đọc lại ở cuối lượt và có thể ôn riêng. Màn hình được giữ sáng
        khi đang phát, cứ để máy đó, đeo tai nghe và nhắm mắt nghe.
      </p>
    </>
  )
}
