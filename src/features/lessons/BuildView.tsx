import React, { useEffect, useMemo } from 'react'
import { CheckCircle2, XCircle, Volume2, RotateCcw, ArrowRight, Puzzle, Delete } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Ruby } from '@/components/ui/Ruby'
import { useSessionState } from '@/hooks/useSessionState'
import { useProgress } from '@/hooks/useProgress'
import { useFeedbackReveal } from '@/hooks/useFeedbackReveal'
import { rubySpeech } from '@/services/lessons'
import { checkOrder, makeTiles, shuffleTiles, type Tile } from '@/services/sentenceBuild'
import { sfx } from '@/services/sound'
import { speakSentence } from '@/services/vocabularyService'

export interface BuildItem {
  /** Câu tiếng Nhật có furigana — đáp án */
  jp: string
  /** Nghĩa tiếng Việt — đề bài */
  vi: string
  /** Các cách viết khác cũng đúng (không furigana), vd. đổi chỗ trạng từ chỉ thời gian */
  acceptJp?: string[]
}

interface Answer {
  ok: boolean
  /** Câu người học đã ghép */
  got: string
}

const rubyPlainText = (s: string) => s.replace(/\{([^|}]+)\|[^}]+\}/g, '$1')
const NO_TILES: Tile[] = []

