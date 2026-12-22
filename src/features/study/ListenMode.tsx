import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Play, Pause, SkipBack, SkipForward, Star, Eye, EyeOff, Headphones, RotateCcw, ListChecks, AlertTriangle, Waves, Lock } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Mascot } from '@/components/mascot/Mascot'
import { Ruby } from '@/components/ui/Ruby'
import { useContent } from '@/hooks/useContent'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useProgress } from '@/hooks/useProgress'
import { rubySpeech } from '@/services/lessons'
import { OCEAN_CREDIT } from '@/services/oceanSound'
import type { VocabularyItem } from '@/types'
import { SessionHeader } from './shared'
import { isFromControl } from './keys'
import { DEFAULT_LISTEN, type ListenSettings } from './listenSettings'
import { PHASE_ORDER, buildQueue, buildSteps, exampleOf, jaWord, type Phase, type QueueItem } from './listenPlan'
import { canRender, loadAudioManifest, type AudioManifest } from './listenRender'
import { useSpeechEngine, useVoices } from './useSpeechEngine'
import { useFileEngine } from './useFileEngine'

/* =========================================================================
 * Ôn bằng tai: máy đọc lần lượt từng từ, có khoảng dừng để người học tự nhớ
 * nghĩa (hoặc tự nói từ tiếng Nhật) trước khi nghe đáp án.
 * - Có file âm thanh tạo sẵn cho mọi từ trong lượt (scripts/gen-audio.py): ghép thành một file
 *   rồi phát → nghe được khi khoá màn hình (useFileEngine).
 * - Chưa có: dùng giọng đọc của trình duyệt, phải để màn hình sáng (useSpeechEngine).
 * ========================================================================= */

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

  /** Hàng đợi: cả bộ, rồi các từ yếu được đọc lại lần nữa */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const queue = useMemo(() => buildQueue(deck, get), [deck])

  // Chọn cách phát: đủ file âm thanh cho mọi từ → phát bằng file; không thì giọng đọc của trình duyệt
  const [manifest, setManifest] = useState<AudioManifest | null>(null)
  const [fileFailed, setFileFailed] = useState(false)
  useEffect(() => {
    let alive = true
    loadAudioManifest().then((m) => alive && setManifest(m))
    return () => {
      alive = false
    }
  }, [])
  const decided = manifest !== null && content !== null
  const useFiles = decided && !fileFailed && canRender() && queue.every((q) => manifest[q.w.id])

  const voices = useVoices(decided && !useFiles)
  const hasVi = useFiles || !!voices.vi
  const stepsOf = useCallback(
    (it: QueueItem) => {
      const ex = exampleOf(it.w, content)
      return buildSteps(it.w, ex, ex ? rubySpeech(ex.jp) : '', settings, hasVi)
    },
    [content, settings, hasVi],
  )
  const onFileFail = useCallback((e: unknown) => {
    console.warn('Không ghép được file âm thanh, chuyển sang giọng đọc của trình duyệt:', e)
    setFileFailed(true)
  }, [])

  const fileEngine = useFileEngine(useFiles, queue, stepsOf, useFiles ? manifest : null, settings.rate, waves, onFileFail)
  const speechEngine = useSpeechEngine(decided && !useFiles, queue, stepsOf, voices, settings.rate, waves)
  const engine = useFiles ? fileEngine : speechEngine
  const { idx, phase, playing, done, setPlaying, go } = engine
  const preparing = !decided || (useFiles && engine.status === 'loading')

  const item = queue[Math.min(idx, queue.length - 1)]
  const word = item?.w
  const example = useMemo(() => (word ? exampleOf(word, content) : undefined), [word, content])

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
  }, [done, go, onExit, toggleStar, word, setHideText, setWaves, setPlaying])

  if (done) {
    const starred = deck.filter((w) => get(w.id).starred)
    return (
      <Card glass hoverEffect={false} className="result-card">
        <Mascot mood="happy" size={104} className="result-mascot" />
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
  const reached = (p: Phase) => PHASE_ORDER.indexOf(phase) >= PHASE_ORDER.indexOf(p)
  // Chỉ hiện đáp án khi máy đã đọc tới, để khoảng dừng vẫn là lúc tự nhớ
  const showJp = jpFirst || reached('answer')
  const showVi = !jpFirst || reached('answer')
  const isStarred = !!get(word.id).starred

  return (
    <>
      <SessionHeader title="Ôn bằng tai" current={idx} total={queue.length} onExit={onExit} />

      {preparing ? null : useFiles ? (
        <p className="ls-mode">
          <Lock size={14} /> Có thể khoá màn hình: âm thanh vẫn phát tiếp, điều khiển được từ màn hình khoá và tai nghe.
        </p>
      ) : engine.status === 'unavailable' ? (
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

      <div className={`ls-stage phase-${phase}`} onClick={() => !preparing && setPlaying((p) => !p)}>
        {item.again && !preparing && <span className="ls-again">Nghe lại</span>}
        {preparing ? (
          <div className="ls-blind">
            <Headphones size={64} />
            <span>Đang chuẩn bị âm thanh… {useFiles ? `${Math.round(engine.progress * 100)}%` : ''}</span>
            {useFiles && (
              <div className="ls-prep-track">
                <div className="ls-prep-fill" style={{ width: `${engine.progress * 100}%` }} />
              </div>
            )}
          </div>
        ) : hideText ? (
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
        <button className="ls-play" onClick={() => setPlaying((p) => !p)} disabled={preparing || engine.status === 'unavailable'} title={playing ? 'Tạm dừng (Space)' : 'Phát (Space)'}>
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
        Gặp từ chưa nhớ thì bấm ☆ để gắn sao: từ gắn sao được đọc lại ở cuối lượt và có thể ôn riêng.{' '}
        {useFiles
          ? 'Đeo tai nghe, khoá màn hình và nhắm mắt nghe.'
          : 'Màn hình được giữ sáng khi đang phát, cứ để máy đó, đeo tai nghe và nhắm mắt nghe.'}
      </p>
    </>
  )
}
