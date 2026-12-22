import React from 'react'
import { ArrowRight, Clock3, Map } from 'lucide-react'
import { COURSES, COURSE_GROUPS, isPlayable, type CourseDef } from '@/courses/registry'
import { useCourseSummaries, type CourseSummary } from '@/courses/useCourseSummaries'
import { COURSE, hasChosenCourse } from '@/services/course'
import { KanaCard } from '@/features/kana/KanaCard'
import { Mascot } from '@/components/mascot/Mascot'
import './CoursesPage.css'

interface Props {
  /** Vào học một khoá: Tổng quan hoặc thẳng lộ trình (khoá khác khoá đang học thì đổi khoá) */
  /** dest 'start': khoá chưa học → vào thẳng Bài 1 */
  onOpenCourse: (id: string, dest: 'home' | 'roadmap' | 'start') => void
  onOpenKana: () => void
}

/** Màu thương hiệu của từng khoá (đầu thẻ) */
const TONE: Record<string, 'red' | 'indigo' | 'green'> = { n5: 'red', n4: 'indigo', n3: 'green' }
const toneOf = (c: CourseDef) => TONE[c.id] ?? 'indigo'

const pct = (s?: CourseSummary) => (s && s.lessons ? Math.round((s.done / s.lessons) * 100) : 0)
/** "JLPT N5 · Nhập môn" → "Nhập môn" */
const levelName = (c: CourseDef) => c.name.split('·')[1]?.trim() ?? c.name

const facts = (c: CourseDef, s?: CourseSummary) =>
  !isPlayable(c) || !s ? [] : [`${s.lessons} bài`, `${s.units} chương`, `${s.words} từ`]

export const CoursesPage: React.FC<Props> = ({ onOpenCourse, onOpenKana }) => {
  const sums = useCourseSummaries()
  const current = hasChosenCourse() ? COURSE : undefined
  const cs = current ? sums?.[current.id] : undefined

  const bubble = !current
    ? 'Mới làm quen tiếng Nhật? Học bảng chữ cái Kana trước rồi vào N5 nhé!'
    : cs && cs.done > 0
      ? `Bạn đã đi được ${pct(cs)}% chặng ${current.badge}. Cố lên!`
      : `Khoá ${current.badge} đang chờ bạn. Bắt đầu thôi!`

  return (
    <div className="cp">
      <header className="cp-head">
        <div className="cp-head-text">
          <span className="cp-kicker">
            Giáo trình · <span className="jp">教材</span>
          </span>
          <h1>Chọn khoá học</h1>
          <p>
            Học theo lộ trình từng bài. Từ vựng và chữ Hán đã thuộc được tính chung cho mọi khoá, nên chuyển khoá không
            mất tiến độ.
          </p>
        </div>
        <div className="cp-tama">
          <span className="cp-bubble">{bubble}</span>
          <Mascot mood="hello" size={104} />
        </div>
      </header>

      {current && (
        <section className={`cp-current tone-${toneOf(current)}`} aria-label="Khoá đang học">
          <div className="cp-current-badge" aria-hidden="true">
            <b>{current.badge}</b>
            <span className="jp">{current.glyph}</span>
          </div>
          <div className="cp-current-body">
            <span className="cp-current-kicker">Đang học</span>
            <h2>{current.name}</h2>
            <p>
              {!cs
                ? '…'
                : cs.next
                  ? `Bài tiếp theo: Bài ${cs.next.index + 1} · ${cs.next.title}`
                  : 'Bạn đã học xong cả khoá 🎉'}
            </p>
            <div className="cp-meter">
              <span className="cp-meter-bar">
                <i style={{ width: `${pct(cs)}%` }} />
              </span>
              <span>{cs ? `${cs.done}/${cs.lessons} bài · ${pct(cs)}%` : ''}</span>
            </div>
          </div>
          <div className="cp-current-actions">
            <button type="button" className="cp-btn cp-btn--light" onClick={() => onOpenCourse(current.id, 'home')}>
              Học tiếp <ArrowRight size={17} strokeWidth={2.5} />
            </button>
            <button type="button" className="cp-btn cp-btn--ghost" onClick={() => onOpenCourse(current.id, 'roadmap')}>
              <Map size={17} /> Xem lộ trình
            </button>
          </div>
        </section>
      )}

      <section className="cp-group">
        <div className="cp-group-head">
          <h2>Bắt đầu từ số 0</h2>
          <span>Chưa đọc được chữ Nhật? Học bảng chữ cái trước khi vào khoá N5.</span>
        </div>
        <KanaCard onOpen={onOpenKana} />
      </section>

      {COURSE_GROUPS.map((g) => {
        const list = COURSES.filter((c) => c.group === g.id)
        if (!list.length) return null
        return (
          <section key={g.id} className="cp-group">
            <div className="cp-group-head">
              <h2>{g.title}</h2>
              <span>{g.sub}</span>
            </div>
            <div className="cp-grid">
              {list.map((c) => {
                const s = sums?.[c.id]
                const playable = isPlayable(c)
                const active = c.id === current?.id
                const started = playable && !!s && s.done > 0
                return (
                  <article
                    key={c.id}
                    className={`cp-card tone-${toneOf(c)} ${playable ? '' : 'soon'} ${active ? 'active' : ''}`}
                  >
                    <div className="cp-card-head">
                      <div>
                        <b className="cp-card-badge">{c.badge}</b>
                        <span className="cp-card-level">{levelName(c)}</span>
                      </div>
                      <span className="cp-card-glyph jp">{c.glyph}</span>
                      {(active || c.status !== 'open') && (
                        <span className="cp-card-tag">
                          {active ? 'Đang học' : c.status === 'growing' ? 'Đang bổ sung' : 'Đang soạn'}
                        </span>
                      )}
                    </div>
                    <div className="cp-card-body">
                      {facts(c, s).length > 0 && (
                        <div className="cp-chips">
                          {facts(c, s).map((f) => (
                            <span key={f}>{f}</span>
                          ))}
                        </div>
                      )}
                      <p>{c.desc}</p>
                      {started && (
                        <div className="cp-meter cp-meter--card">
                          <span className="cp-meter-bar">
                            <i style={{ width: `${pct(s)}%` }} />
                          </span>
                          <span>{pct(s)}%</span>
                        </div>
                      )}
                      <div className="cp-card-actions">
                        {playable ? (
                          <>
                            <button
                              type="button"
                              className="cp-btn cp-btn--solid"
                              onClick={() => onOpenCourse(c.id, active || started ? 'home' : 'start')}
                            >
                              {active ? 'Vào học' : started ? (current ? 'Chuyển sang khoá này' : 'Học tiếp') : 'Bắt đầu học'}
                              <ArrowRight size={16} strokeWidth={2.5} />
                            </button>
                            <button type="button" className="cp-link" onClick={() => onOpenCourse(c.id, 'roadmap')}>
                              Xem lộ trình
                            </button>
                          </>
                        ) : (
                          <span className="cp-soon">
                            <Clock3 size={16} /> Sắp ra mắt
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