/** Bước "Ghép câu": xếp các cụm từ thành câu tiếng Nhật đúng trật tự — cầu nối giữa học từ và tự viết câu */
export const BuildView: React.FC<{ lessonId: string; items: BuildItem[] }> = ({ lessonId, items }) => {
  const { progress, setBuildScore, addXp } = useProgress()
  const k = `nihongo_bd_${lessonId}_${items.length}`

  const tiles = useMemo(() => items.map((it) => makeTiles(it.jp)), [items])
  const valid = (q: number[]) =>
    Array.isArray(q) &&
    q.every((i) => Number.isInteger(i) && i >= 0 && i < items.length) &&
    new Set(q).size === q.length
  const [queue, setQueue] = useSessionState<number[]>(`${k}_queue`, () => items.map((_, i) => i), valid)
  const validPos = (p: number) =>
    Number.isInteger(p) && p >= 0 && p <= queue.length
  const [pos, setPos] = useSessionState<number>(`${k}_pos`, 0, validPos)
  const done = pos >= queue.length
  const idx = queue[pos]
  const item = items[idx]
  const itemTiles: Tile[] = (idx !== undefined && tiles[idx]) || NO_TILES

  /** Thứ tự thẻ trong khay (mã thẻ), xáo một lần cho mỗi câu */
  const validPool = (p: number[] | null) =>
    p === null ||
    (Array.isArray(p) &&
      p.every((id) => Number.isInteger(id) && id >= 0 && id < itemTiles.length) &&
      new Set(p).size === p.length &&
      p.length === itemTiles.length)
  const [pool, setPool] = useSessionState<number[] | null>(`${k}_pool`, null, validPool)
  /** Các thẻ đã chọn theo thứ tự */
  const validChosen = (ids: number[]) =>
    Array.isArray(ids) &&
    ids.every((id) => Number.isInteger(id) && id >= 0 && id < itemTiles.length) &&
    new Set(ids).size === ids.length
  const [chosen, setChosen] = useSessionState<number[]>(`${k}_chosen`, [], validChosen)
  const validAnswers = (value: Record<number, Answer>) =>
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.entries(value).every(([key, answer]) => {
      const i = Number(key)
      return (
        Number.isInteger(i) &&
        i >= 0 &&
        i < items.length &&
        !!answer &&
        typeof answer === 'object' &&
        typeof answer.ok === 'boolean' &&
        typeof answer.got === 'string'
      )
    })
  const [answers, setAnswers] = useSessionState<Record<number, Answer>>(`${k}_answers`, {}, validAnswers)
  const best = progress.building?.[lessonId]

  const answer = idx !== undefined ? answers[idx] : undefined
  const { feedbackRef, nextRef } = useFeedbackReveal(!!answer)

  // Xáo thẻ khi sang câu mới
  useEffect(() => {
    if (done || !itemTiles.length) return
    const ok = pool && pool.length === itemTiles.length && pool.every((id) => id < itemTiles.length)
    if (!ok) setPool(shuffleTiles(itemTiles).map((t) => t.id))
  }, [pos, done, itemTiles, pool, setPool])

  const order = pool && pool.length === itemTiles.length ? pool : itemTiles.map((t) => t.id)
  const remaining = order.filter((id) => !chosen.includes(id))

  const pick = (id: number) => {
    if (answer || chosen.includes(id)) return
    sfx.tap()
    setChosen([...chosen, id])
  }
  const unpick = (id: number) => {
    if (answer) return
    setChosen(chosen.filter((c) => c !== id))
  }

  const check = () => {
    if (!item || answer || remaining.length) return
    const picked = chosen.map((id) => itemTiles[id])
    const ok = checkOrder(picked, [rubyPlainText(item.jp), ...(item.acceptJp ?? [])])
    setAnswers((a) => ({ ...a, [idx]: { ok, got: picked.map((t) => t.plain).join('') } }))
    if (ok) {
      sfx.correct(1)
      addXp(2)
    } else sfx.wrong()
    speakSentence(rubySpeech(item.jp), 0.85)
  }

  const start = (only?: number[]) => {
    setQueue(only ?? items.map((_, i) => i))
    setPos(0)
    setPool(null)
    setChosen([])
    setAnswers({})
  }

  const next = () => {
    const nextPos = pos + 1
    setPos(nextPos)
    setPool(null)
    setChosen([])
    if (nextPos >= queue.length) {
      const correct = queue.filter((i) => answers[i]?.ok).length
      if (queue.length === items.length) setBuildScore(lessonId, correct / queue.length)
      if (correct === queue.length) window.setTimeout(() => sfx.complete(), 250)
    }
  }

  // Phím tắt: số 1–9 chọn thẻ trong khay, Backspace bỏ thẻ cuối, Enter kiểm tra / câu tiếp
  useEffect(() => {
    if (done) return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        if (answer) next()
        else check()
      } else if (e.key === 'Backspace' && !answer && chosen.length) {
        e.preventDefault()
        setChosen(chosen.slice(0, -1))
      } else if (/^[1-9]$/.test(e.key) && !answer) {
        const id = remaining[Number(e.key) - 1]
        if (id !== undefined) pick(id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const header =
    best !== undefined ? (
      <div className="wr-top">
        <span />
        <span className="reading-best">Tốt nhất: {Math.round(best * 100)}%</span>
      </div>
    ) : null

  if (!items.length) return <p className="ld-hint">Bài này chưa có câu để ghép.</p>

  if (done) {
    const correct = queue.filter((i) => answers[i]?.ok).length
    const wrong = queue.filter((i) => !answers[i]?.ok)
    return (
      <div className="writing">
        {header}
        <div className={`wr-result ${correct === queue.length ? 'perfect' : ''}`}>
          <Puzzle size={28} />
          <h3>
            Ghép đúng {correct}/{queue.length} câu{correct === queue.length ? ' — xuất sắc! 🎉' : ''}
          </h3>
          <div className="wr-result-actions">
            {wrong.length > 0 && (
              <Button icon={<RotateCcw size={16} />} onClick={() => start(wrong)}>
                Làm lại {wrong.length} câu sai
              </Button>
            )}
            <Button variant="outline" icon={<RotateCcw size={16} />} onClick={() => start()}>
              Làm lại từ đầu
            </Button>
          </div>
        </div>
        {wrong.length > 0 && (
          <div className="wr-review">
            <h4>Xem lại câu sai</h4>
            {wrong.map((i) => (
              <div key={i} className="wr-review-item">
                <p className="wr-answer-vi">{items[i].vi}</p>
                <p className="wr-yours" lang="ja">
                  Bạn ghép: {answers[i]?.got || '—'}
                </p>
                <p className="wr-ans">
                  Đáp án: <Ruby text={items[i].jp} />
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="writing">
      {header}

      <div className="wr-progress">
        <span>
          Câu {pos + 1}/{queue.length}
        </span>
        <span className="wr-bar">
          <span style={{ width: `${(pos / queue.length) * 100}%` }} />
        </span>
      </div>

      <div className="wr-card">
        <span className="wr-dir vj">Ghép thành câu tiếng Nhật</span>
        <p className="wr-prompt">{item.vi}</p>

        <div
          className={`bd-slot ${answer ? (answer.ok ? 'correct' : 'wrong') : ''}`}
          aria-label="Câu đang ghép"
          lang="ja"
        >
          {chosen.length === 0 && <span className="bd-placeholder">Bấm thẻ bên dưới để ghép câu…</span>}
          {chosen.map((id) => (
            <button
              key={id}
              type="button"
              className="bd-tile placed"
              onClick={() => unpick(id)}
              disabled={!!answer}
              title={answer ? undefined : 'Bỏ thẻ này'}
            >
              <Ruby text={itemTiles[id].ruby} />
            </button>
          ))}
        </div>

        {!answer && (
          <div className="bd-pool" lang="ja">
            {order.map((id) => {
              const used = chosen.includes(id)
              const n = remaining.indexOf(id)
              return (
                <button
                  key={id}
                  type="button"
                  className={`bd-tile ${used ? 'used' : ''}`}
                  onClick={() => pick(id)}
                  disabled={used}
                  aria-label={used ? undefined : `${n + 1}: ${itemTiles[id].plain}`}
                >
                  {!used && n < 9 && <span className="bd-key">{n + 1}</span>}
                  <Ruby text={itemTiles[id].ruby} />
                </button>
              )
            })}
          </div>
        )}

        {!answer && (
          <div className="wr-actions">
            <button
              type="button"
              className="ad-link bd-clear"
              onClick={() => setChosen([])}
              disabled={!chosen.length}
            >
              <Delete size={14} /> Xoá hết
            </button>
            <Button onClick={check} disabled={remaining.length > 0}>
              Kiểm tra
            </Button>
          </div>
        )}

        {answer && (
          <div ref={feedbackRef} className={`wr-feedback ${answer.ok ? 'ok' : 'bad'}`} role="status">
            <p className="wr-verdict">
              {answer.ok ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
              {answer.ok ? 'Chính xác!' : 'Chưa đúng thứ tự'}
            </p>
            <div className="wr-answer">
              <span className="wr-label">{answer.ok ? 'Câu hoàn chỉnh' : 'Đáp án'}</span>
              <div className="wr-answer-jp" lang="ja">
                <Ruby text={item.jp} />
                <button
                  type="button"
                  className="icon-btn sm"
                  onClick={() => speakSentence(rubySpeech(item.jp), 0.85)}
                  title="Nghe câu"
                >
                  <Volume2 size={16} />
                </button>
              </div>
            </div>
            <div className="wr-actions">
              <Button ref={nextRef} icon={<ArrowRight size={16} />} onClick={next}>
                {pos + 1 >= queue.length ? 'Xem kết quả' : <>Câu tiếp <span className="kbd-hint">(Enter)</span></>}
              </Button>
            </div>
          </div>
        )}
      </div>

      <p className="reading-help">
        Mẹo: trong câu tiếng Nhật, động từ / です luôn đứng cuối; trợ từ (は, を, に…) đi ngay sau từ nó đánh dấu.
        Phím tắt: số 1–9 chọn thẻ, Backspace bỏ thẻ cuối, Enter kiểm tra.
      </p>
    </div>
  )
}
