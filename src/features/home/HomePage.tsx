import React, { useMemo, useState } from 'react'
import { Sparkles, Trophy, ArrowRight, Volume2, RotateCcw, Flame, CheckCircle2, Target, CalendarCheck, Play } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { WordImage } from '@/components/ui/WordImage'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { VOCABULARY, shuffle, speak } from '@/services/vocabularyService'
import { useProgress } from '@/hooks/useProgress'
import { LESSONS, lessonStats } from '@/services/lessons'
import { StudyReport } from './StudyReport'
import './HomePage.css'
import { COURSE, LEVEL } from '@/services/course'

interface HomePageProps {
  onNavigateToVocab: () => void
  onNavigateToQuiz: () => void
  onNavigateToLessons: () => void
  /** Người mới: mở thẳng Bài 1 */
  onStartFirstLesson: () => void
  onNavigate: (tab: 'lessons' | 'study' | 'kanji') => void
  /** Về trang Giáo trình để đổi khoá */
  onOpenCatalog: () => void
  /** Mở thẳng danh sách Ôn tập hôm nay */
  onOpenReview: () => void
  /** Mở thẳng một bài học */
  onOpenLesson: (id: string) => void
}

export const HomePage: React.FC<HomePageProps> = ({
  onNavigateToVocab,
  onNavigateToQuiz,
  onNavigateToLessons,
  onStartFirstLesson,
  onNavigate,
  onOpenCatalog,
  onOpenReview,
  onOpenLesson,
}) => {
  const { knownCount, streak, todayCount, dueIds, progress, get } = useProgress()
  /** Chưa học từ nào: chỉ cần một lối vào rõ ràng (Bài 1), chưa cần bảng thống kê toàn số 0 */
  const isNew = Object.keys(progress.words).length === 0 && todayCount === 0
  /** Bài tiếp theo trên lộ trình (như trang Giáo trình) */
  const nextLesson = useMemo(
    () => LESSONS.find((l) => !lessonStats(l, get, progress.readings?.[l.id]).done) ?? LESSONS[LESSONS.length - 1],
    [get, progress.readings],
  )
  const nextNum = LESSONS.indexOf(nextLesson) + 1
  const due = dueIds.length
  const [goal, setGoal] = useLocalStorage<number>('nihongo_daily_goal', 20)
  // Ưu tiên từ có ảnh; khoá chưa có ảnh (N4) thì lấy từ bất kỳ
  const [previewCards] = useState(() => {
    const withImage = VOCABULARY.filter((w) => w.image)
    return shuffle(withImage.length >= 12 ? withImage : VOCABULARY).slice(0, 12)
  })
  const goalPct = Math.min(1, todayCount / goal)
  const [currentCardIndex, setCurrentCardIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)

  const activeCard = previewCards[currentCardIndex]

  const handleNextCard = () => {
    setIsFlipped(false)
    setCurrentCardIndex((prev) => (prev + 1) % previewCards.length)
  }

  const handlePrevCard = () => {
    setIsFlipped(false)
    setCurrentCardIndex((prev) => (prev - 1 + previewCards.length) % previewCards.length)
  }

  const handleSpeak = (text: string, e: React.MouseEvent) => {
    e.stopPropagation()
    speak(text)
  }

  return (
    <div className="home-container">
      {/* Hero Section: ảnh nền đổi theo giao diện sáng / tối */}
      <section className={`hero-section ${isNew ? '' : 'returning'}`}>
        <div className="hero-bg" aria-hidden="true" />
        <div className="hero-content">
          <div className="hero-course">
            <span className="hero-tag">
              <Sparkles size={16} />
              <span>Đang học: {COURSE.name}</span>
            </span>
            <button className="hero-course-switch" onClick={onOpenCatalog}>
              Đổi khoá
            </button>
          </div>
          <h1 className="hero-heading">
            Chinh phục <br />
            <span className="hero-highlight">{VOCABULARY.length} từ vựng JLPT {LEVEL}</span>
          </h1>
          <p className="hero-description">
            {LESSONS.length} bài nhỏ theo chủ đề, có ảnh, câu ví dụ, mẹo nhớ và bài đọc. Ôn tập ngắt quãng giúp nhớ lâu.
            Không cần đăng ký — tiến độ được lưu ngay trên trình duyệt của bạn.
          </p>
          {!isNew && (
            <button className="hero-next" onClick={onNavigateToLessons}>
              Bài tiếp theo: <b>Bài {nextNum} · {nextLesson.title}</b>
            </button>
          )}
          <div className="hero-cta">
            {isNew ? (
              <>
                <Button size="lg" className="hero-btn-main" onClick={onStartFirstLesson}>
                  Bắt đầu Bài 1 · {LESSONS[0].title}
                  <ArrowRight size={18} />
                </Button>
                <Button size="lg" variant="outline" className="hero-btn-alt" icon={<Trophy size={18} />} onClick={onNavigateToQuiz}>
                  Tự luyện
                </Button>
                <Button size="lg" variant="ghost" className="hero-btn-ghost" onClick={onNavigateToVocab}>
                  Danh sách từ
                </Button>
              </>
            ) : (
              <>
                {/* Có từ đến hạn: ôn trước (mở thẳng danh sách ôn), học bài mới sau */}
                <Button size="lg" className="hero-btn-main" onClick={due > 0 ? onOpenReview : () => onOpenLesson(nextLesson.id)}>
                  {due > 0 ? `Ôn ${due} từ đến hạn` : `Học tiếp Bài ${nextNum}`}
                  <ArrowRight size={18} />
                </Button>
                {due > 0 ? (
                  <Button size="lg" variant="outline" className="hero-btn-alt" icon={<Play size={18} />} onClick={() => onOpenLesson(nextLesson.id)}>
                    Học tiếp Bài {nextNum}
                  </Button>
                ) : (
                  <Button size="lg" variant="outline" className="hero-btn-alt" icon={<Trophy size={18} />} onClick={onNavigateToQuiz}>
                    Tự luyện
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Interactive Flashcard Preview */}
        <div className="hero-visual">
          <div className="flashcard-wrapper">
            <div
              className={`flashcard-card ${isFlipped ? 'flipped' : ''}`}
              onClick={() => setIsFlipped(!isFlipped)}
            >
              <div className="card-face card-front">
                <div className="card-header-badge">
                  <span className="level-badge">{activeCard.level}</span>
                  <span className="category-badge">{activeCard.category}</span>
                </div>
                <div className="card-kanji">{activeCard.kanji || activeCard.kana}</div>
                {activeCard.kanji && <div className="card-kana">{activeCard.kana}</div>}
                <div className="card-hint">
                  <RotateCcw size={14} /> Nhấn để lật thẻ
                </div>
                <button
                  className="speech-btn"
                  onClick={(e) => handleSpeak(activeCard.kana, e)}
                  title="Nghe phát âm"
                >
                  <Volume2 size={20} />
                </button>
              </div>

              <div className="card-face card-back">
                <div className="card-header-badge">
                  <span className="romaji-badge">Romaji: {activeCard.romaji}</span>
                </div>
                <WordImage word={activeCard} credit className="card-photo" />
                <div className="card-meaning">{activeCard.meaningVi}</div>
                {activeCard.example && (
                  <div className="card-example">
                    <p className="jp-ex">{activeCard.example.japanese}</p>
                    <p className="vi-ex">{activeCard.example.vietnamese}</p>
                  </div>
                )}
                <div className="card-hint">
                  <RotateCcw size={14} /> Nhấn để xem chữ Hán
                </div>
              </div>
            </div>

            <div className="card-controls">
              <Button variant="ghost" size="sm" onClick={handlePrevCard}>
                Thẻ trước
              </Button>
              <span className="card-indicator">
                {currentCardIndex + 1} / {previewCards.length}
              </span>
              <Button variant="ghost" size="sm" onClick={handleNextCard}>
                Thẻ tiếp theo
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section: người mới chưa có số liệu thì ẩn (hiện lại ngay khi học từ đầu tiên) */}
      {!isNew && (
      <section className="stats-section">
        <div className="stat-card">
          <div className="goal-ring" style={{ '--pct': goalPct } as React.CSSProperties}>
            {goalPct >= 1 ? <CheckCircle2 size={26} /> : <Target size={24} />}
          </div>
          <div>
            <div className="stat-value">
              {Math.min(todayCount, goal)} <span className="stat-of">/ {goal}</span>
            </div>
            <div className="stat-label">{goalPct >= 1 ? 'Đã đạt mục tiêu hôm nay' : 'Lượt ôn hôm nay · mục tiêu'}</div>
            <div className="goal-chips" role="group" aria-label="Chọn mục tiêu mỗi ngày">
              {[10, 20, 50].map((g) => (
                <button
                  key={g}
                  className={`goal-chip ${goal === g ? 'active' : ''}`}
                  aria-pressed={goal === g}
                  onClick={() => setGoal(g)}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-box">
            <CalendarCheck size={24} />
          </div>
          <div className="stat-main">
            <div className="stat-value">
              {knownCount} <span className="stat-of">/ {VOCABULARY.length}</span>
            </div>
            <div className="stat-label" title="Tự tính theo lịch ôn: trả lời đúng 3 lần liên tiếp vào các ngày khác nhau">
              Từ đã thuộc ({Math.round((knownCount / VOCABULARY.length) * 100)}%)
            </div>
            <div className="stat-bar">
              <i style={{ width: `${(knownCount / VOCABULARY.length) * 100}%` }} />
            </div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-box">
            <Flame size={24} />
          </div>
          <div className="stat-main">
            <div className="stat-value">{streak} ngày</div>
            <div className="stat-label">Chuỗi ngày học liên tục</div>
          </div>
        </div>
      </section>
      )}

      {!isNew && <StudyReport onNavigate={onNavigate} />}
    </div>
  )
}
