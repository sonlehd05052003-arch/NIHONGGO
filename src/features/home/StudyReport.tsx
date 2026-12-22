import React, { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  History,
  Info,
  Lightbulb,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react'
import { Mascot } from '@/components/mascot/Mascot'
import { useProgress } from '@/hooks/useProgress'
import { loadKanji } from '@/services/kanji'
import { LESSONS } from '@/services/lessons'
import { buildStudyReport, type Advice, type ReportAction } from '@/services/studyReport'
import type { StudySettings } from '@/types'
import './StudyReport.css'

const pct = (x?: number) => (x === undefined ? '—' : `${Math.round(x * 100)}%`)
/** Số việc cần ôn hiện sẵn (ngoài việc nổi bật đầu tiên), còn lại mở bằng "Xem tất cả" */
const ADVICE_SHOWN = 4
/** Số từ hay sai hiện thành ô */
const HARD_SHOWN = 12
const level = (x?: number) => (x === undefined ? 'none' : x >= 0.85 ? 'good' : x >= 0.7 ? 'ok' : x >= 0.5 ? 'warn' : 'bad')

/** Loại việc (theo hành động) → màu và biểu tượng */
type Kind = 'review' | 'hard' | 'kanji' | 'lesson' | 'exam' | 'tip'
const KIND_ICON: Record<Kind, React.ReactNode> = {
  review: <History size={20} />,
  hard: <XCircle size={20} />,
  kanji: <span lang="ja">字</span>,
  lesson: <BookOpen size={20} />,
  exam: <ClipboardCheck size={20} />,
  tip: <Lightbulb size={20} />,
}
const kindOf = (a: Advice): Kind => a.action?.kind ?? 'tip'

const URGENCY: Record<Advice['tone'], string> = { bad: 'Cần làm ngay', warn: 'Nên làm', info: 'Gợi ý' }

/** Ghi thẳng vào bộ nhớ trình duyệt để trang đích mở đúng chỗ khi được dựng */
function writeStorage(store: Storage, key: string, value: unknown) {
  try {
    store.setItem(key, JSON.stringify(value))
  } catch {
    /* bỏ qua */
  }
}

interface Props {
  onNavigate: (tab: 'lessons' | 'study' | 'kanji') => void
}

export const StudyReport: React.FC<Props> = ({ onNavigate }) => {
  const { progress, reachedIds, dueIds, kanjiDue } = useProgress()
  const [kanjiList, setKanjiList] = useState<{ c: string; lesson: number }[] | null>(null)
  const [showSkills, setShowSkills] = useState(false)
  const [showAllAdvice, setShowAllAdvice] = useState(false)

  useEffect(() => {
    let alive = true
    loadKanji().then((all) => alive && setKanjiList(all.map((k) => ({ c: k.c, lesson: k.lesson }))))
    return () => {
      alive = false
    }
  }, [])

  const report = useMemo(() => {
    // Số chữ Hán thuộc các bài đã học tới (bài đánh số 1..48)
    const reached = LESSONS.filter((l) => l.words.some((id) => reachedIds.has(id))).length
    const kanjiTotal = kanjiList?.filter((k) => k.lesson <= reached).length
    const kanjiChars = kanjiList ? new Set(kanjiList.map((k) => k.c)) : undefined
    return buildStudyReport(progress, {
      reachedIds,
      dueCount: dueIds.length,
      kanjiDueCount: kanjiChars ? kanjiDue.filter((c) => kanjiChars.has(c)).length : 0,
      kanjiTotal,
      kanjiChars,
    })
  }, [progress, reachedIds, dueIds.length, kanjiDue, kanjiList])

  const act = (a: ReportAction) => {
    switch (a.kind) {
      case 'review':
        // Mở thẳng danh sách Ôn tập hôm nay (từ vựng + chữ Hán)
        writeStorage(localStorage, 'nihongo_open_lesson', null)
        writeStorage(sessionStorage, 'nihongo_open_exam', null)
        writeStorage(sessionStorage, 'nihongo_review_open', true)
        return onNavigate('lessons')
      case 'kanji':
        return onNavigate('lessons')
      case 'hard': {
        let cur: Partial<StudySettings> = {}
        try {
          cur = JSON.parse(localStorage.getItem('nihongo_study_settings') ?? '{}')
        } catch {
          /* bỏ qua */
        }
        writeStorage(localStorage, 'nihongo_study_settings', { categories: [], count: 20, direction: 'jp-vi', ...cur, filter: 'hard' })
        return onNavigate('study')
      }
      case 'lesson':
        writeStorage(sessionStorage, 'nihongo_open_exam', null)
        writeStorage(localStorage, 'nihongo_open_lesson', a.lessonId)
        return onNavigate('lessons')
      case 'exam':
        writeStorage(localStorage, 'nihongo_open_lesson', null)
        writeStorage(sessionStorage, 'nihongo_open_exam', a.unitIndex)
        return onNavigate('lessons')
    }
  }

  // "Từ hay sai" có khung riêng (kèm danh sách từ), không lặp lại trong danh sách việc
  const hardAdvice = report.advice.find((a) => a.action?.kind === 'hard')
  const tasks = report.advice.filter((a) => a !== hardAdvice)
  const [top, ...rest] = tasks
  const restShown = showAllAdvice ? rest : rest.slice(0, ADVICE_SHOWN)
  const hidden = rest.length - ADVICE_SHOWN

  const scored = report.metrics.filter((m) => m.value !== undefined)
  const unscored = report.metrics.filter((m) => m.value === undefined)
  const triedSkills = report.skills.filter((s) => s.total > 0)

  return (
    <>
      {/* ---------------- Việc cần làm trước ---------------- */}
      <section className="report todo">
        <header className="todo-head">
          <Mascot mood={tasks.length || hardAdvice ? 'think' : 'happy'} size={64} still />
          <div>
            <h2 className="report-h2">Cần ôn luyện</h2>
            <p>
              {tasks.length || hardAdvice
                ? `Tama xếp sẵn ${tasks.length + (hardAdvice ? 1 : 0)} việc, làm từ trên xuống nhé.`
                : 'Học vài bài và làm bài kiểm tra để Tama gợi ý cách ôn.'}
            </p>
          </div>
        </header>

        {top && (
          <div className={`todo-top k-${kindOf(top)}`}>
            <span className="todo-ico todo-ico--lg">{KIND_ICON[kindOf(top)]}</span>
            <div className="todo-text">
              <span className={`todo-tag t-${top.tone}`}>{URGENCY[top.tone]}</span>
              <b>{top.title}</b>
              <p>{top.detail}</p>
            </div>
            {top.action && (
              <button type="button" className="todo-btn" onClick={() => act(top.action!)}>
                {top.actionLabel} <ArrowRight size={16} strokeWidth={2.5} />
              </button>
            )}
          </div>
        )}

        {restShown.length > 0 && (
          <div className="todo-grid">
            {restShown.map((a, i) => {
              const k = kindOf(a)
              const body = (
                <>
                  <span className="todo-card-top">
                    <span className="todo-ico">{KIND_ICON[k]}</span>
                    <span className={`todo-tag t-${a.tone}`}>{URGENCY[a.tone]}</span>
                  </span>
                  <b>{a.title}</b>
                  <p>{a.detail}</p>
                  {a.action && (
                    <span className="todo-card-go">
                      {a.actionLabel} <ArrowRight size={15} />
                    </span>
                  )}
                </>
              )
              return a.action ? (
                <button key={i} type="button" className={`todo-card k-${k}`} onClick={() => act(a.action!)}>
                  {body}
                </button>
              ) : (
                <div key={i} className={`todo-card k-${k}`}>
                  {body}
                </div>
              )
            })}
          </div>
        )}
        {hidden > 0 && (
          <button type="button" className="todo-more" onClick={() => setShowAllAdvice(!showAllAdvice)}>
            {showAllAdvice ? 'Thu gọn' : `Xem thêm ${hidden} việc`}
            <ChevronDown size={16} className={showAllAdvice ? 'open' : ''} />
          </button>
        )}

        {hardAdvice && report.hardWords.length > 0 && (
          <div className="todo-hard">
            <div className="todo-hard-head">
              <span className="todo-ico">
                <XCircle size={20} />
              </span>
              <div>
                <b>{hardAdvice.title}</b>
                <p>Sai nhiều hơn đúng. Luyện riêng nhóm này cho chắc.</p>
              </div>
              <button type="button" className="todo-btn" onClick={() => act(hardAdvice.action!)}>
                {hardAdvice.actionLabel} <ArrowRight size={16} strokeWidth={2.5} />
              </button>
            </div>
            <ul className="todo-words">
              {report.hardWords.slice(0, HARD_SHOWN).map((w) => (
                <li key={w.id} title={w.kana}>
                  <b lang="ja">{w.kanji || w.kana.split('、')[0]}</b>
                  <span>{w.meaningVi.split(',')[0]}</span>
                </li>
              ))}
              {report.hardWords.length > HARD_SHOWN && (
                <li className="todo-words-more">+{report.hardWords.length - HARD_SHOWN}</li>
              )}
            </ul>
          </div>
        )}
      </section>

      {/* ---------------- Đánh giá ---------------- */}
      <section className="report eval">
        <div className="eval-body">
          <div className={`eval-score ${report.grade.tone}`}>
            <div className="eval-ring" style={{ '--pct': (report.overall ?? 0) / 100 } as React.CSSProperties}>
              <b>{report.overall ?? '—'}</b>
              <small>/100</small>
            </div>
            <span className="eval-kicker">Đánh giá học tập</span>
            <p className="eval-grade">{report.grade.label}</p>
            <p className="eval-summary">{report.summary}</p>
          </div>

          <div className="eval-metrics">
            {scored.map((m) => (
              <div key={m.key} className={`eval-metric ${level(m.value)}`}>
                <div className="eval-metric-top">
                  <span>{m.label}</span>
                  <b>{pct(m.value)}</b>
                </div>
                <div className="report-bar">
                  <i style={{ width: `${(m.value ?? 0) * 100}%` }} />
                </div>
                <small>{m.note}</small>
              </div>
            ))}
            {scored.length === 0 && <p className="report-note">Chưa có điểm nào. Làm bài luyện tập để Tama chấm nhé.</p>}
            {unscored.length > 0 && (
              <div className="eval-missing">
                <Info size={16} />
                <span>
                  Chưa có điểm:{' '}
                  {unscored.map((m, i) => (
                    <React.Fragment key={m.key}>
                      {i > 0 && ' · '}
                      <b title={m.note}>{m.label}</b>
                    </React.Fragment>
                  ))}
                </span>
              </div>
            )}
          </div>
        </div>

        {triedSkills.length > 0 && (
          <div className="report-skills">
            <button className="report-skills-toggle" onClick={() => setShowSkills(!showSkills)}>
              <span>Kết quả theo dạng câu JLPT</span>
              <span className="report-parts">
                {report.parts.map((p) => (
                  <span key={p.id} className={`report-part ${level(p.total ? p.ok / p.total : undefined)}`} title={p.label}>
                    <span lang="ja">{p.label.split(' ')[0]}</span> {p.total ? pct(p.ok / p.total) : '—'}
                  </span>
                ))}
              </span>
              <ChevronDown size={18} className={showSkills ? 'open' : ''} />
            </button>
            {showSkills && (
              <div className="report-skill-list">
                {report.skills.map((s) => {
                  const r = s.total ? s.ok / s.total : undefined
                  const trend = s.recent !== undefined && r !== undefined ? s.recent - r : 0
                  return (
                    <div key={s.type} className={`report-skill ${level(r)}`}>
                      <span className="report-skill-name">
                        <b lang="ja">{s.jp}</b>
                        <small>{s.vi}</small>
                      </span>
                      <div className="report-bar">
                        <i style={{ width: `${(r ?? 0) * 100}%` }} />
                      </div>
                      <span className="report-skill-num">
                        {s.total ? (
                          <>
                            {pct(r)} <small>({s.ok}/{s.total})</small>
                            {trend >= 0.1 && <TrendingUp size={14} className="up" aria-label="Đang tiến bộ" />}
                            {trend <= -0.1 && <TrendingDown size={14} className="down" aria-label="Đang giảm" />}
                          </>
                        ) : (
                          <small>chưa làm</small>
                        )}
                      </span>
                    </div>
                  )
                })}
                <p className="report-note">
                  Tính cả luyện tập lẫn kiểm tra. Mũi tên: 20 câu gần nhất tốt hơn ↗ hoặc kém hơn ↘ so với tổng.
                </p>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  )
}
