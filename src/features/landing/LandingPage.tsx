import React, { useEffect, useState } from 'react'
import { ArrowRight, BookOpen, History, ImageIcon, LogIn, PenLine, Smartphone } from 'lucide-react'
import { Mascot } from '@/components/mascot/Mascot'
import { COURSES, isPlayable } from '@/courses/registry'
import { loadCourseFile } from '@/services/course'
import tamaFace from '@/assets/tama-face.svg'
import type { Lesson } from '@/types'
import './LandingPage.css'

/**
 * Trang giới thiệu: hiện cho người mới vào lần đầu (chưa chọn khoá),
 * mở lại được từ chân trang. Số liệu tính từ dữ liệu khoá thật.
 */

interface CourseStat {
  lessons: number
  words: number
  kanji: number
  first?: { title: string; words: number }
}

/** Nội dung thẻ lộ trình (ngoài số liệu) */
const COURSE_CARDS: Record<string, { level: string; desc: string; tone: 'red' | 'indigo' }> = {
  n5: { level: 'Nhập môn', desc: 'Chào hỏi, gia đình, số đếm, ăn uống, nhà cửa, đi lại… Bắt đầu từ con số 0.', tone: 'red' },
  n4: { level: 'Sơ cấp 2', desc: 'Công việc, du lịch, cảm xúc… cùng kính ngữ, bị động, sai khiến.', tone: 'indigo' },
}

const FEATURES: { icon: React.ReactNode; tone: string; title: string; text: string }[] = [
  {
    icon: <BookOpen size={26} />,
    tone: 'red',
    title: 'Lộ trình từng bài',
    text: 'Mỗi bài 7 bước: học từ, chữ Hán, ngữ pháp, luyện tập, viết câu, bài đọc, nghe. Có bài kiểm tra cuối chương.',
  },
  {
    icon: <ImageIcon size={26} />,
    tone: 'gold',
    title: 'Ảnh và giọng đọc',
    text: 'Từ nào cũng có ảnh minh hoạ và giọng đọc tiếng Nhật, cả câu ví dụ.',
  },
  {
    icon: <History size={26} />,
    tone: 'green',
    title: 'Ôn đúng lúc sắp quên',
    text: 'Ôn tập ngắt quãng tự lên lịch. Mở app là biết hôm nay cần ôn từ nào.',
  },
  {
    icon: <PenLine size={26} />,
    tone: 'indigo',
    title: 'Viết câu, chấm ngay',
    text: 'Dịch Việt ↔ Nhật theo cách của bạn. Gõ kana, kanji hay romaji đều được chấm.',
  },
  {
    icon: <span className="jp landing-feature-glyph">字</span>,
    tone: 'red',
    title: 'Chữ Hán dễ nhớ',
    text: 'Âm Hán Việt, âm On, Kun, thứ tự nét viết và mẹo nhớ bằng hình ảnh.',
  },
  {
    icon: <Smartphone size={26} />,
    tone: 'gold',
    title: 'Cài như app, học offline',
    text: 'Thêm vào màn hình chính điện thoại. Bài đã mở vẫn học được khi mất mạng.',
  },
]

const FAQ: [string, string][] = [
  ['Có mất phí không?', 'Không. Toàn bộ bài học, luyện tập và thi thử đều miễn phí.'],
  [
    'Có cần tạo tài khoản?',
    'Không cần. Tiến độ lưu ngay trên máy; đăng nhập Google khi muốn đồng bộ nhiều thiết bị.',
  ],
  [
    'Học trên điện thoại được không?',
    'Được. Bấm "Cài app" để thêm vào màn hình chính, mở được cả khi mất mạng.',
  ],
  [
    'Chưa biết chữ Hiragana thì sao?',
    'Có phần Bảng chữ cái Kana để học Hiragana, Katakana trước. Mỗi từ cũng có romaji đi kèm.',
  ],
]

const PLAYABLE = COURSES.filter(isPlayable)

let statsCache: Promise<Record<string, CourseStat>> | null = null
const loadStats = () =>
  (statsCache ??= Promise.all(
    PLAYABLE.map(async (c) => {
      const [lessons, kanji] = await Promise.all([
        loadCourseFile<Lesson[]>(c.id, 'lessons'),
        loadCourseFile<unknown[]>(c.id, 'kanji'),
      ])
      const stat: CourseStat = {
        lessons: lessons.length,
        words: new Set(lessons.flatMap((l) => l.words)).size,
        kanji: kanji.length,
        first: lessons[0] && { title: lessons[0].title, words: lessons[0].words.length },
      }
      return [c.id, stat] as const
    }),
  ).then(Object.fromEntries))

