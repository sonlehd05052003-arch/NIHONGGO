import { KanaCard } from '@/features/kana/KanaCard'
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, ArrowRight, CalendarClock, Check, Clock, Flag, Star, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Mascot } from '@/components/mascot/Mascot'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useKanjiList } from '@/hooks/useKanjiList'
import type { KanjiItem } from '@/services/kanji'
import { KanjiQuiz } from '@/features/kanji/KanjiQuiz'
import { useProgress } from '@/hooks/useProgress'
import { LESSONS, UNITS, lessonStats, lessonWords, wordById } from '@/services/lessons'
import { addDays, dayKey } from '@/services/srs'
import { shuffle } from '@/services/vocabularyService'
import type { QuizDirection, StudyMode, VocabularyItem } from '@/types'
import { StudySession, type Session } from '@/features/study/StudySession'
import { continueDeck } from '@/features/study/SessionSettings'
import { LessonDetail } from './LessonDetail'
import { ReviewList } from './ReviewList'
import { ExamView } from '@/features/exam/ExamView'
import { JLPT_SCALE, MOCK_MINUTES } from '@/services/jlptExam'
import { COURSE, LEVEL, MOCK_KEY, unitKey } from '@/services/course'
import { PHOTO_CREDITS, PHOTO_PLACES, photoStyle, unitPhoto } from '@/courses/registry'
import '@/features/courses/CoursesPage.css'
import { useSessionState } from '@/hooks/useSessionState'
import { useBackLayer } from '@/hooks/useBackLayer'
import './LessonsPage.css'
import './Roadmap.css'

/** Ba phần của đề thi thử */
const MOCK_PARTS = ['文字・語彙', '文法・読解', '聴解']

interface Props {
  /** Về danh mục khoá học */
  onOpenCatalog: () => void
  onOpenKana: () => void
}

