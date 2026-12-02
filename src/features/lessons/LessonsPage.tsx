import React, { useMemo, useState } from 'react'
import { Brain, CheckCircle2, ClipboardCheck, GraduationCap, Play, Star, Trophy, CalendarClock } from 'lucide-react'
import { Button } from '@/components/ui/Button'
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
import { JLPT_SCALE } from '@/services/jlptExam'
import { useSessionState } from '@/hooks/useSessionState'
import './LessonsPage.css'

const REVIEW_MODES: { mode: StudyMode; label: string }[] = [
  { mode: 'quiz', label: 'Trắc nghiệm' },
  { mode: 'typing', label: 'Gõ đáp án' },
  { mode: 'flashcard', label: 'Thẻ ghi nhớ' },
]

export const LessonsPage: React.FC = () => {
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
  /** Điểm cao nhất (thang 180) */
  const examScore = (key: string) => {
    const v = progress.tests?.[key]
    return v === undefined ? undefined : Math.round(v * (JLPT_SCALE.language + JLPT_SCALE.listening))
  }
  // Vào bài nào cũng bắt đầu từ bước 1 (Học từ)
  const openLesson = (id: string | null) => {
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
        onExit={() => {
          setTestUnit(null)
          window.scrollTo({ top: 0 })
        }}
      />
    )

  return (
    <div className="lessons-container">
      <div className="lessons-header">
        <h1 className="lessons-title">Lộ trình N5</h1>
        <p className="lessons-sub">
          {LESSONS.length} bài nhỏ theo chủ đề · mỗi bài ~12 từ, có câu ví dụ, mẹo nhớ và bài đọc. Đã hoàn thành{' '}
          <b>
            {doneCount}/{LESSONS.length}
          </b>{' '}
          bài.
        </p>
      </div>

      <div className="lessons-top">
        <section className="review-card">
          <div className="review-icon">
            <Brain size={26} />
          </div>
          <div className="review-body">
            <h2>Ôn tập hôm nay</h2>
            {dueTotal > 0 ? (
              <p>
                Có {dueIds.length > 0 && <><b>{dueIds.length}</b> từ</>}
                {dueIds.length > 0 && dueKanji.length > 0 && ' và '}
                {dueKanji.length > 0 && <><b>{dueKanji.length}</b> chữ Hán</>} sắp quên cần ôn lại.
              </p>
            ) : (
              <p>
                Không có từ hay chữ Hán nào đến hạn 🎉
                {tomorrowCount > 0 && (
                  <span className="review-muted">
                    {' '}
                    <CalendarClock size={13} /> Ngày mai: {tomorrowCount} mục
                  </span>
                )}
              </p>
            )}
            <div className="chip-group">
              {REVIEW_MODES.map((m) => (
                <button
                  key={m.mode}
                  className={`chip ${reviewMode === m.mode ? 'active' : ''}`}
                  onClick={() => setReviewMode(m.mode)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <Button icon={<Play size={16} />} onClick={() => openReview(true)} disabled={dueTotal === 0}>
            Ôn ngay
          </Button>
        </section>

        <section className="continue-card">
          <span className="continue-label">Học tiếp</span>
          <h2>
            Bài {LESSONS.indexOf(nextLesson) + 1}: {nextLesson.title}
          </h2>
          <p>
            {nextLesson.unit} · {nextLesson.words.length} từ
          </p>
          <Button variant="secondary" icon={<Play size={16} />} onClick={() => openLesson(nextLesson.id)}>
            Vào học
          </Button>
        </section>
      </div>

      <section className="mock-card">
        <div className="mock-icon">
          <GraduationCap size={26} />
        </div>
        <div className="mock-body">
          <h2>Thi thử JLPT N5</h2>
          <p>
            Đề đầy đủ theo cấu trúc thi thật: 文字・語彙 (20 phút) · 文法・読解 (40 phút) · 聴解 (30 phút), chấm thang 180 điểm.
            Mỗi lần thi là một đề mới.
            {examScore('mock') !== undefined && (
              <>
                {' '}
                Điểm cao nhất: <b>{examScore('mock')}/180</b>.
              </>
            )}
          </p>
        </div>
        <Button variant="secondary" icon={<Play size={16} />} onClick={() => openExam('mock')}>
          Vào thi
        </Button>
      </section>

      <p className="srs-explain">
        💡 Mỗi lần bạn trả lời đúng, từ đó sẽ được hẹn ôn lại sau 1 → 3 → 7 → 14 → 30 → 60 ngày. Trả lời sai thì phải
        ôn lại ngay hôm nay. Chỉ cần ôn đều mục <b>Ôn tập hôm nay</b> là nhớ lâu.
      </p>

      {UNITS.map(({ unit, lessons }, ui) => (
        <section key={unit} className="unit">
          <div className="unit-head">
            <h2 className="unit-title">{unit}</h2>
            <button
              className={`unit-test-btn ${(examScore(`u${ui + 1}`) ?? 0) >= JLPT_SCALE.pass ? 'pass' : ''}`}
              onClick={() => openExam(ui)}
              title="Bài kiểm tra theo cấu trúc đề JLPT N5, mỗi lần một đề mới"
            >
              <ClipboardCheck size={15} /> Kiểm tra chủ đề
              {examScore(`u${ui + 1}`) !== undefined && <b>{examScore(`u${ui + 1}`)}/180</b>}
            </button>
          </div>
          <div className="lesson-grid">
            {lessons.map((l) => {
              const s = stats.get(l.id)!
              const n = LESSONS.indexOf(l) + 1
              const isNext = l.id === nextLesson.id
              return (
                <button
                  key={l.id}
                  className={`lesson-card ${s.done ? 'done' : ''} ${isNext ? 'next' : ''}`}
                  onClick={() => openLesson(l.id)}
                >
                  <span className="lc-num">{s.done ? <CheckCircle2 size={20} /> : n}</span>
                  <span className="lc-main">
                    <span className="lc-title">{l.title}</span>
                    <span className="lc-meta">
                      {s.learned}/{s.total} từ
                      {isNext && <span className="lc-badge">Học tiếp</span>}
                    </span>
                    <span className="lc-bar">
                      <span style={{ width: `${s.ratio * 100}%` }} />
                    </span>
                  </span>
                  <span className="lc-stars" title="⭐ học 80% · ⭐ học hết · ⭐ bài đọc đúng hết">
                    {[0, 1, 2].map((i) => (
                      <Star key={i} size={14} className={i < s.stars ? 'on' : ''} fill="currentColor" />
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ))}

      {doneCount === LESSONS.length && (
        <p className="all-done">
          <Trophy size={18} /> Bạn đã hoàn thành toàn bộ lộ trình N5. Tiếp tục ôn tập hằng ngày để giữ từ nhé!
        </p>
      )}
    </div>
  )
}
