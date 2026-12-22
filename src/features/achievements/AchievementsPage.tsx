import React, { useMemo } from 'react'
import { ArrowLeft, Check } from 'lucide-react'
import { Mascot } from '@/components/mascot/Mascot'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useCloud } from '@/hooks/useCloud'
import { useProgress } from '@/hooks/useProgress'
import { VOCABULARY } from '@/services/vocabularyService'
import { LESSONS, lessonStats } from '@/services/lessons'
import { badgeDone, computeBadges, longestStreak, studyHeat, type Badge } from '@/services/achievements'
import { isMastered, dayKey } from '@/services/srs'
import { levelInfo } from '@/services/level'
import { KANA_KEY, KANA_TOTAL, kanaLearned, type KanaProgress } from '@/features/kana/KanaPage'
import { BEST_KEY, type Bests } from '@/features/games/games'
import './Achievements.css'

const GOALS = [
  { n: 10, label: 'Nhẹ' },
  { n: 20, label: 'Vừa' },
  { n: 30, label: 'Chăm' },
  { n: 50, label: 'Cày' },
]

const WEEKDAYS = ['T2', '', 'T4', '', 'T6', '', 'CN']

export const AchievementsPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { knownCount, streak, todayCount, progress, get, xp } = useProgress()
  const { user } = useCloud()
  const [goal, setGoal] = useLocalStorage<number>('nihongo_daily_goal', 20)
  const [kanaProg] = useLocalStorage<KanaProgress>(KANA_KEY, { h: [], k: [] })
  const [gameBests] = useLocalStorage<Bests>(BEST_KEY, {})

  const lessonsDone = useMemo(
    () => LESSONS.filter((l) => lessonStats(l, get, progress.readings?.[l.id]).done).length,
    [get, progress.readings],
  )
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
  const groups = useMemo(() => {
    const m = new Map<string, Badge[]>()
    for (const b of badges) m.set(b.group, [...(m.get(b.group) ?? []), b])
    return [...m]
  }, [badges])
  const earned = badges.filter(badgeDone).length

  const days = progress.studyDays ?? []
  const best = Math.max(longestStreak(days), streak)
  const kanjiSeen = Object.keys(progress.kanji ?? {}).length
  const kanjiKnown = Object.values(progress.kanji ?? {}).filter(isMastered).length
  const lv = levelInfo(xp)

  // Lịch 13 tuần: cột là tuần (T2 → CN), hôm nay ở cột cuối
  const today = dayKey()
  const log = useMemo(
    () => ({ ...progress.dayLog, ...(progress.daily ? { [progress.daily.date]: Math.max(progress.daily.count, progress.dayLog?.[progress.daily.date] ?? 0) } : {}) }),
    [progress.dayLog, progress.daily],
  )
  const heat = useMemo(() => {
    const raw = studyHeat(days, log, 91)
    // Đệm đầu để ngày đầu tiên rơi đúng hàng thứ trong tuần
    const first = new Date(`${raw[0].day}T12:00:00`)
    const pad = (first.getDay() + 6) % 7
    return [...Array.from({ length: pad }, () => null), ...raw]
  }, [days, log])
  const weeks = Math.ceil(heat.length / 7)
  const months = Array.from({ length: weeks }, (_, w) => {
    const cell = heat.slice(w * 7, w * 7 + 7).find((c) => c)
    if (!cell) return ''
    const m = Number(cell.day.slice(5, 7))
    const prev = w > 0 ? heat.slice((w - 1) * 7, w * 7).find((c) => c) : null
    return !prev || Number(prev.day.slice(5, 7)) !== m ? `Th${m}` : ''
  })
  const studied91 = heat.filter((c) => c && c.level > 0).length

  const left = Math.max(0, goal - todayCount)
  const firstName = user?.name?.trim().split(/\s+/).pop()

  const stats = [
    { ico: '🔥', tone: 'sakura', value: streak, label: 'ngày liên tiếp' },
    { ico: '🏆', tone: 'gold', value: best, label: 'chuỗi dài nhất' },
    { ico: '📅', tone: 'accent', value: new Set(days).size, label: 'ngày đã học' },
    { ico: '語', tone: 'matcha', value: knownCount, label: 'từ đã thuộc', jp: true },
    { ico: '字', tone: 'sakura', value: kanjiKnown, label: kanjiSeen ? `chữ Hán thuộc / ${kanjiSeen} đã gặp` : 'chữ Hán đã thuộc', jp: true },
  ]

  return (
    <div className="ac-page">
      <header className="ac-head">
        <button className="kn-crumb ac-crumb" onClick={onBack}>
          <ArrowLeft size={16} /> Tổng quan <span>/ Thành tích</span>
        </button>
        <h1>Thành tích{firstName ? ` của ${firstName}` : ''}</h1>
        <span className="ac-level" title={`${lv.current}/${lv.needed} XP để lên cấp ${lv.level + 1}`}>
          ⭐ Cấp {lv.level}
          <span className="ac-level-bar">
            <i style={{ width: `${(lv.current / lv.needed) * 100}%` }} />
          </span>
          <small>
            {lv.current}/{lv.needed} XP
          </small>
        </span>
      </header>

      <div className="ac-stats">
        {stats.map((s) => (
          <div key={s.label} className="ac-stat">
            <span className={`ac-stat-ico ${s.tone} ${s.jp ? 'jp' : ''}`} aria-hidden="true">
              {s.ico}
            </span>
            <span>
              <b>{s.value}</b>
              <small>{s.label}</small>
            </span>
          </div>
        ))}
      </div>

      <div className="ac-grid">
        <section className="ac-card">
          <div className="ac-card-head">
            <h2>Lịch học 90 ngày</h2>
            <span>
              {studied91} ngày có học · đậm = học nhiều
            </span>
          </div>
          <div className="ac-cal" style={{ '--weeks': weeks } as React.CSSProperties}>
            <div className="ac-cal-main">
              <div className="ac-cal-months" aria-hidden="true">
                <span />
                {months.map((m, i) => (
                  <span key={i}>{m}</span>
                ))}
              </div>
              <div className="ac-cal-grid" role="img" aria-label={`Đã học ${studied91} ngày trong 90 ngày qua`}>
                {WEEKDAYS.map((d, i) => (
                  <span key={`d${i}`} className="ac-cal-day" aria-hidden="true">
                    {d}
                  </span>
                ))}
                {heat.map((c, i) =>
                  c ? (
                    <i
                      key={c.day}
                      className={`lv${c.level} ${c.day === today ? 'today' : ''}`}
                      title={`${c.day.split('-').reverse().join('/')}${c.level ? ` · ${c.count || 'có'} lượt ôn` : ' · chưa học'}`}
                    />
                  ) : (
                    <i key={`pad${i}`} className="pad" />
                  ),
                )}
              </div>
            </div>
          </div>
          <div className="ac-cal-legend">
            Ít <i className="lv0" /> <i className="lv1" /> <i className="lv2" /> <i className="lv3" /> <i className="lv4" /> Nhiều
          </div>
        </section>

        <section className="ac-card ac-goal">
          <h2>Mục tiêu mỗi ngày</h2>
          <div className="ac-goal-tama">
            <Mascot mood={left === 0 ? 'happy' : 'hello'} size={84} still />
            <p className="ac-say">
              {left === 0 ? (
                <>
                  Hôm nay đã đạt <b>{goal} lượt</b> rồi. Giỏi quá!
                </>
              ) : todayCount === 0 ? (
                <>
                  Hôm nay chưa học. Ôn <b>{goal} lượt</b> là đạt mục tiêu nhé!
                </>
              ) : (
                <>
                  Hôm nay còn <b>{left} lượt</b> là đạt mục tiêu rồi!
                </>
              )}
            </p>
          </div>
          <div className="ac-goal-bar">
            <span>
              <i style={{ width: `${Math.min(1, todayCount / goal) * 100}%` }} />
            </span>
            <b>
              {Math.min(todayCount, goal)}/{goal}
            </b>
          </div>
          <div className="ac-goal-pick" role="radiogroup" aria-label="Số lượt ôn mỗi ngày">
            {GOALS.map((g) => (
              <button key={g.n} role="radio" aria-checked={goal === g.n} className={goal === g.n ? 'on' : ''} onClick={() => setGoal(g.n)}>
                <b>{g.n}</b>
                <span>{g.label}</span>
              </button>
            ))}
          </div>
          <span className="ac-goal-note">lượt ôn mỗi ngày · đổi lúc nào cũng được</span>
        </section>
      </div>

      <section className="ac-badges">
        <div className="ac-card-head">
          <h2>Huy hiệu</h2>
          <span>
            <b>{earned}</b>/{badges.length} đã mở
          </span>
        </div>
        <div className="ac-badge-groups">
          {groups.map(([group, list]) => (
            <div key={group} className="ac-card ac-group">
              <h3>{group}</h3>
              {list.map((b) => {
                const done = badgeDone(b)
                const isJp = /^[぀-ヿ一-鿿]+$/.test(b.icon)
                return (
                  <div key={b.id} className={`ac-badge ${done ? 'on' : ''}`}>
                    <span className={`ac-badge-ico ${isJp ? 'jp' : ''}`} aria-hidden="true">
                      {b.icon}
                    </span>
                    <span className="ac-badge-text">
                      <b>{b.title}</b>
                      <small>{done || !b.unit ? b.goal : `Còn ${b.target - b.value} ${b.unit}`}</small>
                      {!done && (
                        <span className="ac-badge-bar" title={`${b.value}/${b.target}`}>
                          <i style={{ width: `${(b.value / b.target) * 100}%` }} />
                        </span>
                      )}
                    </span>
                    {done && <Check size={18} strokeWidth={3} className="ac-badge-check" aria-label="Đã mở" />}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
