import React, { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Dumbbell, Play, RotateCcw, Volume2 } from 'lucide-react'
import { Mascot } from '@/components/mascot/Mascot'
import { Ruby } from '@/components/ui/Ruby'
import { useProgress } from '@/hooks/useProgress'
import { useSessionState } from '@/hooks/useSessionState'
import { useBackLayer } from '@/hooks/useBackLayer'
import { kanjiReading, kanjiStatus, kanjiWords, plainReading, type KanjiItem, type KanjiStatus } from '@/services/kanji'
import { speak, speakSentence } from '@/services/vocabularyService'
import { rubySpeech } from '@/services/lessons'
import { isMastered, MASTER_BOX, SRS_LABELS } from '@/services/srs'
import { StrokeOrder } from '@/features/kanji/StrokeOrder'
import { KanjiQuiz } from '@/features/kanji/KanjiQuiz'
import { LEVEL } from '@/services/course'
import '@/features/kanji/KanjiPage.css'
import './KanjiStep.css'

const STATUS_LABEL: Record<KanjiStatus, string> = { good: 'Đã thuộc', learning: 'Đang luyện', new: 'Chưa luyện' }

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Bước Chữ Hán trong bài: các chữ xuất hiện lần đầu ở bài này + luyện tập */
export const KanjiStep: React.FC<{ lessonId: string; num: number; kanji: KanjiItem[]; all: KanjiItem[] }> = ({
  lessonId,
  num,
  kanji,
  all,
}) => {
  const { getKanji } = useProgress()
  const [quiz, setQuiz] = useSessionState<string[] | null>(`nihongo_lesson_kanji_quiz_${lessonId}`, null)
  useBackLayer(!!quiz, () => setQuiz(null), 4)
  // Chữ trong đề của cấp đang học lên trước
  const list = [...kanji.filter((k) => k.n5), ...kanji.filter((k) => !k.n5)]
  const n5 = list.filter((k) => k.n5)
  const [curC, setCurC] = useSessionState<string>(`nihongo_lesson_kanji_cur_${lessonId}`, list[0]?.c ?? '', (c) =>
    kanji.some((k) => k.c === c),
  )
  const [filter, setFilter] = useState<'all' | 'n5'>('all')
  // Hoạt ảnh thứ tự nét: chỉ chạy khi bấm "Xem cách viết", gắn với chữ đang xem
  const [anim, setAnim] = useState<{ c: string; run: number } | null>(null)
  const cardRef = useRef<HTMLElement>(null)
  // Điện thoại: lưới chữ thành một dải cuộn ngang, giữ chữ đang xem trong tầm nhìn
  const stripRef = useRef<HTMLDivElement>(null)
  // Điện thoại: chỉ hiện 2 từ ví dụ, bấm "+ N từ nữa" để mở hết (theo từng chữ)
  const [moreFor, setMoreFor] = useState<string | null>(null)
  const byChar = new Map(all.map((k) => [k.c, k]))

  useEffect(() => {
    const strip = stripRef.current
    if (!strip || strip.scrollWidth <= strip.clientWidth + 1) return // lưới nhiều cột: không cần cuộn
    const tile = strip.querySelector<HTMLElement>('.ks-tile.cur')
    if (!tile) return
    const s = strip.getBoundingClientRect()
    const t = tile.getBoundingClientRect()
    if (t.left >= s.left && t.right <= s.right) return
    const left = strip.scrollLeft + (t.left - s.left) - (s.width - t.width) / 2
    strip.scrollTo({ left: Math.max(0, left), behavior: reducedMotion() ? 'auto' : 'smooth' })
  }, [curC, filter, quiz])

  if (quiz) {
    const set = quiz.map((c) => byChar.get(c)).filter((k): k is KanjiItem => !!k)
    return <KanjiQuiz set={set} all={all} title={`Chữ Hán bài ${num}`} onExit={() => setQuiz(null)} />
  }

  if (!list.length) return <p className="ld-hint">Bài này không có chữ Hán mới.</p>

  const curIdx = Math.max(0, list.findIndex((k) => k.c === curC))
  const cur = list[curIdx]
  const p = getKanji(cur.c)
  const statuses = new Map(list.map((k) => [k.c, kanjiStatus(getKanji(k.c))]))
  const practiced = list.filter((k) => statuses.get(k.c) !== 'new').length
  const showFilter = n5.length > 0 && n5.length < list.length
  const shown = showFilter && filter === 'n5' ? n5 : list
  const words = kanjiWords(cur).filter((w) => w.kanji)
  const playing = anim?.c === cur.c
  const exCount = words.length + (cur.ex?.length ?? 0)
  const moreOpen = moreFor === cur.c
  const exCls = (i: number) => (i >= 2 && !moreOpen ? ' ks-ex-more' : '')

  const select = (k: KanjiItem, fromGrid = false) => {
    setCurC(k.c)
    setAnim(null)
    if (fromGrid) {
      speak(kanjiReading(k))
      // Màn hẹp: thẻ chữ nằm trên lưới, cuộn lên để thấy chữ vừa chọn
      const el = cardRef.current
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' })
    }
  }
  const step = (d: number) => select(list[(curIdx + d + list.length) % list.length])

  return (
    <div className="ks">
      <div className="ks-intro">
        <Mascot mood="hello" size={64} />
        <p className="ks-say ks-say-m">
          <b>{list.length} chữ mới</b>
          {n5.length > 0 && <>, {n5.length} chữ nằm trong đề {LEVEL} nên học trước</>}. Chạm chữ để nghe, vuốt dải chữ để đổi.
        </p>
        <p className="ks-say ks-say-d">
          Bài này có <b>{list.length} chữ Hán mới</b>
          {n5.length > 0 && (
            <>
              , {n5.length} chữ có nhãn <b>{LEVEL}</b> nằm trong đề thi {LEVEL}, nên học trước
            </>
          )}
          . Xem âm Hán Việt và cách viết từng chữ, rồi bấm <b>Luyện chữ Hán</b>. Chữ đã luyện sẽ được ôn cùng từ vựng ở{' '}
          <b>Ôn tập hôm nay</b>.
        </p>
      </div>

      <div className="ks-layout">
        <section ref={cardRef} className="ks-card ks-main" aria-label={`Chữ đang xem: ${cur.c}`}>
          <div className="ks-left">
            <div className="ks-write" lang="ja">
              <svg className="ks-grid" viewBox="0 0 280 280" preserveAspectRatio="none" aria-hidden="true">
                <path d="M140 0V280M0 140H280" className="ks-grid-main" />
                <path d="M0 0L280 280M280 0L0 280" className="ks-grid-diag" />
              </svg>
              {playing ? (
                <StrokeOrder key={`${cur.c}-${anim.run}`} char={cur.c} size={280} onPress={() => speak(kanjiReading(cur))} />
              ) : (
                <button
                  type="button"
                  className="ks-write-char"
                  onClick={() => speak(kanjiReading(cur))}
                  title={`Nghe: ${kanjiReading(cur)}`}
                  aria-label={`Chữ ${cur.c}, bấm để nghe`}
                >
                  {cur.c}
                </button>
              )}
              <span className="ks-strokes">{cur.strokes} nét</span>
            </div>
            <div className="ks-row ks-actions">
              <button
                type="button"
                className="ks-btn red"
                onClick={() => setAnim((a) => ({ c: cur.c, run: a?.c === cur.c ? a.run + 1 : 0 }))}
              >
                {playing ? <RotateCcw size={18} aria-hidden /> : <Play size={18} aria-hidden fill="currentColor" />}
                {playing ? 'Viết lại' : 'Xem cách viết'}
              </button>
              <button type="button" className="ks-btn ghost" onClick={() => setQuiz([cur.c])}>
                <Dumbbell size={18} aria-hidden />
                Luyện chữ này
              </button>
            </div>
          </div>

          <div className="ks-right">
            <div className="ks-row ks-between">
              <span className={`ks-tag ${cur.n5 ? 'lv' : ''}`}>
                <span className="ks-d">Chữ </span>
                {curIdx + 1}/{list.length} · {cur.n5 ? `có trong đề ${LEVEL}` : `ngoài đề ${LEVEL}`}
              </span>
              {list.length > 1 && (
                <div className="ks-row ks-nav">
                  <button type="button" className="ks-icon" onClick={() => step(-1)} aria-label="Chữ trước">
                    <ChevronLeft size={20} />
                  </button>
                  <button type="button" className="ks-icon" onClick={() => step(1)} aria-label="Chữ tiếp">
                    <ChevronRight size={20} />
                  </button>
                </div>
              )}
            </div>

            <div className="ks-info">
              <div className="ks-hv-row">
                <span className="ks-hv">{cur.hv}</span>
                <button
                  type="button"
                  className="ks-play"
                  onClick={() => speak(kanjiReading(cur))}
                  aria-label={`Nghe ${kanjiReading(cur)}`}
                  title={`Nghe: ${kanjiReading(cur)}`}
                >
                  <Volume2 size={18} />
                </button>
                {p.srs && (
                  <span
                    className="ks-tag soft"
                    title={`Tự tính theo lịch ôn: đúng ${MASTER_BOX} lần liên tiếp vào các ngày khác nhau là đã thuộc`}
                  >
                    {isMastered(p) ? 'Đã thuộc' : SRS_LABELS[p.srs.box]}
                  </span>
                )}
              </div>
              <div className="ks-vi">{cur.vi}</div>
            </div>

            {(cur.on.length > 0 || cur.kun.length > 0) && (
              <dl className="ks-kv">
                {cur.on.length > 0 && (
                  <>
                    <dt>ÂM ON</dt>
                    <dd lang="ja">
                      {cur.on.map((r) => (
                        <button key={r} type="button" className="ks-read" onClick={() => speak(r)} title="Nghe">
                          {r}
                        </button>
                      ))}
                    </dd>
                  </>
                )}
                {cur.kun.length > 0 && (
                  <>
                    <dt>ÂM KUN</dt>
                    <dd lang="ja">
                      {cur.kun.map((r) => (
                        <button key={r} type="button" className="ks-read" onClick={() => speak(plainReading(r))} title="Nghe">
                          {r}
                        </button>
                      ))}
                    </dd>
                  </>
                )}
              </dl>
            )}

            {cur.tip && (
              <div className="ks-tip">
                <Mascot mood="think" size={44} still />
                <div>
                  <b>Mẹo nhớ của Tama</b>
                  <p>{cur.tip}</p>
                </div>
              </div>
            )}

            {(words.length > 0 || (cur.ex?.length ?? 0) > 0) && (
              <div className="ks-words">
                <span className="ks-label">TỪ CÓ CHỮ NÀY</span>
                {words.map((w, i) => {
                  const kana = w.kana.split('、')[0]
                  return (
                    <div key={w.id} className={`ks-ex${exCls(i)}`}>
                      <b lang="ja">{w.kanji}</b>
                      <span className="ks-ex-kana" lang="ja">
                        {kana}
                      </span>
                      <span className="ks-ex-vi">{w.meaningVi.split(',')[0]}</span>
                      <button type="button" className="ks-play sm" onClick={() => speak(kana)} aria-label={`Nghe ${w.kanji}`}>
                        <Volume2 size={16} />
                      </button>
                    </div>
                  )
                })}
                {cur.ex?.map((x, i) => (
                  <div key={x.jp} className={`ks-ex extra${exCls(words.length + i)}`}>
                    <Ruby text={x.jp} className="ks-ex-ruby" />
                    <span className="ks-ex-vi">{x.vi}</span>
                    <span className="ks-tag soft">thêm</span>
                    <button
                      type="button"
                      className="ks-play sm"
                      onClick={() => speakSentence(rubySpeech(x.jp))}
                      aria-label={`Nghe ${rubySpeech(x.jp)}`}
                    >
                      <Volume2 size={16} />
                    </button>
                  </div>
                ))}
                {exCount > 2 && !moreOpen && (
                  <button type="button" className="ks-more" onClick={() => setMoreFor(cur.c)}>
                    + {exCount - 2} từ nữa
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        <div className="ks-side">
          <section className="ks-card ks-sec ks-list" aria-label="Chữ Hán của bài">
            <div className="ks-row ks-between">
              <h2 className="ks-h3">{list.length} chữ của bài</h2>
              <span className="ks-count">
                Đã luyện {practiced}/{list.length}
              </span>
            </div>
            <div
              className="ks-bar"
              role="progressbar"
              aria-label="Số chữ đã luyện"
              aria-valuemin={0}
              aria-valuemax={list.length}
              aria-valuenow={practiced}
            >
              <i style={{ width: `${(practiced / list.length) * 100}%` }} />
            </div>
            {showFilter && (
              <div className="ks-row ks-chips">
                <button type="button" className={`ks-chip ks-chip-n5 ${filter === 'n5' ? 'on' : ''}`} aria-pressed={filter === 'n5'} onClick={() => setFilter('n5')}>
                  <span className="ks-d">Chữ </span>
                  {LEVEL} ({n5.length})
                </button>
                <button type="button" className={`ks-chip ks-chip-all ${filter === 'all' ? 'on' : ''}`} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                  Tất cả<span className="ks-d"> ({list.length})</span>
                </button>
              </div>
            )}
            <div className="ks-tiles" ref={stripRef}>
              {shown.map((k) => {
                const st = statuses.get(k.c) ?? 'new'
                const on = k.c === cur.c
                return (
                  <button
                    key={k.c}
                    type="button"
                    className={`ks-tile st-${st} ${on ? 'cur' : ''}`}
                    aria-pressed={on}
                    onClick={() => select(k, true)}
                    title={`${k.hv} – ${k.vi} · ${STATUS_LABEL[st]}`}
                  >
                    {k.n5 && <span className="ks-lv">{LEVEL}</span>}
                    <span className="ks-tile-c" lang="ja">
                      {k.c}
                    </span>
                    <b className="ks-tile-hv">{k.hv.split(',')[0]}</b>
                  </button>
                )
              })}
            </div>
            <div className="ks-legend" aria-hidden="true">
              <span>
                <i className="good" />
                Đã thuộc
              </span>
              <span>
                <i className="learning" />
                Đang luyện
              </span>
              <span>
                <i className="cur" />
                Đang xem
              </span>
              <span>
                <i />
                Chưa luyện
              </span>
            </div>
          </section>

          <section className="ks-card ks-sec ks-practice" aria-label="Luyện chữ Hán">
            <div>
              <h2 className="ks-h3">Luyện chữ Hán</h2>
              <p className="ks-sub">Mỗi chữ một câu, trộn 3 kiểu câu hỏi</p>
            </div>
            <ol className="ks-modes">
              <li>
                <span className="ks-mode-ic red" lang="ja">
                  字
                </span>
                <span>
                  <b>Nhận mặt chữ</b>
                  <br />
                  <span className="ks-muted">nhìn chữ, chọn âm Hán Việt và nghĩa</span>
                </span>
              </li>
              <li>
                <span className="ks-mode-ic indigo">HV</span>
                <span>
                  <b>Tìm chữ</b>
                  <br />
                  <span className="ks-muted">đọc âm Hán Việt, chọn chữ đúng</span>
                </span>
              </li>
              <li>
                <span className="ks-mode-ic green" lang="ja">
                  あ
                </span>
                <span>
                  <b>Đọc từ</b>
                  <br />
                  <span className="ks-muted">chọn cách đọc của từ có chữ này</span>
                </span>
              </li>
            </ol>
            <div className="ks-row ks-practice-btns">
              <button type="button" className="ks-btn gold" onClick={() => setQuiz(list.map((k) => k.c))}>
                <Dumbbell size={18} aria-hidden />
                Luyện cả {list.length} chữ
              </button>
              {n5.length > 0 && n5.length < list.length && (
                <button type="button" className="ks-btn ghost" onClick={() => setQuiz(n5.map((k) => k.c))}>
                  Chỉ {n5.length} chữ {LEVEL}
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
