import React, { useEffect, useState } from 'react'
import { Navbar, type TabId } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { HomePage } from '@/features/home/HomePage'
import { StudyPage } from '@/features/study/StudyPage'
import { LessonsPage } from '@/features/lessons/LessonsPage'
import { CoursesPage } from '@/features/courses/CoursesPage'
import { LookupPage, type LookupTab } from '@/features/lookup/LookupPage'
import { ReviewPage } from '@/features/lessons/ReviewPage'
import { KanaPage } from '@/features/kana/KanaPage'
import { AchievementsPage } from '@/features/achievements/AchievementsPage'
import { LandingPage } from '@/features/landing/LandingPage'
import { useSessionState } from '@/hooks/useSessionState'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { ProgressProvider } from '@/hooks/useProgress'
import { chooseCourse, hasChosenCourse, takeStartFirstLesson } from '@/services/course'
import { LESSONS } from '@/services/lessons'
import { useBackLayer } from '@/hooks/useBackLayer'
import type { ThemeMode } from '@/types'
import './App.css'

/** Mở thẳng Bài 1 (LessonsPage đọc bài đang mở từ localStorage khi dựng) */
const openFirstLesson = () => localStorage.setItem('nihongo_open_lesson', JSON.stringify(LESSONS[0].id))
// Vừa bấm "Bắt đầu học" một khoá khác: trang đã tải lại để nạp khoá mới → mở Bài 1 của khoá đó
if (takeStartFirstLesson()) openFirstLesson()

const prefersDark = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches

/** Tab cũ (trước khi gộp Tra cứu) → tab mới */
const normalizeTab = (t: string): TabId =>
  t === 'kanji' || t === 'vocab' ? 'lookup' : (['home', 'lessons', 'review', 'lookup', 'study', 'achievements'] as const).find((x) => x === t) ?? 'home'

