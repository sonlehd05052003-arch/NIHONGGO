import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, LayoutGrid, Square, Dumbbell, FileText, GraduationCap, PenLine, Headphones, Volume2, Star, Lightbulb, Check, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Mascot, type MascotMood } from '@/components/mascot/Mascot'
import { Ruby } from '@/components/ui/Ruby'
import { WordImage } from '@/components/ui/WordImage'
import { useContent } from '@/hooks/useContent'
import { useKanjiList } from '@/hooks/useKanjiList'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useProgress } from '@/hooks/useProgress'
import { LESSON_PASS, UNITS, lessonStats, lessonWords, rubySpeech } from '@/services/lessons'
import { kanjiStatus } from '@/services/kanji'
import { isLearned } from '@/services/srs'
import { makeTiles } from '@/services/sentenceBuild'
import { speak, speakSentence } from '@/services/vocabularyService'
import type { Lesson, QuizDirection, StudyMode, VocabularyItem } from '@/types'
import { BuildView, type BuildItem } from './BuildView'
import { CompositionView } from './CompositionView'
import { ParticleView } from './ParticleView'
import { GrammarChips, GrammarView } from './GrammarView'
import { ParagraphView } from './ParagraphView'
import { KanjiStep } from './KanjiStep'
import { LearnFocus } from './LearnFocus'
import { ListenStep } from './ListenStep'
import { ReadingView } from './ReadingView'
import { WritingView } from './WritingView'
import './LessonShell.css'

export type Step = 'learn' | 'kanji' | 'grammar' | 'practice' | 'write' | 'read' | 'listen'

const PRACTICE: { mode: StudyMode; label: string; desc: string }[] = [
  { mode: 'flashcard', label: 'Thẻ ghi nhớ', desc: 'Làm quen: lật thẻ, tự đánh giá' },
  { mode: 'quiz', label: 'Trắc nghiệm', desc: 'Nhận diện: chọn nghĩa đúng trong 4 đáp án' },
  { mode: 'match', label: 'Ghép thẻ', desc: 'Phản xạ: ghép từ với nghĩa' },
  { mode: 'typing', label: 'Gõ đáp án', desc: 'Nhớ sâu: tự gõ ra đáp án' },
]
/** Số thứ tự khoanh tròn trước tên chế độ (máy tính; điện thoại đã có số trong ô tròn bên trái) */
const CIRCLED = ['①', '②', '③', '④']

/** Từ hay sai hiện sẵn trên điện thoại, còn lại gói trong nút "+ N từ nữa" */
const WEAK_PEEK = 3

/** Chữ dài (máy tính) / chữ ngắn (điện thoại ≤ 600px), CSS chọn hiện một trong hai */
const Txt: React.FC<{ long: React.ReactNode; short?: React.ReactNode }> = ({ long, short }) =>
  short === undefined ? (
    <>{long}</>
  ) : (
    <>
      <span className="ld-long">{long}</span>
      <span className="ld-short">{short}</span>
    </>
  )

/** Vòng tròn tiến độ (r = 50) */
const RING_C = 2 * Math.PI * 50

/** Một phần con của bước (Ghép câu / Trợ từ…, Đọc hiểu / Dịch đoạn văn) */
interface SubPart {
  id: string
  label: string
  /** Điểm cao nhất đã lưu (0..1); > 0 là đã làm xong */
  score: number
}

/** Hàng thẻ các phần con: số thứ tự hoặc dấu ✓, tên phần, trạng thái ngắn */
const SubParts: React.FC<{
  parts: SubPart[]
  active: string
  label: string
  onSelect: (id: string) => void
}> = ({ parts, active, label, onSelect }) => (
  <div className="ld-parts" role="tablist" aria-label={label} style={{ '--n': parts.length } as React.CSSProperties}>
    {parts.map((t, i) => {
      const done = t.score > 0
      const on = active === t.id
      return (
        <button
          key={t.id}
          role="tab"
          aria-selected={on}
          className={`ld-part ${on ? 'active' : ''} ${done ? 'done' : ''}`}
          onClick={() => onSelect(t.id)}
        >
          <span className="ld-part-num" aria-hidden="true">
            {done ? <Check size={15} strokeWidth={3.5} /> : i + 1}
          </span>
          <span className="ld-part-text">
            <b>{t.label}</b>
            <span className="ld-part-status">
              {done ? `Đã xong · ${Math.round(t.score * 100)}%` : on ? 'Đang làm' : 'Chưa làm'}
            </span>
          </span>
        </button>
      )
    })}
  </div>
)

/** Thanh "tiếp theo" cuối mỗi bước: Tama + lời dặn + nút quay lại / nút sang bước sau.
 *  Điện thoại (≤ 600px): ghim ở đáy màn hình ngay trên thanh điều hướng, một dòng đậm + một dòng nhỏ
 *  (dùng bản ngắn `titleShort` / `subShort` / `next.short` nếu có) và chỉ còn nút sang bước sau. */
