import React, { useMemo } from 'react'
import { ArrowRight, Check, Flag, Headphones, Layers, Lock, Search, Target } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Mascot, type MascotMood } from '@/components/mascot/Mascot'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useCloud } from '@/hooks/useCloud'
import { useProgress } from '@/hooks/useProgress'
import { VOCABULARY } from '@/services/vocabularyService'
import { LESSONS, UNITS, lessonStats, wordById } from '@/services/lessons'
import { badgeDone, computeBadges, studyCalendar } from '@/services/achievements'
import { dayKey } from '@/services/srs'
import { COURSE, LEVEL } from '@/services/course'
import { StudyReport } from './StudyReport'
import { KANA_KEY, KANA_TOTAL, kanaLearned, type KanaProgress } from '@/features/kana/KanaPage'
import { BEST_KEY, type Bests } from '@/features/games/games'
import './HomePage.css'

interface HomePageProps {
  onNavigateToVocab: () => void
  onNavigateToQuiz: () => void
  onNavigateToLessons: () => void
  /** Người mới: mở thẳng Bài 1 */
  onStartFirstLesson: () => void
  onNavigate: (tab: 'lessons' | 'study' | 'kanji') => void
  /** Về trang Giáo trình để đổi khoá */
  onOpenCatalog: () => void
  onOpenAchievements: () => void
  /** Mở tab Ôn tập */
  onOpenReview: () => void
  /** Mở thẳng một bài học */
  onOpenLesson: (id: string) => void
}

const GOALS = [10, 20, 30, 50]

/** "Lê Văn Sơn" → "Sơn" (tên gọi đứng cuối) */
const givenName = (full?: string | null) => full?.trim().split(/\s+/).pop()

const greeting = () => {
  const h = new Date().getHours()
  return h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'
}

const todayLabel = () =>
  new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' })

