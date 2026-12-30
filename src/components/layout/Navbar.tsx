import React from 'react'
import { Sun, Moon, Flame, BookOpen, Search, Dumbbell, Home, RotateCcw, Sparkles, Mic } from 'lucide-react'
import { AccountButton } from '@/components/account/AccountMenu'
import { Button } from '@/components/ui/Button'
import { InstallButton } from '@/components/layout/InstallButton'
import { useProgress } from '@/hooks/useProgress'
import { levelInfo } from '@/services/level'
import { Mascot } from '@/components/mascot/Mascot'
import './Navbar.css'

export type TabId = 'about' | 'home' | 'lessons' | 'review' | 'study' | 'speaking' | 'lookup' | 'achievements'

interface NavbarProps {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  currentTab: TabId
  onSelectTab: (tab: TabId) => void
  /** Trang gốc khi bấm logo: Tổng quan (đã đăng nhập) hoặc Giới thiệu (khách) */
  homeTab?: TabId
}

/** desk: chỉ hiện ở thanh bên máy tính (điện thoại vào qua Tự luyện để thanh dưới giữ 5 mục) */
const TABS: { id: TabId; label: string; icon: React.ReactNode; desk?: boolean; badge?: string }[] = [
  { id: 'home', label: 'Tổng quan', icon: <Home size={22} /> },
  { id: 'lessons', label: 'Giáo trình', icon: <BookOpen size={22} /> },
  { id: 'review', label: 'Ôn tập', icon: <RotateCcw size={22} /> },
  { id: 'study', label: 'Tự luyện', icon: <Dumbbell size={22} /> },
  { id: 'speaking', label: 'Luyện nói', icon: <Mic size={22} />, desk: true, badge: 'MỚI' },
  { id: 'lookup', label: 'Tra cứu', icon: <Search size={22} /> },
]

const Brand: React.FC<{ onClick: () => void; className?: string }> = ({ onClick, className = '' }) => (
  <button type="button" className={`navbar-brand ${className}`} onClick={onClick} aria-label="NihonGo · Trang chính">
    {/* Mặt Tama sống động: chớp mắt, giật tai, rê chuột vào thì nghiêng đầu */}
    <Mascot crop="face" size={44} className="brand-logo" />
    <span className="brand-title">
      Nihon<span className="brand-highlight">Go</span>
    </span>
  </button>
)

/**
 * Khung điều hướng: thanh bên trái (máy tính), thanh trên cùng (chuỗi ngày, tài khoản…)
 * và thanh dưới (điện thoại). Cùng một danh sách 5 mục.
 */
export const Navbar: React.FC<NavbarProps> = ({ theme, onToggleTheme, currentTab, onSelectTab, homeTab = 'home' }) => {
  const { streak, xp, dueIds, kanjiDue } = useProgress()
  const lv = levelInfo(xp)
  const due = dueIds.length + kanjiDue.length

  const links = TABS.map((t) => (
    <button
      key={t.id}
      type="button"
      className={`nav-link ${currentTab === t.id ? 'active' : ''} ${t.desk ? 'nav-desk' : ''} ${t.id === 'study' && currentTab === 'speaking' ? 'sub-active' : ''}`}
      aria-current={currentTab === t.id ? 'page' : undefined}
      onClick={() => onSelectTab(t.id)}
      title={t.label}
    >
      <span className="nav-link-icon">
        {t.icon}
        {t.id === 'review' && due > 0 && (
          <span className="nav-badge" aria-label={`${due} mục cần ôn`}>
            {due > 99 ? '99+' : due}
          </span>
        )}
      </span>
      <span className="nav-link-label">{t.label}</span>
      {t.badge && <span className="nav-new">{t.badge}</span>}
      {t.id === 'review' && due > 0 && (
        <span className="nav-count" aria-hidden="true">
          {due > 99 ? '99+' : due}
        </span>
      )}
    </button>
  ))

  const levelTitle = `Cấp ${lv.level} · ${lv.current}/${lv.needed} XP tới cấp tiếp theo`

  return (
    <>
      <aside className="sidebar" aria-label="Thanh điều hướng">
        <Brand onClick={() => onSelectTab(homeTab)} />
        <nav className="sidebar-menu" aria-label="Mục chính">
          {links}
        </nav>
        <nav className="sidebar-menu sidebar-sub" aria-label="Khác">
          <button
            type="button"
            className={`nav-link ${currentTab === 'about' ? 'active' : ''}`}
            aria-current={currentTab === 'about' ? 'page' : undefined}
            onClick={() => onSelectTab('about')}
            title="Giới thiệu NihonGo"
          >
            <span className="nav-link-icon">
              <Sparkles size={22} />
            </span>
            <span className="nav-link-label">Giới thiệu</span>
          </button>
        </nav>
        <button
          type="button"
          className={`sidebar-level ${currentTab === 'achievements' ? 'active' : ''}`}
          title={`${levelTitle} · Xem thành tích`}
          onClick={() => onSelectTab('achievements')}
        >
          <div className="sidebar-level-row">
            <span>Cấp {lv.level}</span>
            <span className="sidebar-level-xp">
              {lv.current}/{lv.needed} XP
            </span>
          </div>
          <span className="level-bar">
            <span style={{ width: `${(lv.current / lv.needed) * 100}%` }} />
          </span>
        </button>
      </aside>

      <header className="navbar-container">
        <div className="navbar-inner">
          <Brand onClick={() => onSelectTab(homeTab)} className="navbar-brand-mobile" />
          <div className="navbar-actions">
            <button type="button" className="nav-level" title={`${levelTitle} · Xem thành tích`} onClick={() => onSelectTab('achievements')}>
              <span className="nav-level-num">
                <span aria-hidden="true">⭐</span> Cấp {lv.level}
              </span>
              <span className="level-bar">
                <span style={{ width: `${(lv.current / lv.needed) * 100}%` }} />
              </span>
            </button>
            <InstallButton />
            <div className="streak-badge" title="Chuỗi ngày học liên tục">
              <Flame size={18} className="streak-icon" />
              <span className="streak-count">
                {streak}
                <span className="streak-unit"> ngày</span>
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleTheme}
              aria-label="Đổi giao diện sáng/tối"
              className="theme-btn"
            >
              {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            </Button>
            <AccountButton />
          </div>
        </div>
      </header>

      <nav className="bottom-nav" aria-label="Mục chính">
        {links}
      </nav>
    </>
  )
}
