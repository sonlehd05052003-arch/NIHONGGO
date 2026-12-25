import React, { useEffect, useRef, useState } from 'react'
import { Navbar, type TabId } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { ScrollTopButton } from '@/components/layout/ScrollTopButton'
import { UpdateToast } from '@/components/layout/UpdateToast'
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
import { useCloud } from '@/hooks/useCloud'
import { COURSE, chooseCourse, hasChosenCourse, takeStartFirstLesson } from '@/services/course'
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
  t === 'kanji' || t === 'vocab'
    ? 'lookup'
    : (['about', 'home', 'lessons', 'review', 'lookup', 'study', 'speaking', 'achievements'] as const).find((x) => x === t) ?? 'home'

/** Đã đăng nhập ở lần mở trước (Firebase chưa trả lời thì tạm coi như vậy) */
const SIGNED_IN_HINT = 'nihongo_signed_in'
const readSignedInHint = () => {
  try {
    return localStorage.getItem(SIGNED_IN_HINT) === '1'
  } catch {
    return false
  }
}
const writeSignedInHint = (on: boolean) => {
  try {
    if (on) localStorage.setItem(SIGNED_IN_HINT, '1')
    else localStorage.removeItem(SIGNED_IN_HINT)
  } catch {
    /* bỏ qua */
  }
}

/**
 * Mỗi lần mở app (phiên mới) mà chưa đăng nhập: vào trang Giới thiệu.
 * Link vào thẳng bài (/?hoc=…) đã đánh dấu phiên trong services/deepLink nên không bị đổi.
 */
const SESSION_KEY = 'nihongo_session_open'
const openedOnAbout = (() => {
  try {
    const isNew = sessionStorage.getItem(SESSION_KEY) === null
    sessionStorage.setItem(SESSION_KEY, '1')
    if (!isNew || readSignedInHint()) return false
    localStorage.setItem('nihongo_tab', JSON.stringify('about'))
    return true
  } catch {
    return false
  }
})()

export const App: React.FC = () => (
  <ProgressProvider>
    <AppShell />
  </ProgressProvider>
)

const AppShell: React.FC = () => {
  const { user, authReady } = useCloud()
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
  /** Trang gốc (bấm logo, nút Quay lại về tới): Tổng quan khi đã đăng nhập, Giới thiệu khi là khách */
  const signedIn = authReady ? !!user : readSignedInHint()
  const homeTab: TabId = signedIn ? 'home' : 'about'

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    // Màu thanh trạng thái (vùng tai thỏ) theo nút sáng/tối của app, không theo chế độ của điện thoại
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      m.setAttribute('content', theme === 'dark' ? '#1A1720' : '#FFF8EF')
      m.removeAttribute('media')
    })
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

  // Nút Quay lại: đang ở danh mục khoá → về lộ trình; đang ở tab khác → về trang gốc
  const catalogOpen = currentTab === 'lessons' && (showCatalog || !chosen)
  useBackLayer(chosen && currentTab === 'lessons' && showCatalog, () => {
    setShowCatalog(false)
    window.scrollTo({ top: 0 })
  }, 2)
  useBackLayer(chosen && currentTab !== 'home' && currentTab !== 'about', () => selectTab('home'), 1)
  // Khách: Tổng quan (và các tab khác) → Quay lại thêm lần nữa thì về trang Giới thiệu
  useBackLayer(!signedIn && currentTab !== 'about', () => selectTab('about'), 0)
  // Đã đăng nhập mà đang xem Giới thiệu: Quay lại thì về Tổng quan
  useBackLayer(signedIn && currentTab === 'about', () => selectTab('home'), 1)
  useBackLayer(currentTab === 'lessons' && kanaOpen, () => {
    setKanaOpen(false)
    window.scrollTo({ top: 0 })
  }, 3)
  const openKana = () => {
    setKanaOpen(true)
    window.scrollTo({ top: 0 })
  }
  // Theo dõi đăng nhập / đăng xuất
  const tabRef = useRef(currentTab)
  tabRef.current = currentTab
  const prevUid = useRef<string | null | undefined>(undefined)
  const uid = authReady ? (user?.uid ?? null) : undefined
  useEffect(() => {
    if (uid === undefined) return
    writeSignedInHint(!!uid)
    const prev = prevUid.current
    prevUid.current = uid
    if (prev && !uid) {
      // Vừa đăng xuất: về trang Giới thiệu
      selectTab('about')
    } else if (uid && tabRef.current === 'about' && (prev === null || (prev === undefined && openedOnAbout))) {
      // Vừa đăng nhập (hoặc mở app ở trang Giới thiệu nhưng thật ra đã đăng nhập): vào Tổng quan
      if (hasChosenCourse()) selectTab('home')
      else openCourse(COURSE.id, 'home')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid])

  return (
    <>
      <div className="app-layout">
        <Navbar
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          currentTab={currentTab}
          onSelectTab={selectTab}
          homeTab={homeTab}
        />

        <main className="main-content">
          {currentTab === 'about' && (
            <LandingPage
              onStart={(id) => {
                // Đã học khoá này: vào Tổng quan học tiếp; chưa thì mở thẳng Bài 1
                if (chosen && id === COURSE.id) selectTab('home')
                else openCourse(id, 'start')
              }}
              returning={chosen}
              onBrowse={openCatalog}
            />
          )}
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
          {(currentTab === 'study' || currentTab === 'speaking') && (
            <StudyPage
              speaking={currentTab === 'speaking'}
              onOpenSpeaking={() => selectTab('speaking')}
              onLeaveSpeaking={() => selectTab('study')}
            />
          )}
          {currentTab === 'achievements' && <AchievementsPage onBack={() => selectTab('home')} />}
        </main>

        <Footer onOpenAbout={currentTab === 'about' ? undefined : () => selectTab('about')} />
      </div>
      <ScrollTopButton />
      <UpdateToast />
    </>
  )
}

export default App