const NextBar: React.FC<{
  mood: MascotMood
  title: React.ReactNode
  titleShort?: React.ReactNode
  sub?: React.ReactNode
  subShort?: React.ReactNode
  back?: { label: string; onClick: () => void }
  next?: { label: string; short?: string; onClick: () => void; icon?: React.ReactNode }
  /** Bước cuối: thanh xanh "hoàn thành bài", nút vàng */
  finish?: boolean
}> = ({ mood, title, titleShort, sub, subShort, back, next, finish }) => (
  <section className={`ld-next ${finish ? 'finish' : ''}`} aria-label="Bước tiếp theo">
    <Mascot mood={mood} size={52} className="ld-next-mascot" />
    <div className="ld-next-text">
      <b>
        <Txt long={title} short={titleShort} />
      </b>
      {sub && (
        <span>
          <Txt long={sub} short={subShort} />
        </span>
      )}
    </div>
    {(back || next) && (
      <div className="ld-next-actions">
        {back && (
          <Button variant="outline" className="ld-next-back" icon={<ArrowLeft size={16} />} onClick={back.onClick}>
            {back.label}
          </Button>
        )}
        {next && (
          <Button
            variant={finish ? 'gold' : 'primary'}
            className="ld-next-go"
            onClick={next.onClick}
            aria-label={next.short ? next.label : undefined}
          >
            <Txt long={next.label} short={next.short} /> {next.icon ?? <ArrowRight size={18} aria-hidden="true" />}
          </Button>
        )}
      </div>
    )}
  </section>
)