export const LessonsPage: React.FC<Props> = ({ onOpenCatalog, onOpenKana }) => {
  const { get, progress, dueIds, reachedIds, kanjiDue } = useProgress()
  const allKanji = useKanjiList()
  const [openId, setOpenId] = useLocalStorage<string | null>('nihongo_open_lesson', null)
  const [reviewMode, setReviewMode] = useLocalStorage<StudyMode>('nihongo_review_mode', 'quiz')
  const [session, setSession] = useState<(Session & { direction: QuizDirection }) | null>(null)
  /** Đang làm bài kiểm tra chủ đề (chỉ số chủ đề) hoặc thi thử N5 */
  const [testUnit, setTestUnit] = useSessionState<number | 'mock' | null>('nihongo_open_exam', null)
  const openExam = (t: number | 'mock') => {
    setTestUnit(t)
    window.scrollTo({ top: 0 })
  }
  /**
   * Thoát bài học / bài kiểm tra chương: quay về đúng dòng đó trên lộ trình (48 bài, trang rất dài)
   * thay vì lên đầu trang — học tới bài 30 không phải cuộn lại mỗi lần.
   */
  const returnTo = useRef<string | null>(null)
  const closeExam = () => {
    if (typeof testUnit === 'number') returnTo.current = `exam-${testUnit}`
    setTestUnit(null)
    window.scrollTo({ top: 0 })
  }
  /** Điểm cao nhất (thang 180) */
  const examScore = (key: string) => {
    const v = progress.tests?.[key]
    return v === undefined ? undefined : Math.round(v * (JLPT_SCALE.language + JLPT_SCALE.listening))
  }
  // Vào bài nào cũng bắt đầu từ bước 1 (Học từ)
  const openLesson = (id: string | null) => {
    if (id === null && openId) returnTo.current = openId
    setSession(null)
    setOpenId(id)
    window.scrollTo({ top: 0 })
  }

  const stats = useMemo(
    () => new Map(LESSONS.map((l) => [l.id, lessonStats(l, get, progress.readings?.[l.id])])),
    [get, progress.readings],
  )
  const nextLesson = LESSONS.find((l) => !stats.get(l.id)!.done) ?? LESSONS[LESSONS.length - 1]
  const doneCount = LESSONS.filter((l) => stats.get(l.id)!.done).length
  /** Chương chứa bài tiếp theo; chương đang xem trên lộ trình (mặc định chương đó) */
  const nextUnit = UNITS.findIndex((u) => u.lessons.includes(nextLesson))
  const [viewUnit, setViewUnit] = useSessionState<number | null>('nihongo_view_unit', null)

  // Số từ đến hạn ngày mai (để người học biết trước khối lượng)
  const tomorrowCount = useMemo(() => {
    const t = dayKey()
    const tm = addDays(1)
    const inTomorrow = (p: { srs?: { due: string } }) => !!p.srs && p.srs.due > t && p.srs.due <= tm
    return (
      Object.entries(progress.words).filter(([id, p]) => reachedIds.has(id) && inTomorrow(p)).length +
      Object.values(progress.kanji ?? {}).filter(inTomorrow).length
    )
  }, [progress.words, progress.kanji, reachedIds])

  const start = (
    mode: StudyMode,
    deck: VocabularyItem[],
    direction: QuizDirection = 'jp-vi',
    fullDeck?: VocabularyItem[],
  ) => {
    if (deck.length < (mode === 'match' ? 2 : 1)) return
    setSession({ mode, deck, fullDeck, direction, key: Date.now() })
    window.scrollTo({ top: 0 })
  }

  /** Đang xem danh sách từ cần ôn (bấm "Ôn ngay") */
  const [reviewOpen, setReviewOpen] = useSessionState('nihongo_review_open', false)
  const dueWords = useMemo(
    () => dueIds.map(wordById).filter((w): w is VocabularyItem => !!w),
    [dueIds],
  )
  const dueKanji = useMemo(() => {
    const byChar = new Map((allKanji ?? []).map((k) => [k.c, k]))
    return kanjiDue.map((c) => byChar.get(c)).filter((k): k is KanjiItem => !!k)
  }, [allKanji, kanjiDue])
  const dueTotal = dueIds.length + dueKanji.length
  /** Đang ôn chữ Hán đến hạn (danh sách chữ) */
  const [kanjiReview, setKanjiReview] = useSessionState<string[] | null>('nihongo_review_kanji', null)
  const openReview = (open: boolean) => {
    setReviewOpen(open)
    window.scrollTo({ top: 0 })
  }

  const openIdx = LESSONS.findIndex((l) => l.id === openId)
  const open = openIdx >= 0 ? LESSONS[openIdx] : null

  // Nút Quay lại của trình duyệt / điện thoại: đóng lần lượt phiên luyện tập → bài học / bài kiểm tra / danh sách ôn
  useBackLayer(!!open, () => openLesson(null), 2)
  useBackLayer(testUnit !== null, closeExam, 2)

  // Vừa thoát bài / bài kiểm tra và lộ trình đã hiện lại: cuộn tới dòng đó
  const roadmapShown = !open && !session && !kanjiReview && !reviewOpen && testUnit === null
  useLayoutEffect(() => {
    if (!roadmapShown || !returnTo.current) return
    document.querySelector(`[data-return="${returnTo.current}"]`)?.scrollIntoView({ block: 'center' })
    returnTo.current = null
  }, [roadmapShown])
  useBackLayer(reviewOpen, () => openReview(false), 2)
  useBackLayer(!!kanjiReview, () => {
    setKanjiReview(null)
    window.scrollTo({ top: 0 })
  }, 3)
  useBackLayer(!!session, () => {
    setSession(null)
    window.scrollTo({ top: 0 })
  }, 4)

  const sessionView = session && (
    <StudySession
      session={session}
      direction={session.direction}
      onExit={() => setSession(null)}
      onRestart={(deck, fullDeck) => start(session.mode, shuffle(deck), session.direction, fullDeck)}
      onChangeSettings={(v, remaining) => {
        const full = session.fullDeck ?? session.deck
        // Đổi cách luyện → học tiếp các từ còn lại; chỉ đổi chiều hỏi → lượt đang chạy tự đổi tại chỗ
        if (v.mode !== session.mode) start(v.mode, continueDeck(remaining, full, v.mode), v.direction, full)
        else setSession({ ...session, direction: v.direction })
      }}
    />
  )

  if (open) {
    return (
      <>
        {sessionView}
        {/* Giữ trang bài học trong DOM để quay lại đúng bước đang làm */}
        <div className="lessons-container ld-page" hidden={!!session}>
          <LessonDetail
            key={open.id}
            lesson={open}
            index={openIdx}
            onBack={() => openLesson(null)}
            onNext={
              openIdx < LESSONS.length - 1
                ? () => openLesson(LESSONS[openIdx + 1].id)
                : undefined
            }
            nextTitle={openIdx < LESSONS.length - 1 ? LESSONS[openIdx + 1].title : undefined}
            onPractice={(mode, direction, words) => start(mode, shuffle(words ?? lessonWords(open)), direction)}
          />
        </div>
      </>
    )
  }

  if (sessionView) return sessionView
  if (kanjiReview && allKanji) {
    const byChar = new Map(allKanji.map((k) => [k.c, k]))
    const set = kanjiReview.map((c) => byChar.get(c)).filter((k): k is KanjiItem => !!k)
    return (
      <div className="kj-container">
        <KanjiQuiz set={set} all={allKanji} title="Ôn chữ Hán" onExit={() => setKanjiReview(null)} />
      </div>
    )
  }
  if (reviewOpen)
    return (
      <ReviewList
        words={dueWords}
        kanji={dueKanji}
        mode={reviewMode}
        onModeChange={setReviewMode}
        onStart={(deck) => start(reviewMode, shuffle(deck), 'mixed')}
        onStartKanji={(chars) => {
          setKanjiReview(shuffle(chars))
          window.scrollTo({ top: 0 })
        }}
        onBack={() => openReview(false)}
      />
    )
  if (testUnit !== null)
    return (
      <ExamView
        key={testUnit}
        kind={testUnit === 'mock' ? 'mock' : 'unit'}
        unitIndex={testUnit === 'mock' ? 0 : testUnit}
        onExit={closeExam}
      />
    )

  const unitIdx = Math.min(Math.max(viewUnit ?? nextUnit, 0), UNITS.length - 1)
  const { unit, lessons } = UNITS[unitIdx]
  const unitScore = examScore(unitKey(unitIdx))
  const unitDone = lessons.filter((l) => stats.get(l.id)!.done).length
  const unitState = unitDone === lessons.length ? 'done' : unitIdx === nextUnit ? 'now' : unitDone > 0 ? 'now' : 'todo'
  const unitsDone = UNITS.filter((u) => u.lessons.every((l) => stats.get(l.id)!.done)).length
  const wordsLearned = LESSONS.reduce((n, l) => n + stats.get(l.id)!.learned, 0)
  const mockBest = examScore(MOCK_KEY)
  const pickUnit = (i: number) => {
    setViewUnit(i)
    document.getElementById('gt-unit')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="lessons-container gt">
      <header className="gt-head">
        <div>
          <button className="gt-crumb" onClick={onOpenCatalog}>
            Giáo trình
          </button>
          <h1>
            {COURSE.name}
            {COURSE.status === 'growing' && <span className="gt-tag">Đang bổ sung</span>}
          </h1>
        </div>
        <button className="gt-switch" onClick={onOpenCatalog}>
          <ArrowLeftRight size={16} /> Đổi khoá
        </button>
      </header>

      <div className="gt-top">
        <section className="gt-unit" id="gt-unit" aria-labelledby="gt-unit-title">
          <div className="gt-unit-photo" style={photoStyle(unitPhoto(COURSE, unit, unitIdx))}>
            <span className="photo-place">{PHOTO_PLACES[unitPhoto(COURSE, unit, unitIdx)]}</span>
            <div className="gt-unit-text">
              <span className={`gt-state ${unitState}`}>
                {unitState === 'done' ? 'Đã xong' : unitState === 'now' ? 'Đang học' : 'Chưa học'}
              </span>
              <h2 id="gt-unit-title">
                Chương {unitIdx + 1} · {unit}
              </h2>
            </div>
            <span className="gt-unit-count">
              {unitDone}/{lessons.length} bài
            </span>
          </div>

          <ol className="gt-rows">
            {lessons.map((l) => {
              const s = stats.get(l.id)!
              const n = LESSONS.indexOf(l) + 1
              const state = s.done ? 'done' : l.id === nextLesson.id ? 'now' : 'todo'
              return (
                <li key={l.id}>
                  <button className={`gt-row ${state}`} data-return={l.id} onClick={() => openLesson(l.id)}>
                    <span className="gt-dot">{s.done ? <Check size={22} strokeWidth={3} /> : n}</span>
                    <span className="gt-row-main">
                      <span className="gt-row-title">
                        Bài {n} · {l.title}
                      </span>
                      <span className="gt-row-sub">
                        {state === 'todo' && s.learned === 0 ? `${s.total} từ` : `${s.learned}/${s.total} từ đã học`}
                      </span>
                    </span>
                    {s.stars > 0 && (
                      <span className="gt-stars" title="⭐ học 80% · ⭐ học hết · ⭐ bài đọc đúng hết">
                        {[0, 1, 2].map((i) => (
                          <Star key={i} size={14} className={i < s.stars ? 'on' : ''} fill="currentColor" />
                        ))}
                      </span>
                    )}
                    {state === 'now' ? (
                      <span className="gt-go">{s.learned > 0 ? 'Học tiếp' : 'Bắt đầu'}</span>
                    ) : (
                      <ArrowRight size={18} className="gt-arrow" aria-hidden="true" />
                    )}
                  </button>
                </li>
              )
            })}
          </ol>

          <button
            className={`gt-test ${unitScore !== undefined && unitScore >= JLPT_SCALE.pass ? 'pass' : ''}`}
            data-return={`exam-${unitIdx}`}
            onClick={() => openExam(unitIdx)}
            title={`Bài kiểm tra theo cấu trúc đề JLPT ${LEVEL}, mỗi lần một đề mới`}
          >
            <span className="gt-test-icon">
              <Flag size={20} />
            </span>
            <span className="gt-row-main">
              <span className="gt-row-title">Kiểm tra chương {unitIdx + 1}</span>
              <span className="gt-row-sub">
                {unitDone < lessons.length
                  ? `Nên làm sau khi xong ${lessons.length} bài · thang 180 điểm như đề thật`
                  : 'Đề kiểu JLPT: từ vựng, ngữ pháp · đọc, nghe · thang 180 điểm'}
              </span>
            </span>
            <span className="gt-test-score">{unitScore !== undefined ? `${unitScore}/180` : 'Làm bài'}</span>
          </button>
        </section>

        <aside className="gt-side">
          <section className="gt-card gt-review">
            <div className="gt-review-head">
              <Mascot mood={dueTotal > 0 ? 'think' : 'sleep'} size={64} still />
              <div>
                <h2>Ôn tập</h2>
                <p>
                  {dueTotal > 0 ? (
                    <>
                      {dueIds.length > 0 && <b>{dueIds.length} từ</b>}
                      {dueIds.length > 0 && dueKanji.length > 0 && ' và '}
                      {dueKanji.length > 0 && <b>{dueKanji.length} chữ Hán</b>} sắp quên
                    </>
                  ) : (
                    <>
                      Hôm nay không có mục nào đến hạn
                      {tomorrowCount > 0 && (
                        <span className="gt-muted">
                          {' '}
                          · <CalendarClock size={13} /> mai {tomorrowCount} mục
                        </span>
                      )}
                    </>
                  )}
                </p>
              </div>
            </div>
            <Button variant="gold" fullWidth onClick={() => openReview(true)} disabled={dueTotal === 0}>
              Ôn ngay
            </Button>
          </section>

          <section className="gt-card gt-mock">
            <span className="gt-mock-tag">Thi thử</span>
            <h2>Đề JLPT {LEVEL} đầy đủ</h2>
            <ul>
              {MOCK_PARTS.map((p, i) => (
                <li key={p}>
                  <Clock size={15} aria-hidden="true" />
                  <span className="jp">{p}</span> · {MOCK_MINUTES[i]} phút
                </li>
              ))}
            </ul>
            <p>
              Đỗ: từ {JLPT_SCALE.pass}/180 điểm
              {mockBest !== undefined && (
                <>
                  {' '}
                  · cao nhất <b>{mockBest}</b>
                </>
              )}
            </p>
            <button className="gt-mock-btn" onClick={() => openExam('mock')}>
              Vào thi
            </button>
          </section>

          <section className="gt-card gt-progress">
            <div className="gt-progress-head">
              <h2>Tiến độ {LEVEL}</h2>
              <b>
                {doneCount}/{LESSONS.length}
              </b>
            </div>
            <span className="gt-bar">
              <span style={{ width: `${(doneCount / LESSONS.length) * 100}%` }} />
            </span>
            <p>
              {unitsDone} chương đã xong · {wordsLearned} từ đã học
            </p>
          </section>

          <KanaCard onOpen={onOpenKana} compact />
        </aside>
      </div>

      <h2 className="gt-section">Các chương</h2>
      <div className="gt-units">
        {UNITS.map((u, i) => {
          const done = u.lessons.filter((l) => stats.get(l.id)!.done).length
          const all = done === u.lessons.length
          const photo = unitPhoto(COURSE, u.unit, i)
          return (
            <button
              key={u.unit}
              className={`gt-unit-card${i === unitIdx ? ' on' : ''}${all ? ' done' : ''}`}
              aria-pressed={i === unitIdx}
              onClick={() => pickUnit(i)}
            >
              <span className="gt-unit-card-photo" style={photoStyle(photo)}>
                {all && (
                  <span className="gt-done-tag">
                    <Check size={13} strokeWidth={3} /> Xong
                  </span>
                )}
                {!all && i === nextUnit && <span className="gt-now-tag">Đang học</span>}
              </span>
              <span className="gt-unit-card-body">
                <small>Chương {i + 1}</small>
                <b>{u.unit}</b>
                <span className="gt-unit-card-bar">
                  <span className="gt-bar">
                    <span style={{ width: `${(done / u.lessons.length) * 100}%` }} />
                  </span>
                  {done}/{u.lessons.length}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      {doneCount === LESSONS.length && (
        <p className="all-done">
          <Trophy size={18} /> Bạn đã hoàn thành toàn bộ lộ trình {LEVEL}. Tiếp tục ôn tập hằng ngày để giữ từ nhé!
        </p>
      )}

      <p className="photo-credits">{PHOTO_CREDITS}</p>
    </div>
  )
}
