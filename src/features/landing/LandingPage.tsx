import React, { useEffect, useRef, useState } from 'react'
import { ArrowRight, BookOpen, History, ImageIcon, PenLine, Smartphone } from 'lucide-react'
import { Mascot } from '@/components/mascot/Mascot'
import { TamaWalk } from '@/components/mascot/TamaWalk'
import { CountUp, HeroTama, Petals, ScrollBuddy } from './landingMotion'
import { COURSES, isPlayable } from '@/courses/registry'
import { loadCourseFile } from '@/services/course'
import type { Lesson } from '@/types'
import './LandingPage.css'

/**
 * Trang Giới thiệu (một trang trong app): khách mở app vào đây, mở lại từ thanh bên / chân trang.
 * Số liệu tính từ dữ liệu khoá thật.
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

/* ------------------------------------------------------------------ */
/* Chuyển động                                                         */
/* ------------------------------------------------------------------ */

/** Các mục [data-reveal] hiện dần khi cuộn tới (thêm class is-in) */
function useReveal(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current
    if (!el) return
    const items = [...el.querySelectorAll<HTMLElement>('[data-reveal]')]
    if (!('IntersectionObserver' in window)) {
      items.forEach((i) => i.classList.add('is-in'))
      return
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          e.target.classList.add('is-in')
          io.unobserve(e.target)
        }),
      { rootMargin: '0px 0px -12% 0px', threshold: 0.12 },
    )
    items.forEach((i) => io.observe(i))
    return () => io.disconnect()
  }, [root])
}

/** Chữ Nhật bay lơ lửng sau Tama; depth: lệch theo chuột nhiều hay ít (gần / xa) */
const GLYPHS: { ch: string; x: number; y: number; size: number; depth: number; delay: number }[] = [
  { ch: 'あ', x: 8, y: 14, size: 44, depth: 1.4, delay: 0 },
  { ch: '学', x: 84, y: 8, size: 52, depth: 1.8, delay: 1.2 },
  { ch: 'ね', x: 92, y: 58, size: 34, depth: 0.8, delay: 0.6 },
  { ch: '日', x: 4, y: 64, size: 38, depth: 1, delay: 2 },
  { ch: 'こ', x: 70, y: 86, size: 30, depth: 0.6, delay: 1.6 },
  { ch: '本', x: 22, y: 90, size: 46, depth: 1.6, delay: 0.3 },
  { ch: 'カ', x: 50, y: 2, size: 28, depth: 0.5, delay: 2.4 },
]

const Glyphs: React.FC = () => (
  <div className="landing-glyphs" aria-hidden="true">
    {GLYPHS.map((g) => (
      <span key={g.ch} className="landing-glyph" style={{ left: `${g.x}%`, top: `${g.y}%`, '--depth': g.depth } as React.CSSProperties}>
        <span className="jp" style={{ fontSize: g.size, animationDelay: `${g.delay}s` }}>
          {g.ch}
        </span>
      </span>
    ))}
  </div>
)

/** Tiêu đề hiện từng chữ (mỗi chữ bật lên lệch nhịp) */
const PopWords: React.FC<{ text: string; from?: number }> = ({ text, from = 0 }) => (
  <>
    {text.split(' ').map((w, i) => (
      <React.Fragment key={i}>
        {i > 0 && ' '}
        <span className="landing-word" style={{ '--w': from + i } as React.CSSProperties}>
          {w}
        </span>
      </React.Fragment>
    ))}
  </>
)

/** Hero: chữ nền lệch theo chuột (parallax) qua biến --px / --py */
function useParallax(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const b = el.getBoundingClientRect()
        el.style.setProperty('--px', (((e.clientX - b.left) / b.width) * 2 - 1).toFixed(3))
        el.style.setProperty('--py', (((e.clientY - b.top) / b.height) * 2 - 1).toFixed(3))
      })
    }
    el.addEventListener('pointermove', move, { passive: true })
    return () => {
      el.removeEventListener('pointermove', move)
      cancelAnimationFrame(raf)
    }
  }, [ref])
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
  /** Đã học trên máy này (chưa đăng nhập): nút chính là "Học tiếp" */
  returning?: boolean
}

