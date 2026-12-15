import React, { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Brain, Check, ChevronRight, ClipboardCheck, GraduationCap, Play, Star, Trophy, CalendarClock } from 'lucide-react'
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
import { LessonDetail } from './LessonDetail'
import { ReviewList } from './ReviewList'
import { ExamView } from '@/features/exam/ExamView'
import { JLPT_SCALE, MOCK_MINUTES } from '@/services/jlptExam'
import { COURSE, LEVEL, MOCK_KEY, unitKey } from '@/services/course'
import { COURSE_GROUPS, PHOTO_CREDITS, PHOTO_PLACES, photoStyle, unitPhoto } from '@/courses/registry'
import '@/features/courses/CoursesPage.css'
import { useSessionState } from '@/hooks/useSessionState'
import { useBackLayer } from '@/hooks/useBackLayer'
import './LessonsPage.css'

const REVIEW_MODES: { mode: StudyMode; label: string }[] = [
  { mode: 'quiz', label: 'Trắc nghiệm' },
  { mode: 'typing', label: 'Gõ đáp án' },
  { mode: 'flashcard', label: 'Thẻ ghi nhớ' },
]

interface Props {
  /** Về danh mục khoá học */
  onOpenCatalog: () => void
}

export const LessonsPage: React.FC<Props> = ({ onOpenCatalog }) => {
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
    />
  )

  if (open) {
    return (
      <>
        {sessionView}
        {/* Giữ trang bài học trong DOM để quay lại đúng bước đang làm */}
        <div className="lessons-container" hidden={!!session}>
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
            onPractice={(mode, direction) => start(mode, shuffle(lessonWords(open)), direction)}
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

  return (
    <div className="lessons-container">
      <nav className="course-crumbs" aria-label="Vị trí">
        <button onClick={onOpenCatalog}>Giáo trình</button>
        <ChevronRight size={14} aria-hidden="true" />
        <span>{COURSE_GROUPS.find((g) => g.id === COURSE.group)?.title}</span>
        <ChevronRight size={14} aria-hidden="true" />
        <b>{COURSE.name}</b>
      </nav>

      <section className="course-banner" style={photoStyle(COURSE.photo)}>
        <span className="photo-place">{PHOTO_PLACES[COURSE.photo]}</span>
        <div className="course-banner-inner">
          <span className="course-banner-glyph jp">{COURSE.glyph}</span>
          <div className="course-banner-main">
            <div className="course-banner-title">
              <h1>{COURSE.name}</h1>
              {COURSE.status === 'growing' && <span className="course-tag">Đang bổ sung</span>}
            </div>
            <p>
              {LESSONS.length} bài nhỏ theo chủ đề · mỗi bài ~12 từ, có câu ví dụ, mẹo nhớ và bài đọc.
            </p>
            <span className="course-banner-next">
              {doneCount === LESSONS.length ? 'Đã học hết · bài cuối' : 'Bài tiếp theo'}:{' '}
              <b>
                Bài {LESSONS.indexOf(nextLesson) + 1} · {nextLesson.title}
              </b>
            </span>
            {COURSE.status === 'growing' && (
              <span className="course-banner-note">
                Các bài tiếp theo sẽ được thêm dần và giữ nguyên tiến độ của bạn.
              </span>
            )}
            <div className="cc-progress">
              <span className="cc-bar">
                <span style={{ width: `${(doneCount / LESSONS.length) * 100}%` }} />
              </span>
              <span>
                {doneCount}/{LESSONS.length} bài
              </span>
            </div>
          </div>
          <button className="courses-btn primary" onClick={() => openLesson(nextLesson.id)}>
            <Play size={16} /> Học tiếp
          </button>
        </div>
      </section>

      <div className="rm-quick">
        <section className="rm-card review">
          <div className="rm-card-head">
            <span className="rm-icon">
              <Brain size={22} />
            </span>
            <div className="rm-card-text">
              <h2>Ôn tập hôm nay</h2>
              <p title="Trả lời đúng: hẹn ôn lại sau 1 → 3 → 7 → 14 → 30 → 60 ngày. Sai thì ôn lại ngay hôm nay.">
                {dueTotal > 0 ? (
                  <>
                    {dueIds.length > 0 && <b>{dueIds.length} từ</b>}
                    {dueIds.length > 0 && dueKanji.length > 0 && ' và '}
                    {dueKanji.length > 0 && <b>{dueKanji.length} chữ Hán</b>} sắp quên cần ôn
                  </>
                ) : (
                  <>
                    Không có mục nào đến hạn
                    {tomorrowCount > 0 && (
                      <span className="review-muted">
                        {' '}
                        · <CalendarClock size={13} /> mai {tomorrowCount} mục
                      </span>
                    )}
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="rm-card-foot">
            <div className="rm-chips" role="group" aria-label="Cách ôn">
              {REVIEW_MODES.map((m) => (
                <button
                  key={m.mode}
                  className={reviewMode === m.mode ? 'on' : ''}
                  aria-pressed={reviewMode === m.mode}
                  onClick={() => setReviewMode(m.mode)}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <button className="courses-btn primary sm" onClick={() => openReview(true)} disabled={dueTotal === 0}>
              <Play size={15} /> Ôn ngay
            </button>
          </div>
        </section>

        <section className="rm-card mock">
          <div className="rm-card-head">
            <span className="rm-icon">
              <GraduationCap size={22} />
            </span>
            <div className="rm-card-text">
              <h2>Thi thử JLPT {LEVEL}</h2>
              <p>
                3 phần · {MOCK_MINUTES[0]} + {MOCK_MINUTES[1]} + {MOCK_MINUTES[2]} phút · thang 180, mỗi lần một đề mới
              </p>
            </div>
          </div>
          <div className="rm-card-foot">
            <span className="rm-score">
              Điểm cao nhất: <b>{examScore(MOCK_KEY) !== undefined ? `${examScore(MOCK_KEY)}/180` : 'chưa làm'}</b>
            </span>
            <button className="courses-btn sm" onClick={() => openExam('mock')}>
              <Play size={15} /> Vào thi
            </button>
          </div>
        </section>
      </div>

      {UNITS.map(({ unit, lessons }, ui) => {
        const score = examScore(unitKey(ui))
        const unitDone = lessons.filter((l) => stats.get(l.id)!.done).length
        return (
          <section key={unit} className="unit-card">
            <div className="unit-photo" style={photoStyle(unitPhoto(COURSE, unit, ui))}>
              <span className="unit-photo-text">
                <small>CHƯƠNG {ui + 1}</small>
                <strong>{unit}</strong>
              </span>
              <span className="unit-photo-meta">
                {unitDone}/{lessons.length} bài
              </span>
            </div>
            <ol className="lesson-rows">
              {lessons.map((l) => {
                const s = stats.get(l.id)!
                const n = LESSONS.indexOf(l) + 1
                const state = s.done ? 'done' : l.id === nextLesson.id ? 'now' : 'todo'
                return (
                  <li key={l.id}>
                    <button className={`lesson-row ${state}`} data-return={l.id} onClick={() => openLesson(l.id)}>
                      <span className="lr-dot">{s.done ? <Check size={18} strokeWidth={3} /> : n}</span>
                      <span className="lr-main">
                        <span className="lr-title">{l.title}</span>
                        <span className="lr-sub">
                          {s.learned}/{s.total} từ
                          <span className="lr-stars" title="⭐ học 80% · ⭐ học hết · ⭐ bài đọc đúng hết">
                            {[0, 1, 2].map((i) => (
                              <Star key={i} size={12} className={i < s.stars ? 'on' : ''} fill="currentColor" />
                            ))}
                          </span>
                        </span>
                      </span>
                      <span className="lr-cta">{state === 'done' ? 'Ôn lại' : state === 'now' ? 'Học tiếp' : 'Bắt đầu'}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
            <button
              className={`unit-test-row ${score !== undefined && score >= JLPT_SCALE.pass ? 'pass' : ''}`}
              data-return={`exam-${ui}`}
              onClick={() => openExam(ui)}
              title={`Bài kiểm tra theo cấu trúc đề JLPT ${LEVEL}, mỗi lần một đề mới`}
            >
              <span className="lr-dot">
                <ClipboardCheck size={18} />
              </span>
              <span className="lr-main">
                <span className="lr-title">Kiểm tra chương {ui + 1}</span>
                <span className="lr-sub">Đề kiểu JLPT 3 phần: từ vựng, ngữ pháp · đọc, nghe</span>
              </span>
              <span className="lr-score">{score !== undefined ? `${score}/180` : 'Chưa làm'}</span>
              <span className="lr-cta">Làm bài</span>
            </button>
          </section>
        )
      })}

      {doneCount === LESSONS.length && (
        <p className="all-done">
          <Trophy size={18} /> Bạn đã hoàn thành toàn bộ lộ trình {LEVEL}. Tiếp tục ôn tập hằng ngày để giữ từ nhé!
        </p>
      )}

      <p className="photo-credits">{PHOTO_CREDITS}</p>
    </div>
  )
}