function useCourseStats() {
  const [stats, setStats] = useState<Record<string, CourseStat> | null>(null)
  useEffect(() => {
    let alive = true
    loadStats().then((s) => alive && setStats(s))
    return () => {
      alive = false
    }
  }, [])
  return stats
}

const scrollToId = (id: string) => (e: React.MouseEvent) => {
  e.preventDefault()
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

interface LandingPageProps {
  /** Vào thẳng Bài 1 của khoá */
  onStart: (courseId: string) => void
  /** Xem tất cả khoá (danh mục Giáo trình) */
  onBrowse: () => void
  /** Đăng nhập Google (không truyền khi đã đăng nhập / chưa cấu hình Firebase) */
  onSignIn?: () => Promise<void>
  /** Đã học trên máy này (chưa đăng nhập): nút chính là "Học tiếp" */
  returning?: boolean
}

export const LandingPage: React.FC<LandingPageProps> = ({ onStart, onBrowse, onSignIn, returning }) => {
  const stats = useCourseStats()
  const [signing, setSigning] = useState(false)
  const [signError, setSignError] = useState<string | null>(null)
  const signIn = async () => {
    if (!onSignIn) return
    setSigning(true)
    setSignError(null)
    try {
      await onSignIn()
    } catch (e) {
      setSignError(e instanceof Error ? e.message : String(e))
    } finally {
      setSigning(false)
    }
  }
  const sum = (k: 'lessons' | 'words' | 'kanji') =>
    stats ? Object.values(stats).reduce((n, s) => n + s[k], 0).toLocaleString('vi-VN') : '…'
  const levels = PLAYABLE.map((c) => c.badge).join(', ')
  const first = stats?.n5?.first

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  return (
    <div className="landing" id="gioi-thieu">
      <header className="landing-header">
        <a href="#gioi-thieu" className="landing-brand" onClick={scrollToId('gioi-thieu')}>
          <img src={tamaFace} alt="" width={46} height={38} />
          <span>
            Nihon<b>Go</b>
          </span>
        </a>
        <nav className="landing-nav" aria-label="Trang giới thiệu">
          <a href="#lo-trinh" onClick={scrollToId('lo-trinh')}>
            Lộ trình
          </a>
          <a href="#tinh-nang" onClick={scrollToId('tinh-nang')}>
            Tính năng
          </a>
          <a href="#hoi-dap" onClick={scrollToId('hoi-dap')}>
            Hỏi đáp
          </a>
        </nav>
        <div className="landing-header-actions">
          {onSignIn && (
            <button type="button" className="landing-signin" onClick={signIn} disabled={signing}>
              <LogIn size={18} /> {signing ? 'Đang đăng nhập…' : 'Đăng nhập'}
            </button>
          )}
          <button type="button" className="landing-btn landing-btn--red landing-btn--sm" onClick={() => onStart('n5')}>
            {returning ? 'Học tiếp' : 'Học miễn phí'}
          </button>
        </div>
        {signError && (
          <p className="landing-signin-error" role="alert">
            {signError}
          </p>
        )}
      </header>

      <section className="landing-hero">
        <div className="landing-hero-text">
          <span className="landing-pill">Miễn phí · không cần đăng ký</span>
          <h1>
            Học tiếng Nhật {levels} <span>cùng Tama</span>
          </h1>
          <p>
            Mỗi ngày một bài nhỏ: từ vựng có ảnh và giọng đọc, chữ Hán, ngữ pháp, luyện viết câu được chấm ngay. Tama
            nhắc bạn ôn đúng lúc sắp quên.
          </p>
          <div className="landing-actions">
            <button type="button" className="landing-btn landing-btn--red" onClick={() => onStart('n5')}>
              {returning ? 'Học tiếp' : 'Bắt đầu Bài 1'} <ArrowRight size={18} strokeWidth={2.5} />
            </button>
            <a href="#lo-trinh" className="landing-btn landing-btn--white" onClick={scrollToId('lo-trinh')}>
              Xem lộ trình
            </a>
          </div>
        </div>
        <div className="landing-hero-art" aria-hidden="true">
          <div className="landing-hero-disc" />
          <Mascot mood="hello" size={340} className="landing-hero-tama" />
          <div className="landing-word-card">
            <span className="jp">本棚</span>
            <span className="landing-word-reading">ほんだな · hondana</span>
            <span className="landing-word-meaning">giá sách</span>
          </div>
          <div className="landing-streak">🔥 12 ngày liên tiếp</div>
        </div>
      </section>

      <section className="landing-stats" aria-label="NihonGo có gì">
        <div className="landing-stats-inner">
          <div>
            <b>{sum('words')}</b>
            <span>từ vựng {levels} có ảnh và giọng đọc</span>
          </div>
          <div>
            <b>{sum('kanji')}</b>
            <span>chữ Hán có thứ tự nét, âm Hán Việt</span>
          </div>
          <div>
            <b>{sum('lessons')}</b>
            <span>bài học theo chủ đề</span>
          </div>
          <div>
            <b>180</b>
            <span>điểm: đề thi thử JLPT đủ 3 phần</span>
          </div>
        </div>
      </section>

      <section id="tinh-nang" className="landing-section">
        <h2>Đủ mọi thứ để đỗ {levels}</h2>
        <div className="landing-features">
          {FEATURES.map((f) => (
            <div key={f.title} className="landing-card">
              <span className={`landing-feature-icon landing-tone--${f.tone}`}>{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="lo-trinh" className="landing-section">
        <h2>Chọn lộ trình của bạn</h2>
        <div className="landing-courses">
          {PLAYABLE.map((c) => {
            const card = COURSE_CARDS[c.id]
            const s = stats?.[c.id]
            return (
              <div key={c.id} className="landing-course">
                <div className={`landing-course-head landing-course-head--${card?.tone ?? 'red'}`}>
                  <div>
                    <div className="landing-course-badge">{c.badge}</div>
                    <div className="landing-course-level">{card?.level ?? c.name}</div>
                  </div>
                  <span className="jp">{c.glyph}</span>
                </div>
                <div className="landing-course-body">
                  <div className="landing-chips">
                    <span>{s ? s.lessons : '…'} bài</span>
                    <span>{s ? s.words : '…'} từ</span>
                    <span>{s ? s.kanji : '…'} chữ Hán</span>
                  </div>
                  <p>{card?.desc ?? c.desc}</p>
                  <button
                    type="button"
                    className={`landing-btn ${card?.tone === 'indigo' ? 'landing-btn--indigo' : 'landing-btn--red'}`}
                    onClick={() => onStart(c.id)}
                  >
                    Học {c.badge}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
        <button type="button" className="landing-link" onClick={onBrowse}>
          Xem tất cả khoá học và Bảng chữ cái Kana <ArrowRight size={16} />
        </button>
      </section>

      <section className="landing-section">
        <div className="landing-tama">
          <Mascot mood="happy" size={200} />
          <div className="landing-tama-text">
            <h2>Tama học cùng bạn mỗi ngày</h2>
            <p>
              Khen khi bạn làm đúng, động viên khi sai, nhắc khi có từ sắp quên. Giữ chuỗi ngày học, mở huy hiệu khi đạt
              cột mốc.
            </p>
            <div className="landing-bubbles">
              <span>
                Hôm nay bạn học <b>14 từ</b> rồi!
              </span>
              <span>
                Còn <b>6 từ</b> là đạt mục tiêu
              </span>
            </div>
          </div>
        </div>
      </section>

      <section id="hoi-dap" className="landing-section landing-faq">
        <h2>Hỏi đáp</h2>
        {FAQ.map(([q, a]) => (
          <div key={q} className="landing-faq-item">
            <h3>{q}</h3>
            <p>{a}</p>
          </div>
        ))}
      </section>

      <section className="landing-section landing-section--last">
        <div className="landing-cta">
          <div>
            <h2>Bắt đầu Bài 1 ngay hôm nay</h2>
            <p>{first ? `"${first.title}": ${first.words} từ đầu tiên, khoảng 10 phút.` : 'Khoảng 10 phút cho bài đầu tiên.'}</p>
          </div>
          <button type="button" className="landing-btn landing-btn--gold" onClick={() => onStart('n5')}>
            Học ngay, miễn phí
          </button>
        </div>
      </section>
    </div>
  )
}