export const App: React.FC = () => {
  const [theme, setTheme] = useLocalStorage<ThemeMode>('nihongo_theme', prefersDark() ? 'dark' : 'light')
  // Lần đầu vào app (chưa chọn khoá): mở trang Giáo trình để chọn khoá trước
  const [storedTab, setCurrentTab] = useLocalStorage<string>('nihongo_tab', hasChosenCourse() ? 'home' : 'lessons')
  const currentTab = normalizeTab(storedTab)
  const [lookupTab, setLookupTab] = useLocalStorage<LookupTab>(
    'nihongo_lookup',
    storedTab === 'kanji' ? 'kanji' : 'vocab',
  )
  /**
   * Tab Giáo trình: đã chọn khoá thì mở lộ trình (hoặc bài đang học dở) của khoá đó;
   * danh mục khoá chỉ hiện khi chưa chọn khoá hoặc khi bấm "Đổi khoá" / "Giáo trình" ở đường dẫn.
   */
  const [showCatalog, setShowCatalog] = useState(false)
  /** Đã chọn khoá chưa (state để chọn khoá xong thì vẽ lại ngay, kể cả khi đang ở sẵn tab Giáo trình) */
  const [chosen, setChosen] = useState(hasChosenCourse)
  /** Khoá Bảng chữ cái Kana (mở từ Giáo trình) */
  const [kanaOpen, setKanaOpen] = useSessionState('nihongo_kana_open', false)
  /** Trang giới thiệu: tự mở cho người mới (chưa chọn khoá), mở lại từ chân trang */
  const [landingOpen, setLandingOpen] = useState(() => !hasChosenCourse())

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const selectTab = (tab: TabId) => {
    setShowCatalog(false)
    setKanaOpen(false)
    setCurrentTab(tab)
    window.scrollTo({ top: 0 })
  }
  const openLookup = (tab: LookupTab) => {
    setLookupTab(tab)
    selectTab('lookup')
  }
  /** Mở lộ trình khoá đang học (từ Tổng quan, Đánh giá học tập…) */
  const openRoadmap = () => selectTab('lessons')
  /** Mở danh mục khoá để đổi khoá */
  const openCatalog = () => {
    selectTab('lessons')
    setShowCatalog(true)
  }
  /** Chọn khoá ở trang Giáo trình: vào Tổng quan, lộ trình, hoặc thẳng Bài 1 (khoá chưa học) */
  const openCourse = (id: string, dest: 'home' | 'roadmap' | 'start') => {
    if (!chooseCourse(id, dest)) return
    setChosen(true)
    if (dest === 'home') return selectTab('home')
    if (dest === 'start') openFirstLesson()
    openRoadmap()
  }

  // Nút Quay lại: đang ở danh mục khoá → về lộ trình; đang ở tab khác → về Tổng quan
  const catalogOpen = currentTab === 'lessons' && (showCatalog || !chosen)
  useBackLayer(chosen && currentTab === 'lessons' && showCatalog, () => {
    setShowCatalog(false)
    window.scrollTo({ top: 0 })
  }, 2)
  useBackLayer(chosen && currentTab !== 'home', () => selectTab('home'), 1)
  useBackLayer(currentTab === 'lessons' && kanaOpen, () => {
    setKanaOpen(false)
    window.scrollTo({ top: 0 })
  }, 3)
  const openKana = () => {
    setKanaOpen(true)
    window.scrollTo({ top: 0 })
  }
  const closeLanding = () => {
    setLandingOpen(false)
    window.scrollTo({ top: 0 })
  }
  useBackLayer(chosen && landingOpen, closeLanding, 2)
  const openLanding = () => {
    setLandingOpen(true)
    window.scrollTo({ top: 0 })
  }

  if (landingOpen)
    return (
      <ProgressProvider>
        <div className="app-layout app-layout--landing">
          <main>
            <LandingPage
              onStart={(id) => {
                setLandingOpen(false)
                openCourse(id, 'start')
              }}
              onBrowse={() => {
                setLandingOpen(false)
                openCatalog()
              }}
            />
          </main>
          <Footer />
        </div>
      </ProgressProvider>
    )

  return (
    <ProgressProvider>
      <div className="app-layout">
        <Navbar
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          currentTab={currentTab}
          onSelectTab={selectTab}
        />

        <main className="main-content">
          {currentTab === 'home' && (
            <HomePage
              onNavigateToVocab={() => openLookup('vocab')}
              onNavigateToQuiz={() => selectTab('study')}
              onNavigateToLessons={openRoadmap}
              onStartFirstLesson={() => {
                openFirstLesson()
                openRoadmap()
              }}
              onOpenCatalog={openCatalog}
              onOpenReview={() => selectTab('review')}
              onOpenLesson={(id) => {
                sessionStorage.setItem('nihongo_open_exam', 'null')
                localStorage.setItem('nihongo_open_lesson', JSON.stringify(id))
                openRoadmap()
              }}
              onNavigate={(t) => (t === 'kanji' ? openLookup('kanji') : t === 'lessons' ? openRoadmap() : selectTab(t))}
              onOpenAchievements={() => selectTab('achievements')}
            />
          )}
          {currentTab === 'lessons' &&
            (kanaOpen ? (
              <KanaPage
                onBack={() => {
                  setKanaOpen(false)
                  window.scrollTo({ top: 0 })
                }}
              />
            ) : catalogOpen ? (
              <CoursesPage onOpenCourse={openCourse} onOpenKana={openKana} />
            ) : (
              <LessonsPage onOpenCatalog={openCatalog} onOpenKana={openKana} />
            ))}
          {currentTab === 'review' && <ReviewPage onExit={() => selectTab('home')} />}
          {currentTab === 'lookup' && <LookupPage tab={lookupTab} onTabChange={setLookupTab} />}
          {currentTab === 'study' && <StudyPage />}
          {currentTab === 'achievements' && <AchievementsPage onBack={() => selectTab('home')} />}
        </main>

        <Footer onOpenAbout={openLanding} />
      </div>
    </ProgressProvider>
  )
}

export default App
