import React, { useEffect, useMemo } from 'react'
import { Volume2, RotateCcw, ArrowRight, Delete } from 'lucide-react'
import { Mascot } from '@/components/mascot/Mascot'
import { Ruby } from '@/components/ui/Ruby'
import { useSessionState } from '@/hooks/useSessionState'
import { useProgress } from '@/hooks/useProgress'
import { useFeedbackReveal } from '@/hooks/useFeedbackReveal'
import { rubySpeech } from '@/services/lessons'
import { checkOrder, makeTiles, shuffleTiles, type Tile } from '@/services/sentenceBuild'
import { sfx } from '@/services/sound'
import { speakSentence } from '@/services/vocabularyService'
import { WpDiff, WpProgress, WpTip, type WpSquare } from './WritingView'
import './WritePractice.css'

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

  if (!items.length) return <p className="ld-hint">Bài này chưa có câu để ghép.</p>

  const squares: WpSquare[] = queue.map((i, p) => {
    const a = answers[i]
    return { state: !a ? 'todo' : a.ok ? 'ok' : 'bad', cur: !done && p === pos }
  })
  const side = (
    <div className="wpx-aside">
      <WpProgress title="Ghép câu · tiến độ" squares={squares} best={best} />
      <WpTip title="Mẹo trật tự câu">
        Động từ / です luôn đứng cuối; trợ từ (<span lang="ja" className="jp">は、を、に</span>…) đi ngay sau từ nó đánh
        dấu.
        <span className="wpx-tip-keys"> Phím tắt: số 1–9 chọn thẻ, Backspace bỏ thẻ cuối, Enter kiểm tra.</span>
      </WpTip>
    </div>
  )

  if (done) {
    const correct = queue.filter((i) => answers[i]?.ok).length
    const wrong = queue.filter((i) => !answers[i]?.ok)
    const perfect = correct === queue.length
    return (
      <div className="wpx">
        <div className="wpx-grid">
          <section className="wpx-card wpx-main wpx-result" aria-label="Kết quả">
            <Mascot mood={perfect ? 'happy' : correct / queue.length >= 0.5 ? 'hello' : 'oops'} size={110} />
            <h3 className="wpx-h2">
              Ghép đúng {correct}/{queue.length} câu{perfect ? ' — xuất sắc! 🎉' : ''}
            </h3>
            <div className="wpx-actions center">
              {wrong.length > 0 && (
                <button type="button" className="wpx-btn red" onClick={() => start(wrong)}>
                  <RotateCcw size={18} aria-hidden="true" /> Làm lại {wrong.length} câu sai
                </button>
              )}
              <button type="button" className="wpx-btn ghost" onClick={() => start()}>
                <RotateCcw size={18} aria-hidden="true" /> Làm lại từ đầu
              </button>
            </div>
            {wrong.length > 0 && (
              <div className="wpx-review">
                <h4 className="wpx-h3">Xem lại câu sai</h4>
                {wrong.map((i) => (
                  <div key={i} className="wpx-review-item">
                    <p className="wpx-review-q">{items[i].vi}</p>
                    <div className="wpx-review-row">
                      <span className="wpx-label">Bạn ghép</span>
                      <span className="jp" lang="ja">
                        {answers[i]?.got || '—'}
                      </span>
                    </div>
                    <div className="wpx-review-row">
                      <span className="wpx-label">Đáp án</span>
                      <span className="jp">
                        <Ruby text={items[i].jp} />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
          {side}
        </div>
      </div>
    )
  }

  return (
    <div className="wpx">
      <div className="wpx-grid">
        <section className="wpx-card wpx-main" aria-label="Câu đang ghép">
          <div className="wpx-tags">
            <span className="wpx-tag dir">Việt → Nhật</span>
            <span className="wpx-grow" />
            <span className="wpx-count">
              Câu {pos + 1}/{queue.length}
            </span>
          </div>
          <span className="wpx-direction">Ghép thành câu tiếng Nhật</span>
          <p className="wpx-prompt">{item.vi}</p>

          <div
            className={`wpx-slot ${answer ? (answer.ok ? 'ok' : 'bad') : ''}`}
            role="group"
            aria-label="Câu đang ghép"
            lang="ja"
          >
            {chosen.length === 0 && <span className="wpx-slot-ph">Bấm thẻ bên dưới để ghép câu…</span>}
            {chosen.map((id) => (
              <button
                key={id}
                type="button"
                className="wpx-tile placed"
                onClick={() => unpick(id)}
                disabled={!!answer}
                title={answer ? undefined : 'Bỏ thẻ này'}
              >
                <Ruby text={itemTiles[id].ruby} />
              </button>
            ))}
          </div>

          {!answer && (
            <div className="wpx-pool" lang="ja" role="group" aria-label="Các thẻ">
              {order.map((id) => {
                const used = chosen.includes(id)
                const n = remaining.indexOf(id)
                return (
                  <button
                    key={id}
                    type="button"
                    className={`wpx-tile ${used ? 'used' : ''}`}
                    onClick={() => pick(id)}
                    disabled={used}
                    aria-label={used ? undefined : `${n + 1}: ${itemTiles[id].plain}`}
                  >
                    {!used && n < 9 && (
                      <span className="wpx-key" aria-hidden="true">
                        {n + 1}
                      </span>
                    )}
                    <Ruby text={itemTiles[id].ruby} />
                  </button>
                )
              })}
            </div>
          )}

          {!answer && (
            <div className="wpx-actions">
              <button type="button" className="wpx-btn ghost" onClick={() => setChosen([])} disabled={!chosen.length}>
                <Delete size={18} aria-hidden="true" /> Xoá hết
              </button>
              <span className="wpx-grow" />
              <button type="button" className="wpx-btn red" onClick={check} disabled={remaining.length > 0}>
                Kiểm tra
              </button>
            </div>
          )}

          {answer && (
            <div ref={feedbackRef} className="wpx-feedback">
              <div className={`wpx-fb ${answer.ok ? 'ok' : 'no'}`} role="status">
                <Mascot mood={answer.ok ? 'happy' : 'oops'} size={48} still className="wpx-fb-mascot" />
                <div className="wpx-fb-body">
                  <b className="wpx-fb-title">{answer.ok ? 'Chính xác!' : 'Chưa đúng thứ tự'}</b>
                  {!answer.ok && chosen.length > 0 && (
                    <>
                      <WpDiff
                        tokens={chosen.map((id) => itemTiles[id].plain)}
                        units={itemTiles.map((t) => ({ alts: [[t.plain]], show: t.plain }))}
                        lang="ja"
                      />
                      <span className="wpx-fb-note">
                        <del className="wpx-del">Gạch đỏ</del> là thẻ đặt sai chỗ, <ins className="wpx-ins">chữ xanh</ins>{' '}
                        là chỗ đúng của nó.
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="wpx-answer">
                <span className="wpx-label">{answer.ok ? 'Câu hoàn chỉnh' : 'Đáp án'}</span>
                <div className="wpx-answer-row">
                  <span className="wpx-answer-main jp" lang="ja">
                    <Ruby text={item.jp} />
                  </span>
                  <button
                    type="button"
                    className="wpx-play"
                    onClick={() => speakSentence(rubySpeech(item.jp), 0.85)}
                    aria-label="Nghe câu"
                    title="Nghe câu"
                  >
                    <Volume2 size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="wpx-actions">
                <span className="wpx-grow" />
                <button type="button" ref={nextRef} className="wpx-btn red" onClick={next}>
                  {pos + 1 >= queue.length ? (
                    'Xem kết quả'
                  ) : (
                    <>
                      Câu tiếp <span className="wpx-kbd">Enter</span>
                    </>
                  )}
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
        {side}
      </div>
    </div>
  )
}
