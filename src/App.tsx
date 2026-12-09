import React, { useEffect, useState } from 'react'
import { Navbar, type TabId } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { HomePage } from '@/features/home/HomePage'
import { StudyPage } from '@/features/study/StudyPage'
import { LessonsPage } from '@/features/lessons/LessonsPage'
import { CoursesPage } from '@/features/courses/CoursesPage'
import { LookupPage, type LookupTab } from '@/features/lookup/LookupPage'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { ProgressProvider } from '@/hooks/useProgress'
import { chooseCourse, hasChosenCourse, takeOpenRoadmap } from '@/services/course'
import type { ThemeMode } from '@/types'
import './App.css'

const prefersDark = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches

/** Tab cũ (trước khi gộp Tra cứu) → tab mới */
const normalizeTab = (t: string): TabId =>
  t === 'kanji' || t === 'vocab' ? 'lookup' : (['home', 'lessons', 'lookup', 'study'] as const).find((x) => x === t) ?? 'home'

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
   * Tab Giáo trình: trang chính là danh sách khoá; chọn khoá thì mở lộ trình của khoá đó.
   * Mở thẳng lộ trình khi vừa đổi khoá (tải lại trang) hoặc đang học dở một bài.
   */
  const [showRoadmap, setShowRoadmap] = useState(
    () => takeOpenRoadmap() || (hasChosenCourse() && localStorage.getItem('nihongo_open_lesson') !== null && localStorage.getItem('nihongo_open_lesson') !== 'null'),
  )

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const selectTab = (tab: TabId) => {
    setShowRoadmap(false)
    setCurrentTab(tab)
    window.scrollTo({ top: 0 })
  }
  const openLookup = (tab: LookupTab) => {
    setLookupTab(tab)
    selectTab('lookup')
  }
  /** Mở lộ trình khoá đang học (từ Tổng quan, Đánh giá học tập…) */
  const openRoadmap = () => {
    selectTab('lessons')
    setShowRoadmap(true)
  }
  /** Chọn khoá ở trang Giáo trình: vào Tổng quan của khoá (hoặc thẳng lộ trình) */
  const openCourse = (id: string, dest: 'home' | 'roadmap') => {
    if (!chooseCourse(id, dest)) return
    if (dest === 'home') selectTab('home')
    else openRoadmap()
  }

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
              onOpenCatalog={() => selectTab('lessons')}
              onNavigate={(t) => (t === 'kanji' ? openLookup('kanji') : t === 'lessons' ? openRoadmap() : selectTab(t))}
            />
          )}
          {currentTab === 'lessons' &&
            (showRoadmap ? (
              <LessonsPage onOpenCatalog={() => selectTab('lessons')} />
            ) : (
              <CoursesPage onOpenCourse={openCourse} />
            ))}
          {currentTab === 'lookup' && <LookupPage tab={lookupTab} onTabChange={setLookupTab} />}
          {currentTab === 'study' && <StudyPage />}
        </main>

        <Footer />
      </div>
    </ProgressProvider>
  )
}

export default App