export const LandingPage: React.FC<LandingPageProps> = ({ onStart, onBrowse, returning }) => {
  const stats = useCourseStats()
  const sum = (k: 'lessons' | 'words' | 'kanji') => (stats ? Object.values(stats).reduce((n, s) => n + s[k], 0) : null)
  const levels = PLAYABLE.map((c) => c.badge).join(', ')
  const first = stats?.n5?.first

  const rootRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  useReveal(rootRef)
  useParallax(heroRef)

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  return (
    <div className="landing" id="gioi-thieu" ref={rootRef}>

      <ScrollBuddy root={rootRef} />
      <section className="landing-hero" ref={heroRef}>
        <Petals />
        <div className="landing-hero-text">
          <span className="landing-pill">Miễn phí · không cần đăng ký</span>
          <h1 aria-label={`Học tiếng Nhật ${levels} cùng Tama`}>
            <span aria-hidden="true">
              <PopWords text={`Học tiếng Nhật ${levels}`} />{' '}
              <span className="landing-h1-accent">
                <PopWords text="cùng Tama" from={5} />
              </span>
            </span>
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
        <div className="landing-hero-art">
          <Glyphs />
          <div className="landing-hero-disc" aria-hidden="true" />
          <HeroTama />
          <div className="landing-word-card" aria-hidden="true">
            <span className="jp">本棚</span>
            <span className="landing-word-reading">ほんだな · hondana</span>
            <span className="landing-word-meaning">giá sách</span>
          </div>
          <div className="landing-streak" aria-hidden="true">
            🔥 12 ngày liên tiếp
          </div>
        </div>
      </section>

      <section className="landing-stats" aria-label="NihonGo có gì">
        {/* Tama bò qua bò lại trên mép dải số liệu */}
        <div className="landing-runner" aria-hidden="true">
          <div className="landing-runner-move">
            <div className="landing-runner-flip">
              <TamaWalk walking size={120} />
            </div>
          </div>
        </div>
        <div className="landing-stats-inner">
          <div>
            <CountUp value={sum('words')} />
            <span>từ vựng {levels} có ảnh và giọng đọc</span>
          </div>
          <div>
            <CountUp value={sum('kanji')} />
            <span>chữ Hán có thứ tự nét, âm Hán Việt</span>
          </div>
          <div>
            <CountUp value={sum('lessons')} />
            <span>bài học theo chủ đề</span>
          </div>
          <div>
            <CountUp value={180} />
            <span>điểm: đề thi thử JLPT đủ 3 phần</span>
          </div>
        </div>
      </section>

      <section id="tinh-nang" className="landing-section" data-buddy="Đủ cả từ, chữ Hán, ngữ pháp nè!">
        <h2 data-reveal>Đủ mọi thứ để đỗ {levels}</h2>
        <div className="landing-features">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="landing-card" data-reveal style={{ '--i': i } as React.CSSProperties}>
              <span className={`landing-feature-icon landing-tone--${f.tone}`}>{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="lo-trinh" className="landing-section" data-buddy="Mới bắt đầu thì chọn N5 nha!">
        <h2 data-reveal>Chọn lộ trình của bạn</h2>
        <div className="landing-courses">
          {PLAYABLE.map((c, i) => {
            const card = COURSE_CARDS[c.id]
            const s = stats?.[c.id]
            return (
              <div key={c.id} className="landing-course" data-reveal style={{ '--i': i } as React.CSSProperties}>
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

      <section className="landing-section" data-buddy="Ơ, mình đây mà! 😸">
        <div className="landing-tama" data-reveal>
          <Mascot mood="happy" size={200} lookAt />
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

      <section id="hoi-dap" className="landing-section landing-faq" data-buddy="Thắc mắc gì đọc ở đây nhé">
        <h2 data-reveal>Hỏi đáp</h2>
        {FAQ.map(([q, a], i) => (
          <div key={q} className="landing-faq-item" data-reveal style={{ '--i': i } as React.CSSProperties}>
            <h3>{q}</h3>
            <p>{a}</p>
          </div>
        ))}
      </section>

      <section className="landing-section landing-section--last" data-buddy="Sắp tới đích rồi! Học thôi! 🎉">
        <div className="landing-cta" data-reveal>
          {/* Tama ló đầu lên từ mép trên khung khi cuộn tới */}
          <div className="landing-cta-peek" aria-hidden="true">
            <Mascot mood="hello" size={130} />
          </div>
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
