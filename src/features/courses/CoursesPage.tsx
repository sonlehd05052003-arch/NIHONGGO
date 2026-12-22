import React from 'react'
import { ArrowRight, Clock3 } from 'lucide-react'
import {
  COURSES,
  COURSE_GROUPS,
  PHOTO_CREDITS,
  PHOTO_PLACES,
  isPlayable,
  photoStyle,
  photoUrl,
  type CourseDef,
} from '@/courses/registry'
import { useCourseSummaries, type CourseSummary } from '@/courses/useCourseSummaries'
import { COURSE, hasChosenCourse } from '@/services/course'
import { KanaCard } from '@/features/kana/KanaCard'
import './CoursesPage.css'

interface Props {
  /** Vào học một khoá: Tổng quan hoặc thẳng lộ trình (khoá khác khoá đang học thì đổi khoá) */
  /** dest 'start': khoá chưa học → vào thẳng Bài 1 */
  onOpenCourse: (id: string, dest: 'home' | 'roadmap' | 'start') => void
  onOpenKana: () => void
}

const pct = (s?: CourseSummary) => (s && s.lessons ? Math.round((s.done / s.lessons) * 100) : 0)

const facts = (c: CourseDef, s?: CourseSummary) =>
  !isPlayable(c) || !s ? [] : [`${s.lessons} bài`, `${s.units} chương`, `${s.words} từ`]

export const CoursesPage: React.FC<Props> = ({ onOpenCourse, onOpenKana }) => {
  const sums = useCourseSummaries()
  const chosen = hasChosenCourse()

  return (
    <div className="courses-page">
      <section className="courses-hero" style={{ backgroundImage: `url(${photoUrl('inari')})` }}>
        <div className="courses-hero-text">
          <span className="courses-hero-kicker jp">教材 ・ きょうざい</span>
          <h1>Giáo trình</h1>
          <p>
            Chọn một khoá để học theo lộ trình. Từ vựng và chữ Hán đã thuộc được tính chung cho mọi khoá, nên chuyển
            khoá không mất tiến độ.
          </p>
        </div>
        <span className="photo-place">{PHOTO_PLACES.inari}</span>
      </section>

      <section className="courses-group">
        <div className="courses-group-head">
          <h2>Bắt đầu từ số 0</h2>
          <span>Chưa đọc được chữ Nhật? Học bảng chữ cái trước khi vào khoá N5</span>
        </div>
        <KanaCard onOpen={onOpenKana} />
      </section>

      {COURSE_GROUPS.map((g) => {
        const list = COURSES.filter((c) => c.group === g.id)
        if (!list.length) return null
        return (
          <section key={g.id} className="courses-group">
            <div className="courses-group-head">
              <h2>{g.title}</h2>
              <span>{g.sub}</span>
            </div>
            <div className="courses-grid">
              {list.map((c) => {
                const s = sums?.[c.id]
                const playable = isPlayable(c)
                const active = c.id === COURSE.id && chosen
                const started = playable && !!s && s.done > 0
                return (
                  <article key={c.id} className={`course-card ${playable ? '' : 'soon'} ${active ? 'active' : ''}`}>
                    <div className="course-cover" style={photoStyle(c.photo)}>
                      <span className="course-badge">{c.badge}</span>
                      {c.status !== 'open' && (
                        <span className="course-tag">{c.status === 'growing' ? 'Đang bổ sung' : 'Đang soạn'}</span>
                      )}
                      <span className="course-glyph jp">{c.glyph}</span>
                      <span className="photo-place">{PHOTO_PLACES[c.photo]}</span>
                    </div>
                    <div className="course-body">
                      <h3>{c.name}</h3>
                      <p>{c.desc}</p>
                      {facts(c, s).length > 0 && (
                        <div className="course-facts">
                          {facts(c, s).map((f) => (
                            <span key={f}>{f}</span>
                          ))}
                        </div>
                      )}
                      {active && s?.next && (
                        <span className="course-next">
                          Đang học: Bài {s.next.index + 1} · {s.next.title}
                        </span>
                      )}
                      {started && (
                        <div className="cc-progress small">
                          <span className="cc-bar">
                            <span style={{ width: `${pct(s)}%` }} />
                          </span>
                          <span>{pct(s)}%</span>
                        </div>
                      )}
                      <div className="course-cta">
                        {playable ? (
                          <div className="course-actions">
                            <button
                              className={`courses-btn ${active ? 'primary' : ''}`}
                              onClick={() => onOpenCourse(c.id, active || started ? 'home' : 'start')}
                            >
                              {active ? 'Vào học' : started ? 'Chuyển sang khoá này' : 'Bắt đầu học'}
                              <ArrowRight size={16} />
                            </button>
                            <button className="course-link" onClick={() => onOpenCourse(c.id, 'roadmap')}>
                              Xem lộ trình
                            </button>
                          </div>
                        ) : (
                          <span className="course-soon">
                            <Clock3 size={15} /> Sắp ra mắt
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

      <p className="photo-credits">{PHOTO_CREDITS}</p>
    </div>
  )
}