export const LessonDetail: React.FC<{
  lesson: Lesson
  index: number
  onBack: () => void
  /** Mở bài kế tiếp, ở bước được chỉ định */
  onNext?: () => void
  /** Tên bài kế tiếp (cho thanh "Hoàn thành bài" ở bước cuối) */
  nextTitle?: string
  /** Mở một chế độ luyện; truyền `words` để luyện riêng một nhóm từ (mặc định cả bài) */
  onPractice: (mode: StudyMode, direction: QuizDirection, words?: VocabularyItem[]) => void
}> = ({ lesson, index, onBack, onNext, nextTitle, onPractice }) => {
  const { get, toggleStar, progress, getKanji } = useProgress()
  const content = useContent()
  const [step, setStep] = useState<Step>('learn')
  // Màn hẹp thanh bước vuốt ngang được: đổi bước (bấm tab hoặc nút "tiếp") thì đưa bước đang chọn ra giữa
  const stepsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = stepsRef.current
    const btn = box?.querySelector<HTMLElement>('.ld-step.active')
    if (!box || !btn || box.scrollWidth <= box.clientWidth) return
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    box.scrollTo({ left: btn.offsetLeft - (box.clientWidth - btn.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' })
  }, [step])
  /** Thanh bước cuộn ngang (điện thoại): còn bước khuất bên trái / phải thì hiện vệt mờ ở mép đó */
  const [more, setMore] = useState({ left: false, right: false })
  const updateMore = () => {
    const box = stepsRef.current
    if (!box) return
    const left = box.scrollLeft > 4
    const right = box.scrollLeft + box.clientWidth < box.scrollWidth - 4
    setMore((m) => (m.left === left && m.right === right ? m : { left, right }))
  }
  useEffect(() => {
    updateMore()
    window.addEventListener('resize', updateMore)
    return () => window.removeEventListener('resize', updateMore)
  }, [])
  /** Chiều cao thật của thanh điều hướng dưới (điện thoại) → biến CSS --ld-nav-h, để thanh "tiếp theo"
   *  ghim ngay trên nó. CSS có sẵn giá trị dự phòng (74px + vùng an toàn) khi chưa đo được. */
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = rootRef.current
    const nav = document.querySelector<HTMLElement>('.bottom-nav')
    if (!root || !nav || typeof ResizeObserver === 'undefined') return
    const sync = () => {
      const h = nav.offsetHeight
      if (h > 0) root.style.setProperty('--ld-nav-h', `${h}px`)
      else root.style.removeProperty('--ld-nav-h')
    }
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(nav)
    return () => ro.disconnect()
  }, [])
  /** Điện thoại: danh sách Từ hay sai đang mở hết hay chỉ hiện WEAK_PEEK từ đầu */
  const [weakOpen, setWeakOpen] = useState(false)
  const [furigana, setFurigana] = useLocalStorage('nihongo_furigana', true)
  const [direction, setDirection] = useLocalStorage<QuizDirection>('nihongo_lesson_direction', 'jp-vi')
  /** Bước Học từ: từng thẻ (mặc định) hay cả bài một lượt */
  const [learnView, setLearnView] = useLocalStorage<'focus' | 'all'>('nihongo_learn_view', 'focus')
  /** Các chế độ luyện đã mở ít nhất một lần, theo từng bài (để biết đang ở chặng nào của lộ trình ①→④) */
  const [practiced, setPracticed] = useLocalStorage<Record<string, StudyMode[]>>('nihongo_practice_modes', {})
  const unitIdx = UNITS.findIndex((u) => u.unit === lesson.unit)
  const words = lessonWords(lesson)
  const stats = lessonStats(lesson, get, progress.readings?.[lesson.id])
  const reading = content?.readings[lesson.id]

  const grammar = content?.grammar?.[lesson.id]
  // Câu để ghép: câu ví dụ của từng từ trong bài (dễ) rồi đến câu theo mẫu ngữ pháp
  const buildItems = useMemo<BuildItem[]>(() => {
    if (!content) return []
    const examples = lesson.words.map((id) => content.examples[id]).filter(Boolean)
    const items: BuildItem[] = [
      ...examples.map((e) => ({ jp: e.jp, vi: e.vi })),
      ...(grammar?.exercises ?? []).map((e) => ({ jp: e.jp, vi: e.vi, acceptJp: e.acceptJp })),
    ]
    const seen = new Set<string>()
    return items.filter((it) => {
      if (seen.has(it.jp) || makeTiles(it.jp).length < 3) return false
      seen.add(it.jp)
      return true
    })
  }, [content, grammar, lesson.words])
  const practice = content?.practice?.[lesson.id]
  // Câu dịch: 6 câu theo mẫu ngữ pháp + 10 câu luyện thêm theo 3 mức khó dần
  const writeItems = useMemo(
    () => [
      ...(grammar?.exercises ?? []),
      ...[...(practice?.sentences ?? [])].sort((a, b) => (a.level ?? 0) - (b.level ?? 0)),
    ],
    [grammar, practice],
  )
  /** Bước Viết câu gồm 4 phần, khó dần: ghép câu → điền trợ từ → tự dịch câu → viết đoạn văn */
  const writeTabs: (SubPart & { hide?: boolean })[] = [
    { id: 'build', label: 'Ghép câu', score: progress.building?.[lesson.id] ?? 0 },
    { id: 'particle', label: 'Trợ từ', score: progress.particles?.[lesson.id] ?? 0, hide: !practice },
    { id: 'write', label: 'Dịch câu', score: progress.writing?.[lesson.id] ?? 0 },
    { id: 'compose', label: 'Viết đoạn', score: progress.compositions?.[lesson.id] ?? 0, hide: !practice },
  ].filter((t) => !t.hide)
  type WriteTab = 'build' | 'particle' | 'write' | 'compose'
  // Mặc định mở phần đầu tiên chưa làm
  const [writeTab, setWriteTab] = useState<WriteTab>(
    () => (writeTabs.find((t) => !t.score)?.id ?? 'build') as WriteTab,
  )
  const [readTab, setReadTab] = useState<'read' | 'translate'>('read')
  const readParts: SubPart[] = [
    { id: 'read', label: 'Đọc hiểu', score: progress.readings?.[lesson.id] ?? 0 },
    { id: 'translate', label: 'Dịch đoạn văn', score: progress.translation?.[lesson.id] ?? 0 },
  ]
  // Bước Nghe xong khi đã làm nghe chép chính tả
  const listenDone = (progress.dictation?.[lesson.id] ?? 0) > 0
  const [grammarSeen, setGrammarSeen] = useLocalStorage<Record<string, true>>('nihongo_grammar_seen', {})

  // Chữ Hán xuất hiện lần đầu ở bài này (bài không có chữ nào thì bỏ bước)
  const allKanji = useKanjiList()
  const lessonKanji = allKanji?.filter((k) => k.lesson === index + 1) ?? []
  const hasKanji = lessonKanji.length > 0
  const kanjiDone =
    hasKanji && lessonKanji.every((k) => kanjiStatus(getKanji(k.c)) !== 'new')

  const allSteps: { id: Step; label: string; short?: string; icon: React.ReactNode; done: boolean }[] = [
    { id: 'learn', label: 'Học từ', icon: <BookOpen size={17} />, done: stats.learned > 0 },
    { id: 'kanji', label: 'Chữ Hán', icon: <span className="ld-step-kanji" lang="ja">字</span>, done: kanjiDone },
    { id: 'grammar', label: 'Ngữ pháp', icon: <GraduationCap size={17} />, done: !!grammarSeen[lesson.id] },
    { id: 'practice', label: 'Luyện tập', short: 'Luyện', icon: <Dumbbell size={17} />, done: stats.done },
    { id: 'write', label: 'Viết câu', short: 'Viết', icon: <PenLine size={17} />, done: (progress.writing?.[lesson.id] ?? 0) > 0 },
    { id: 'read', label: 'Bài đọc', short: 'Đọc', icon: <FileText size={17} />, done: (progress.readings?.[lesson.id] ?? 0) > 0 },
    { id: 'listen', label: 'Nghe', icon: <Headphones size={17} />, done: listenDone },
  ]
  const steps = allSteps.filter((s) => s.id !== 'kanji' || hasKanji)
  const stepIdx = steps.findIndex((s) => s.id === step)
  const doneSteps = steps.filter((s) => s.done).length

  const go = (s: Step) => {
    setStep(s)
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' })
  }

  // Bước Luyện tập: số từ cần học để đạt 80%, chặng hiện tại của lộ trình 4 chế độ, các từ hay sai
  const need = Math.ceil(stats.total * LESSON_PASS)
  const remaining = Math.max(0, need - stats.learned)
  const practicedModes = practiced[lesson.id] ?? []
  const currentMode = PRACTICE.find((m) => !practicedModes.includes(m.mode))?.mode
  const startPractice = (mode: StudyMode, subset?: VocabularyItem[]) => {
    if (!practicedModes.includes(mode)) setPracticed({ ...practiced, [lesson.id]: [...practicedModes, mode] })
    onPractice(mode, direction, subset)
  }
  // Từ hay sai: nhiều lần sai nhất trước, bằng nhau thì từ ở hộp ôn thấp hơn trước
  const weakWords = words
    .map((w) => ({ w, p: get(w.id) }))
    .filter(({ p }) => (p.wrong ?? 0) > 0)
    .sort((a, b) => (b.p.wrong ?? 0) - (a.p.wrong ?? 0) || (a.p.srs?.box ?? 0) - (b.p.srs?.box ?? 0))
    .slice(0, 5)

  /** Phần Viết câu kế tiếp chưa làm (cho lời dặn ở thanh dưới) */
  const writeLeft = writeTabs.find((t) => !t.score)
  const readDone = readParts[0].score > 0

  return (
    <div ref={rootRef} className={`lesson-detail ${furigana ? '' : 'no-furigana'}`}>
      <div className="ld-top">
        <button className="icon-btn" onClick={onBack} title="Về danh sách bài" aria-label="Về Giáo trình">
          <ArrowLeft size={22} />
        </button>
        <div className="ld-heading">
          <span className="ld-unit">
            <span className="ld-unit-root">
              <button onClick={onBack}>Giáo trình</button> /{' '}
            </span>
            Chương {unitIdx + 1} · {lesson.unit}
          </span>
          <h1 className="ld-title">
            Bài {index + 1} · {lesson.title}
          </h1>
        </div>
        <button
          className={`ld-furi ${furigana ? 'on' : ''}`}
          aria-pressed={furigana}
          aria-label={`Furigana đang ${furigana ? 'bật' : 'tắt'}`}
          onClick={() => setFurigana(!furigana)}
          title="Bật/tắt furigana"
        >
          <span lang="ja" aria-hidden="true">ふ</span>
          <span className="ld-furi-label"> Furigana</span>
        </button>
      </div>

      <div className="ld-progress">
        <div
          className="ld-progress-bar"
          role="progressbar"
          aria-label="Số bước đã xong"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={doneSteps}
        >
          <span style={{ width: `${(doneSteps / steps.length) * 100}%` }} />
        </div>
        <span>
          Bước {stepIdx + 1}/{steps.length}
          <span className="ld-progress-extra">
            {' '}
            · đã học {stats.learned}/{stats.total} từ
          </span>
        </span>
      </div>

      <div className={`ld-steps-wrap ${more.left ? 'more-left' : ''} ${more.right ? 'more-right' : ''}`}>
        <div className="ld-steps" role="tablist" aria-label="Các bước của bài" ref={stepsRef} onScroll={updateMore}>
          {steps.map((s, i) => {
            const on = step === s.id
            return (
              <button
                key={s.id}
                role="tab"
                aria-selected={on}
                className={`ld-step ${on ? 'active' : ''} ${s.done ? 'done' : ''}`}
                onClick={() => go(s.id)}
                title={s.done ? `${s.label} · đã xong` : s.label}
              >
                {s.done && !on ? (
                  <span className="ld-step-ck" aria-label="đã xong">
                    <Check size={13} strokeWidth={3.5} />
                  </span>
                ) : (
                  <span className="ld-step-num">{s.done ? <Check size={13} strokeWidth={3.5} /> : i + 1}</span>
                )}
                {s.icon}
                {/* Điện thoại: thanh tiến trình 7 vòng chia đều, dùng tên ngắn */}
                <span className={s.short ? 'ld-step-long' : 'ld-step-label'}>{s.label}</span>
                {s.short && <span className="ld-step-short">{s.short}</span>}
              </button>
            )
          })}
        </div>
      </div>

      {step === 'learn' && (
        <>
          <div className="ld-learn-bar">
            <p className="ld-hint">
              Đọc to từng từ, xem ảnh và câu ví dụ. Khi thấy đã quen mặt hết thì sang bước tiếp theo.
            </p>
            <div className="ld-view" role="group" aria-label="Cách xem">
              <button className={learnView === 'focus' ? 'on' : ''} aria-pressed={learnView === 'focus'} onClick={() => setLearnView('focus')}>
                <Square size={15} /> Từng từ
              </button>
              <button className={learnView === 'all' ? 'on' : ''} aria-pressed={learnView === 'all'} onClick={() => setLearnView('all')}>
                <LayoutGrid size={15} /> Cả bài
              </button>
            </div>
          </div>
          {learnView === 'focus' ? (
            <LearnFocus
              key={lesson.id}
              words={words}
              examples={content?.examples}
              allKanji={allKanji}
              lessonKanji={lessonKanji.map((k) => k.c)}
              onOpenKanji={() => go('kanji')}
              nextLabel={hasKanji ? 'Sang bước Chữ Hán' : 'Sang bước Ngữ pháp'}
              onNext={() => go(hasKanji ? 'kanji' : 'grammar')}
            />
          ) : (
            <div className="word-cards">
              {words.map((w) => {
                const ex = content?.examples[w.id]
                const p = get(w.id)
                return (
                  <article key={w.id} className={`word-card ${isLearned(p) ? 'learned' : ''}`}>
                    <div className="wc-img">
                      <WordImage word={w} size="tile" credit />
                    </div>
                    <div className="wc-body">
                      <div className="wc-head">
                        <div className="wc-jp" lang="ja">
                          <span className="wc-word">{w.kanji || w.kana}</span>
                          {w.kanji && <span className="wc-kana">{w.kana}</span>}
                          <span className="wc-romaji">{w.romaji}</span>
                        </div>
                        <div className="wc-actions">
                          <button className="icon-btn sm" onClick={() => speak(w.kana)} title="Nghe phát âm">
                            <Volume2 size={16} />
                          </button>
                          <button
                            className={`icon-btn sm ${p.starred ? 'starred' : ''}`}
                            onClick={() => toggleStar(w.id)}
                            title={p.starred ? 'Bỏ sao' : 'Gắn sao'}
                            aria-pressed={!!p.starred}
                          >
                            <Star size={16} fill={p.starred ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </div>
                      <p className="wc-meaning">{w.meaningVi}</p>
                      {ex ? (
                        <>
                          <button className="wc-example" onClick={() => speakSentence(rubySpeech(ex.jp), 0.85)} title="Nghe câu ví dụ">
                            <Ruby text={ex.jp} />
                            <Volume2 size={14} className="wc-ex-icon" />
                          </button>
                          <p className="wc-example-vi">{ex.vi}</p>
                          <p className="wc-tip">
                            <Lightbulb size={14} /> {ex.tip}
                          </p>
                        </>
                      ) : (
                        !content && <p className="wc-loading">Đang tải câu ví dụ…</p>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
          <NextBar
            mood="hello"
            title={`Đã học ${stats.learned}/${stats.total} từ của bài`}
            titleShort={`Đã học ${stats.learned}/${stats.total} từ`}
            sub={
              hasKanji
                ? `Tiếp theo: Chữ Hán · ${lessonKanji.length} chữ mới của bài`
                : 'Tiếp theo: Ngữ pháp · mẫu câu của bài'
            }
            subShort={hasKanji ? `Tiếp: Chữ Hán · ${lessonKanji.length} chữ mới` : 'Tiếp: Ngữ pháp · mẫu câu'}
            next={
              hasKanji
                ? { label: 'Sang Chữ Hán', short: 'Chữ Hán', onClick: () => go('kanji') }
                : { label: 'Sang Ngữ pháp', short: 'Ngữ pháp', onClick: () => go('grammar') }
            }
          />
        </>
      )}

      {step === 'kanji' && allKanji && hasKanji && (
        <>
          <KanjiStep key={lesson.id} lessonId={lesson.id} num={index + 1} kanji={lessonKanji} all={allKanji} />
          <NextBar
            mood={kanjiDone ? 'happy' : 'think'}
            title={kanjiDone ? 'Đã luyện hết chữ Hán của bài' : 'Luyện xong chữ Hán rồi?'}
            titleShort={kanjiDone ? 'Đã luyện hết chữ Hán' : undefined}
            sub={
              grammar?.points.length
                ? `Tiếp theo: Ngữ pháp · ${grammar.points.length} mẫu câu: ${grammar.points.map((p) => p.pattern).join(' và ')}`
                : 'Tiếp theo: Ngữ pháp · mẫu câu của bài'
            }
            subShort={grammar?.points.length ? `Tiếp: Ngữ pháp · ${grammar.points.length} mẫu câu` : 'Tiếp: Ngữ pháp · mẫu câu'}
            back={{ label: 'Xem lại từ', onClick: () => go('learn') }}
            next={{ label: 'Sang Ngữ pháp', short: 'Ngữ pháp', onClick: () => go('grammar') }}
          />
        </>
      )}

      {step === 'grammar' && (
        <>
          {grammar ? (
            <GrammarView
              points={grammar.points}
              onSelfCheck={() => {
                if (!grammarSeen[lesson.id]) setGrammarSeen({ ...grammarSeen, [lesson.id]: true })
              }}
            />
          ) : (
            <p className="ld-hint">{content ? 'Bài này chưa có phần ngữ pháp.' : 'Đang tải ngữ pháp…'}</p>
          )}
          <NextBar
            mood={grammarSeen[lesson.id] ? 'happy' : 'think'}
            title={
              grammarSeen[lesson.id]
                ? 'Đã tự kiểm tra xong ngữ pháp của bài'
                : 'Đọc giải thích, nghe câu ví dụ rồi tự kiểm tra'
            }
            titleShort={grammarSeen[lesson.id] ? 'Đã tự kiểm tra ngữ pháp' : 'Đọc, nghe rồi tự kiểm tra'}
            sub={`Tiếp theo: Luyện tập · ôn ${stats.total} từ của bài qua 4 chế độ`}
            subShort={`Tiếp: Luyện tập · ôn ${stats.total} từ`}
            back={{ label: hasKanji ? 'Xem lại chữ Hán' : 'Xem lại từ', onClick: () => go(hasKanji ? 'kanji' : 'learn') }}
            next={{ label: 'Sang Luyện tập', short: 'Luyện tập', onClick: () => go('practice') }}
          />
        </>
      )}

      {step === 'practice' && (
        <>
          <div className="pr-intro">
            <Mascot mood="hello" size={64} />
            <p className="pr-say">
              Làm lần lượt từ <b>①</b> đến <b>④</b>, mỗi chế độ khó hơn một chút. Học được{' '}
              <b>
                {need}/{stats.total} từ (80%)
              </b>{' '}
              là bài được tính hoàn thành.
            </p>
          </div>

          <section className="pr-summary">
            <div className="pr-ring">
              <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
                <circle className="pr-ring-track" cx="60" cy="60" r="50" />
                <circle
                  className="pr-ring-fill"
                  cx="60"
                  cy="60"
                  r="50"
                  strokeDasharray={`${stats.ratio * RING_C} ${RING_C}`}
                  transform="rotate(-90 60 60)"
                />
              </svg>
              <span className="pr-ring-num">
                <b>{stats.learned}</b>
                <span>/{stats.total} từ</span>
              </span>
            </div>
            <div className="pr-summary-main">
              <div className="pr-summary-head">
                <h2>
                  Đã học {stats.learned}/{stats.total} từ
                </h2>
                <span className={`pr-tag pr-summary-tag ${remaining ? 'gold' : 'green'}`}>
                  {remaining ? `Còn ${remaining} từ nữa là xong bài` : 'Đã xong bài'}
                </span>
              </div>
              <div
                className="pr-bar"
                role="progressbar"
                aria-label="Số từ đã học"
                aria-valuemin={0}
                aria-valuemax={stats.total}
                aria-valuenow={stats.learned}
              >
                <div className="pr-bar-track">
                  <span style={{ width: `${stats.ratio * 100}%` }} />
                </div>
                <i className="pr-bar-mark" style={{ left: `${LESSON_PASS * 100}%` }} aria-hidden="true" />
                <span className="pr-bar-label" style={{ left: `${LESSON_PASS * 100}%` }} aria-hidden="true">
                  80%
                </span>
              </div>
              {/* Điện thoại: dòng dưới thanh (thay nhãn 80% và thẻ "Còn N từ" ở trên) */}
              <div className="pr-bar-foot">
                <span className={remaining ? 'gold' : 'green'}>
                  {remaining ? `Còn ${remaining} từ là xong bài` : 'Đã xong bài'}
                </span>
                <span>mốc 80%</span>
              </div>
              <div className="pr-dir" role="group" aria-label="Chiều hỏi">
                <span className="pr-dir-label" aria-hidden="true">
                  Chiều hỏi
                </span>
                <div className="pr-dir-opts">
                  {(
                    [
                      ['jp-vi', 'Nhật → Việt'],
                      ['vi-jp', 'Việt → Nhật'],
                      ['mixed', 'Trộn lẫn'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      className={`pr-chip ${direction === id ? 'on' : ''}`}
                      aria-pressed={direction === id}
                      onClick={() => setDirection(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <div className="pr-grid">
            <section className="pr-path" aria-label="4 chế độ luyện">
              {PRACTICE.map((m, i) => {
                const done = practicedModes.includes(m.mode)
                const cur = m.mode === currentMode
                return (
                  <div key={m.mode} className={`pr-mode ${done ? 'done' : ''} ${cur ? 'cur' : ''}`}>
                    <span className="pr-mode-badge" aria-hidden="true">
                      {done ? <Check size={26} strokeWidth={3} /> : i + 1}
                    </span>
                    <div className="pr-mode-text">
                      <div className="pr-mode-title">
                        <b>
                          <span className="pr-mode-circ">
                            {CIRCLED[i]}{' '}
                          </span>
                          {m.label}
                        </b>
                        {cur && <span className="pr-tag red">Tiếp theo</span>}
                      </div>
                      <span className="pr-mode-desc">
                        {done && <span className="pr-mode-state-m">Đã luyện · </span>}
                        {m.desc}
                      </span>
                    </div>
                    <span className="pr-mode-state">{done ? 'Đã luyện' : 'Chưa làm'}</span>
                    {cur ? (
                      <Button className="pr-mode-btn" onClick={() => startPractice(m.mode)}>
                        {practicedModes.length ? 'Làm tiếp' : 'Bắt đầu'} <ArrowRight size={18} aria-hidden="true" />
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        className="pr-mode-btn"
                        icon={done ? <RotateCcw size={15} /> : undefined}
                        onClick={() => startPractice(m.mode)}
                      >
                        {done ? 'Làm lại' : 'Bắt đầu'}
                      </Button>
                    )}
                  </div>
                )
              })}
            </section>

            <section className="pr-weak" aria-labelledby="pr-weak-h">
              <div className="pr-weak-head">
                <h2 id="pr-weak-h">Từ hay sai</h2>
                {weakWords.length > 0 && <span>{weakWords.length} từ</span>}
              </div>
              {weakWords.length ? (
                <>
                  <ul id="pr-weak-list" className={`pr-weak-list ${weakOpen ? 'open' : ''}`}>
                    {weakWords.map(({ w, p }, i) => (
                      <li key={w.id} className={i >= WEAK_PEEK ? 'pr-weak-more' : undefined}>
                        <b lang="ja">{w.kanji || w.kana}</b>
                        {w.kanji && (
                          <span className="pr-weak-kana" lang="ja">
                            {w.kana}
                          </span>
                        )}
                        <span className="pr-weak-vi">{w.meaningVi}</span>
                        <span className={`pr-tag ${(p.wrong ?? 0) >= 2 ? 'red' : 'gold'}`}>sai {p.wrong}</span>
                      </li>
                    ))}
                  </ul>
                  {weakWords.length > WEAK_PEEK && (
                    <button
                      type="button"
                      className="pr-weak-toggle"
                      aria-expanded={weakOpen}
                      aria-controls="pr-weak-list"
                      onClick={() => setWeakOpen(!weakOpen)}
                    >
                      {weakOpen ? 'Thu gọn' : `+ ${weakWords.length - WEAK_PEEK} từ nữa`}
                    </button>
                  )}
                  <Button
                    variant="gold"
                    fullWidth
                    onClick={() => startPractice('quiz', weakWords.map(({ w }) => w))}
                  >
                    Luyện riêng {weakWords.length} từ này
                  </Button>
                </>
              ) : (
                <p className="pr-weak-empty">
                  Chưa có từ nào trả lời sai. Từ nào bạn hay nhầm khi luyện sẽ hiện ở đây để ôn riêng.
                </p>
              )}
            </section>
          </div>

          <NextBar
            mood={remaining ? 'hello' : 'happy'}
            title={remaining ? `Còn ${remaining} từ nữa là đạt 80%` : 'Đã đạt 80%, bài được tính hoàn thành'}
            titleShort={remaining ? `Còn ${remaining} từ là đạt 80%` : 'Đã đạt 80% · xong bài'}
            sub="Tiếp theo: Viết câu · ghép câu, chọn trợ từ, dịch câu và viết đoạn"
            subShort={`Tiếp: Viết câu · ${writeTabs.length} phần`}
            back={{ label: 'Xem lại ngữ pháp', onClick: () => go('grammar') }}
            next={{ label: 'Sang Viết câu', short: 'Viết câu', onClick: () => go('write') }}
          />
        </>
      )}

      {step === 'write' && (
        <>
          <SubParts
            parts={writeTabs}
            active={writeTab}
            label="Phần luyện viết"
            onSelect={(id) => setWriteTab(id as WriteTab)}
          />
          {grammar?.points.length ? <GrammarChips points={grammar.points} /> : null}
          {!content ? (
            <p className="ld-hint">Đang tải bài tập…</p>
          ) : writeTab === 'build' ? (
            <>
              <p className="ld-hint">Xếp các cụm từ thành câu tiếng Nhật đúng trật tự.</p>
              <BuildView key={lesson.id} lessonId={lesson.id} items={buildItems} />
            </>
          ) : writeTab === 'particle' && practice ? (
            <>
              <p className="ld-hint">
                Chọn trợ từ đúng (は, が, を, に, で…) cho từng chỗ trống, đọc kỹ giải thích sau mỗi câu.
              </p>
              <ParticleView key={lesson.id} lessonId={lesson.id} items={practice.particles} />
            </>
          ) : writeTab === 'compose' && practice ? (
            <>
              <p className="ld-hint">
                Ghép các câu đã học thành một đoạn ngắn, bấm <b>Kiểm tra</b> rồi so với bài mẫu.
              </p>
              <CompositionView key={lesson.id} lessonId={lesson.id} comp={practice.composition} />
            </>
          ) : (
            <>
              <p className="ld-hint">
                Tự dịch cả câu Nhật ↔ Việt. <b>Mức 1–3</b> khó dần, mức 3 dùng cả kiến thức các bài trước.
              </p>
              {writeItems.length ? (
                <WritingView key={lesson.id} lessonId={lesson.id} exercises={writeItems} />
              ) : (
                <p className="ld-hint">Bài này chưa có bài tập viết câu.</p>
              )}
            </>
          )}
          <NextBar
            mood={writeLeft ? 'think' : 'happy'}
            title={writeLeft ? `Còn phần ${writeLeft.label}` : `Đã xong cả ${writeTabs.length} phần Viết câu`}
            titleShort={writeLeft ? undefined : `Đã xong ${writeTabs.length} phần Viết câu`}
            sub="Tiếp theo: Bài đọc · đọc hiểu và dịch đoạn văn"
            subShort="Tiếp: Bài đọc · đọc hiểu, dịch đoạn"
            back={{ label: 'Xem lại ngữ pháp', onClick: () => go('grammar') }}
            next={{ label: 'Sang Bài đọc', short: 'Bài đọc', onClick: () => go('read') }}
          />
        </>
      )}

      {step === 'read' && (
        <>
          {reading && (
            <SubParts
              parts={readParts}
              active={readTab}
              label="Phần bài đọc"
              onSelect={(id) => setReadTab(id as 'read' | 'translate')}
            />
          )}
          {reading && readTab === 'translate' ? (
            <>
              <p className="ld-hint">Dịch từng câu của đoạn văn; cả đoạn luôn hiện để bạn dịch theo ngữ cảnh.</p>
              <ParagraphView key={lesson.id} lessonId={lesson.id} reading={reading} />
            </>
          ) : reading ? (
            <ReadingView key={lesson.id} lessonId={lesson.id} reading={reading} />
          ) : (
            <p className="ld-hint">{content ? 'Bài này chưa có bài đọc.' : 'Đang tải bài đọc…'}</p>
          )}
          <NextBar
            mood={readDone ? 'happy' : 'hello'}
            title={readDone ? 'Đã xong phần đọc hiểu' : 'Trả lời hết câu hỏi là xong Bài đọc'}
            titleShort={readDone ? undefined : 'Trả lời hết câu hỏi là xong'}
            sub="Tiếp theo: Nghe · nghe hiểu hội thoại rồi nghe chép từng câu"
            subShort="Tiếp: Nghe · nghe hiểu và nghe chép"
            back={{ label: 'Luyện viết câu', onClick: () => go('write') }}
            next={{ label: 'Sang Nghe', short: 'Nghe', onClick: () => go('listen') }}
          />
        </>
      )}

      {step === 'listen' && (
        <>
          {content ? <ListenStep lessonId={lesson.id} reading={reading} /> : <p className="ld-hint">Đang tải…</p>}
          {onNext ? (
            <NextBar
              finish
              mood="happy"
              title={listenDone ? `Hoàn thành Bài ${index + 1}!` : `Nghe chép xong là hoàn thành Bài ${index + 1}!`}
              titleShort={listenDone ? undefined : `Còn nghe chép là xong Bài ${index + 1}!`}
              sub={`Tiếp theo: Bài ${index + 2}${nextTitle ? ` · ${nextTitle}` : ''}`}
              subShort={`Tiếp: Bài ${index + 2}${nextTitle ? ` · ${nextTitle}` : ''}`}
              back={{ label: 'Về bài đọc', onClick: () => go('read') }}
              next={{ label: `Học Bài ${index + 2}`, short: `Bài ${index + 2}`, onClick: onNext }}
            />
          ) : (
            <NextBar
              mood={listenDone ? 'happy' : 'hello'}
              title={listenDone ? `Hoàn thành Bài ${index + 1}, bài cuối của giáo trình!` : 'Nghe chép xong là hoàn thành bài cuối'}
              titleShort={listenDone ? 'Hoàn thành cả giáo trình!' : 'Nghe chép xong là xong bài cuối'}
              sub="Từ của các bài sẽ tiếp tục vào Ôn tập hằng ngày."
              subShort="Từ sẽ vào Ôn tập hằng ngày"
              back={{ label: 'Về bài đọc', onClick: () => go('read') }}
              next={{ label: 'Về Giáo trình', short: 'Giáo trình', onClick: onBack }}
            />
          )}
        </>
      )}
    </div>
  )
}