export const HomePage: React.FC<HomePageProps> = ({
  onNavigateToVocab,
  onNavigateToQuiz,
  onStartFirstLesson,
  onNavigate,
  onOpenCatalog,
  onOpenAchievements,
  onOpenReview,
  onOpenLesson,
  onNavigateToLessons,
}) => {
  const { knownCount, streak, todayCount, dueIds, kanjiDue, progress, get } = useProgress()
  const { user } = useCloud()
  const [goal, setGoal] = useLocalStorage<number>('nihongo_daily_goal', 20)
  const [kanaProg] = useLocalStorage<KanaProgress>(KANA_KEY, { h: [], k: [] })
  const [gameBests] = useLocalStorage<Bests>(BEST_KEY, {})

  /** Chưa học từ nào: chỉ cần một lối vào rõ ràng (Bài 1) */
  const isNew = Object.keys(progress.words).length === 0 && todayCount === 0

  const stats = useMemo(
    () => LESSONS.map((l) => lessonStats(l, get, progress.readings?.[l.id])),
    [get, progress.readings],
  )
  const allDone = stats.every((s) => s.done)
  const nextIdx = allDone ? LESSONS.length - 1 : stats.findIndex((s) => !s.done)
  const next = LESSONS[nextIdx]
  const nextStats = stats[nextIdx]
  const lessonsDone = stats.filter((s) => s.done).length
  const pct = Math.round((lessonsDone / LESSONS.length) * 100)

  const unitIdx = UNITS.findIndex((u) => u.unit === next.unit)
  const unit = UNITS[unitIdx]

  const due = dueIds.length + kanjiDue.length
  const dueSample = dueIds.slice(0, 3).map(wordById)
  const studiedToday = (progress.studyDays ?? []).includes(dayKey())

  const calendar = useMemo(() => studyCalendar(progress.studyDays ?? [], 91), [progress.studyDays])
  const studiedDays = calendar.filter((d) => d.studied).length

  const badges = useMemo(
    () =>
      computeBadges(progress, {
        knownCount,
        lessonsDone,
        lessonsTotal: LESSONS.length,
        wordsTotal: VOCABULARY.length,
        kana: { h: kanaLearned(kanaProg, 'h'), k: kanaLearned(kanaProg, 'k'), total: KANA_TOTAL },
        fishBest: gameBests.fish,
      }),
    [progress, knownCount, lessonsDone, kanaProg, gameBests.fish],
  )
  // Tối đa 3 huy hiệu đã mở + huy hiệu sắp mở nhất
  const earned = badges.filter(badgeDone)
  const upcoming = badges.filter((b) => !badgeDone(b)).sort((a, b) => b.value / b.target - a.value / a.target)[0]
  const shownBadges = [...earned.slice(-3), ...(upcoming ? [upcoming] : [])]

  const missions: { done: boolean; label: string; value?: number; target?: number }[] = [
    { done: studiedToday, label: streak > 0 ? `Học hôm nay, giữ chuỗi ${streak} ngày` : 'Học hôm nay để bắt đầu chuỗi' },
    { done: todayCount >= goal, label: `Đạt mục tiêu ${goal} lượt`, value: Math.min(todayCount, goal), target: goal },
    { done: due === 0, label: due === 0 ? 'Không còn từ đến hạn ôn' : `Ôn hết ${due} từ đến hạn` },
  ]
  const missionsDone = missions.filter((m) => m.done).length

  /** Lời Tama theo tình trạng học hôm nay */
  const tama: { mood: MascotMood; text: React.ReactNode } = isNew
    ? { mood: 'hello', text: <>Chào bạn! Mình là Tama. Cùng bắt đầu từ <b>Bài 1</b> nhé!</> }
    : due > 0
      ? { mood: 'think', text: <>Có <b>{due} từ</b> sắp quên rồi. Ôn trước rồi học bài mới nhé.</> }
      : todayCount >= goal
        ? { mood: 'happy', text: <>Đạt mục tiêu hôm nay rồi! Giỏi quá 🎉</> }
        : { mood: 'hello', text: <>Học tiếp <b>Bài {nextIdx + 1}</b> cùng mình nào!</> }

  const name = givenName(user?.name)

  return (
    <div className="dash">
      <header className="dash-head">
        <span className="dash-date">{todayLabel()}</span>
        <h1 className="dash-title">
          {greeting()}
          {name ? `, ${name}` : ''}!
        </h1>
      </header>

      {/* Hành trình khoá học */}
      <section className="dash-journey" aria-label="Hành trình khoá học">
        <span className="dash-journey-glyph" aria-hidden="true">
          道
        </span>
        <div
          className="dash-ring"
          style={{ '--pct': pct } as React.CSSProperties}
          role="img"
          aria-label={`Đã xong ${lessonsDone}/${LESSONS.length} bài`}
        >
          <div>
            <b>{pct}%</b>
            <span>
              {lessonsDone}/{LESSONS.length} bài
            </span>
          </div>
        </div>
        <div className="dash-journey-body">
          <span className="dash-kicker">
            Hành trình {LEVEL} · Chương {unitIdx + 1}: {next.unit}
          </span>
          <h2 className="dash-journey-title">
            {allDone ? 'Bạn đã xong cả khoá!' : `Bài ${nextIdx + 1}: ${next.title}`}
          </h2>
          <p className="dash-journey-sub">
            {isNew
              ? `${next.words.length} từ đầu tiên, khoảng 10 phút`
              : `Đã học ${nextStats.learned}/${nextStats.total} từ của bài`}
          </p>
          <div className="dash-journey-cta">
            <button className="dash-btn-light" onClick={isNew ? onStartFirstLesson : () => onOpenLesson(next.id)}>
              {isNew ? 'Bắt đầu Bài 1' : 'Học tiếp'}
              <ArrowRight size={18} />
            </button>
            <button className="dash-btn-outline" onClick={onOpenCatalog}>
              Đổi khoá
            </button>
          </div>
        </div>
        <div className="dash-journey-tama">
          <div className="dash-say" role="status">
            {tama.text}
          </div>
          <Mascot mood={tama.mood} size={170} />
        </div>
      </section>

      <div className="dash-grid3">
        {/* Nhiệm vụ hôm nay */}
        <section className="dash-card">
          <div className="dash-card-head">
            <h2>Nhiệm vụ hôm nay</h2>
            <span className="dash-muted">
              {missionsDone}/{missions.length}
            </span>
          </div>
          <ul className="dash-missions">
            {missions.map((m) => (
              <li key={m.label} className={m.done ? 'done' : ''}>
                <span className="dash-check" aria-hidden="true">
                  {m.done && <Check size={18} strokeWidth={3} />}
                </span>
                <span className="dash-mission-text">
                  <span className="sr-only">{m.done ? 'Đã xong: ' : 'Chưa xong: '}</span>
                  {m.label}
                  {m.target !== undefined && !m.done && (
                    <span className="dash-bar" aria-hidden="true">
                      <i style={{ width: `${((m.value ?? 0) / m.target) * 100}%` }} />
                    </span>
                  )}
                </span>
                {m.target !== undefined && (
                  <span className="dash-muted dash-mission-num">
                    {m.value}/{m.target}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <div className="dash-goal" role="group" aria-label="Mục tiêu lượt mỗi ngày">
            <Target size={16} aria-hidden="true" />
            <span>Mục tiêu</span>
            {GOALS.map((g) => (
              <button key={g} className={goal === g ? 'on' : ''} aria-pressed={goal === g} onClick={() => setGoal(g)}>
                {g}
              </button>
            ))}
          </div>
        </section>

        {/* Cần ôn */}
        <section className="dash-card dash-review">
          <h2>Cần ôn</h2>
          {due > 0 ? (
            <>
              <div className="dash-review-num">
                <b>{due}</b>
                <span>{kanjiDue.length ? 'từ & chữ Hán sắp quên' : 'từ sắp quên'}</span>
              </div>
              <div className="dash-review-chips">
                {dueSample.map(
                  (w) =>
                    w && (
                      <span key={w.id} lang="ja">
                        {w.kanji || w.kana}
                      </span>
                    ),
                )}
                {due > dueSample.length && <span className="more">+{due - dueSample.length}</span>}
              </div>
              <Button variant="gold" fullWidth onClick={onOpenReview}>
                Ôn ngay
              </Button>
            </>
          ) : (
            <div className="dash-review-empty">
              <Mascot mood="sleep" size={84} />
              <p>Không có từ nào đến hạn. Tama đi ngủ đây!</p>
            </div>
          )}
        </section>

        {/* Lịch học */}
        <section className="dash-card">
          <div className="dash-card-head">
            <h2>90 ngày qua</h2>
            <button className="dash-link" onClick={onOpenAchievements}>
              {studiedDays} ngày học · Chi tiết
            </button>
          </div>
          <div className="dash-heat" role="img" aria-label={`Đã học ${studiedDays} trong 91 ngày qua`}>
            {calendar.map((d) => (
              <i key={d.day} className={d.studied ? 'on' : ''} title={d.day} />
            ))}
          </div>
          <div className="dash-heat-legend dash-muted">
            <i /> Chưa học <i className="on" /> Có học
          </div>
        </section>
      </div>

      <div className="dash-grid2">
        {/* Chương đang học */}
        <section className="dash-card">
          <div className="dash-card-head">
            <h2>
              Chương {unitIdx + 1} · {unit.unit}
            </h2>
            <button className="dash-link" onClick={onNavigateToLessons}>
              Tất cả bài
            </button>
          </div>
          <ol className="dash-path">
            {unit.lessons.map((l) => {
              const i = LESSONS.indexOf(l)
              const state = stats[i].done ? 'done' : l.id === next.id ? 'now' : 'todo'
              return (
                <li key={l.id} className={state}>
                  <button onClick={() => onOpenLesson(l.id)} aria-label={`Bài ${i + 1}: ${l.title}`}>
                    <span className="dash-node">{state === 'done' ? <Check size={26} strokeWidth={3} /> : i + 1}</span>
                    <span className="dash-node-label">
                      Bài {i + 1}
                      <br />
                      {l.title}
                    </span>
                  </button>
                </li>
              )
            })}
            <li className="test">
              <button onClick={onNavigateToLessons} aria-label={`Kiểm tra chương ${unitIdx + 1}`}>
                <span className="dash-node">
                  {unit.lessons.every((l) => stats[LESSONS.indexOf(l)].done) ? <Flag size={22} /> : <Lock size={22} />}
                </span>
                <span className="dash-node-label">
                  Kiểm tra
                  <br />
                  chương {unitIdx + 1}
                </span>
              </button>
            </li>
          </ol>
        </section>

        {/* Huy hiệu */}
        <section className="dash-card">
          <div className="dash-card-head">
            <h2>Huy hiệu</h2>
            <button className="dash-link" onClick={onOpenAchievements}>
              {earned.length}/{badges.length} · Xem tất cả
            </button>
          </div>
          <div className="dash-badges">
            {shownBadges.map((b) => (
              <div key={b.id} className={`dash-badge ${badgeDone(b) ? 'on' : ''}`} title={b.goal}>
                <span aria-hidden="true">{b.icon}</span>
                {b.title}
              </div>
            ))}
          </div>
          {upcoming && (
            <p className="dash-badge-next">
              {upcoming.goal}: <b>{upcoming.value}</b>/{upcoming.target}
            </p>
          )}
        </section>
      </div>

      <section className="dash-quick" aria-label="Luyện nhanh">
        <button onClick={onNavigateToQuiz}>
          <span className="q-ico sakura">
            <Layers size={22} />
          </span>
          <span>
            <b>Tự luyện</b>
            <small>Thẻ, trắc nghiệm, ghép thẻ</small>
          </span>
        </button>
        <button onClick={onNavigateToQuiz}>
          <span className="q-ico indigo">
            <Headphones size={22} />
          </span>
          <span>
            <b>Ôn bằng tai</b>
            <small>Nghe, tự nhớ nghĩa</small>
          </span>
        </button>
        <button onClick={() => onNavigate('kanji')}>
          <span className="q-ico gold" lang="ja">
            字
          </span>
          <span>
            <b>Chữ Hán</b>
            <small>Tra và đố chữ Hán</small>
          </span>
        </button>
        <button onClick={onNavigateToVocab}>
          <span className="q-ico matcha">
            <Search size={22} />
          </span>
          <span>
            <b>Tra từ</b>
            <small>
              {VOCABULARY.length} từ {COURSE.badge}
            </small>
          </span>
        </button>
      </section>

      {!isNew && <StudyReport onNavigate={onNavigate} />}
    </div>
  )
}
