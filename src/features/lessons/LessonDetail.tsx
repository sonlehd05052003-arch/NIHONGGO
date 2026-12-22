import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, LayoutGrid, Square, Dumbbell, FileText, GraduationCap, PenLine, Headphones, Volume2, Star, Lightbulb, Check, Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Ruby } from '@/components/ui/Ruby'
import { WordImage } from '@/components/ui/WordImage'
import { useContent } from '@/hooks/useContent'
import { useKanjiList } from '@/hooks/useKanjiList'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useProgress } from '@/hooks/useProgress'
import { UNITS, lessonStats, lessonWords, rubySpeech } from '@/services/lessons'
import { kanjiStatus } from '@/services/kanji'
import { isLearned } from '@/services/srs'
import { makeTiles } from '@/services/sentenceBuild'
import { speak, speakSentence } from '@/services/vocabularyService'
import type { Lesson, QuizDirection, StudyMode } from '@/types'
import { BuildView, type BuildItem } from './BuildView'
import { CompositionView } from './CompositionView'
import { ParticleView } from './ParticleView'
import { GrammarAside, GrammarView } from './GrammarView'
import { ParagraphView } from './ParagraphView'
import { KanjiStep } from './KanjiStep'
import { LearnFocus } from './LearnFocus'
import { ListenStep } from './ListenStep'
import { ReadingView } from './ReadingView'
import { WritingView } from './WritingView'

export type Step = 'learn' | 'kanji' | 'grammar' | 'practice' | 'write' | 'read' | 'listen'

const PRACTICE: { mode: StudyMode; label: string; desc: string }[] = [
  { mode: 'flashcard', label: '① Thẻ ghi nhớ', desc: 'Làm quen: lật thẻ, tự đánh giá' },
  { mode: 'quiz', label: '② Trắc nghiệm', desc: 'Nhận diện: chọn nghĩa đúng' },
  { mode: 'match', label: '③ Ghép thẻ', desc: 'Phản xạ: ghép từ với nghĩa' },
  { mode: 'typing', label: '④ Gõ đáp án', desc: 'Nhớ sâu: tự gõ ra đáp án' },
]

export const LessonDetail: React.FC<{
  lesson: Lesson
  index: number
  onBack: () => void
  /** Mở bài kế tiếp, ở bước được chỉ định */
  onNext?: () => void
  onPractice: (mode: StudyMode, direction: QuizDirection) => void
}> = ({ lesson, index, onBack, onNext, onPractice }) => {
  const { get, toggleStar, progress, getKanji } = useProgress()
  const content = useContent()
  const [step, setStep] = useState<Step>('learn')
  // Màn hẹp thanh bước vuốt ngang được: đổi bước (bấm tab hoặc nút "tiếp") thì đưa bước đang chọn ra giữa
  const stepsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = stepsRef.current
    const btn = box?.querySelector<HTMLElement>('.ld-step.active')
    if (!box || !btn || box.scrollWidth <= box.clientWidth) return
    box.scrollTo({ left: btn.offsetLeft - (box.clientWidth - btn.offsetWidth) / 2, behavior: 'smooth' })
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
  const [furigana, setFurigana] = useLocalStorage('nihongo_furigana', true)
  const [direction, setDirection] = useLocalStorage<QuizDirection>('nihongo_lesson_direction', 'jp-vi')
  /** Bước Học từ: từng thẻ (mặc định) hay cả bài một lượt */
  const [learnView, setLearnView] = useLocalStorage<'focus' | 'all'>('nihongo_learn_view', 'focus')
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
  const writeTabs = [
    { id: 'build', label: 'Ghép câu', done: (progress.building?.[lesson.id] ?? 0) > 0 },
    { id: 'particle', label: 'Trợ từ', done: (progress.particles?.[lesson.id] ?? 0) > 0, hide: !practice },
    { id: 'write', label: 'Dịch câu', done: (progress.writing?.[lesson.id] ?? 0) > 0 },
    { id: 'compose', label: 'Viết đoạn', done: (progress.compositions?.[lesson.id] ?? 0) > 0, hide: !practice },
  ].filter((t) => !t.hide)
  type WriteTab = 'build' | 'particle' | 'write' | 'compose'
  // Mặc định mở phần đầu tiên chưa làm
  const [writeTab, setWriteTab] = useState<WriteTab>(
    () => (writeTabs.find((t) => !t.done)?.id ?? 'build') as WriteTab,
  )
  const [readTab, setReadTab] = useState<'read' | 'translate'>('read')
  // Bước Nghe xong khi đã làm nghe chép chính tả
  const listenDone = (progress.dictation?.[lesson.id] ?? 0) > 0
  const [grammarSeen, setGrammarSeen] = useLocalStorage<Record<string, true>>('nihongo_grammar_seen', {})

  // Chữ Hán xuất hiện lần đầu ở bài này (bài không có chữ nào thì bỏ bước)
  const allKanji = useKanjiList()
  const lessonKanji = allKanji?.filter((k) => k.lesson === index + 1) ?? []
  const hasKanji = lessonKanji.length > 0
  const kanjiDone =
    hasKanji && lessonKanji.every((k) => kanjiStatus(getKanji(k.c)) !== 'new')

  const allSteps: { id: Step; label: string; icon: React.ReactNode; done: boolean }[] = [
    { id: 'learn', label: 'Học từ', icon: <BookOpen size={16} />, done: stats.learned > 0 },
    { id: 'kanji', label: 'Chữ Hán', icon: <span className="ld-step-kanji" lang="ja">字</span>, done: kanjiDone },
    { id: 'grammar', label: 'Ngữ pháp', icon: <GraduationCap size={16} />, done: !!grammarSeen[lesson.id] },
    { id: 'practice', label: 'Luyện tập', icon: <Dumbbell size={16} />, done: stats.done },
    { id: 'write', label: 'Viết câu', icon: <PenLine size={16} />, done: (progress.writing?.[lesson.id] ?? 0) > 0 },
    { id: 'read', label: 'Bài đọc', icon: <FileText size={16} />, done: (progress.readings?.[lesson.id] ?? 0) > 0 },
    { id: 'listen', label: 'Nghe', icon: <Headphones size={16} />, done: listenDone },
  ]
  const steps = allSteps.filter((s) => s.id !== 'kanji' || hasKanji)

  const go = (s: Step) => {
    setStep(s)
    if (s === 'grammar' && !grammarSeen[lesson.id]) setGrammarSeen({ ...grammarSeen, [lesson.id]: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className={`lesson-detail ${furigana ? '' : 'no-furigana'}`}>
      <div className="ld-top">
        <button className="icon-btn" onClick={onBack} title="Về danh sách bài">
          <ArrowLeft size={20} />
        </button>
        <div className="ld-heading">
          <span className="ld-unit">
            <button onClick={onBack}>Giáo trình</button> / Chương {unitIdx + 1} · {lesson.unit}
          </span>
          <h1 className="ld-title">
            Bài {index + 1} · {lesson.title}
          </h1>
        </div>
        <button
          className={`chip ${furigana ? 'active' : ''}`}
          onClick={() => setFurigana(!furigana)}
          title="Bật/tắt furigana"
        >
          {furigana ? <Eye size={14} /> : <EyeOff size={14} />} Furigana
        </button>
      </div>

      <div className="ld-progress">
        <div className="ld-progress-bar">
          <span style={{ width: `${stats.ratio * 100}%` }} />
        </div>
        <span>
          Đã học {stats.learned}/{stats.total} từ
        </span>
      </div>

      <div className={`ld-steps-wrap ${more.left ? 'more-left' : ''} ${more.right ? 'more-right' : ''}`}>
      <div className="ld-steps" role="tablist" ref={stepsRef} onScroll={updateMore}>
        {steps.map((s, i) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={step === s.id}
            className={`ld-step ${step === s.id ? 'active' : ''} ${s.done ? 'done' : ''}`}
            onClick={() => go(s.id)}
          >
            <span className="ld-step-num">{s.done ? <Check size={14} /> : i + 1}</span>
            {s.icon}
            <span>{s.label}</span>
          </button>
        ))}
      </div>
      </div>

      {step === 'learn' && (
        <>
          <div className="ld-learn-bar">
            <p className="ld-hint">
              Đọc to từng từ, xem ảnh và câu ví dụ. Khi thấy đã quen mặt hết thì sang bước <b>Luyện tập</b>.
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
          <>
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
          <div className="ld-footer">
            {hasKanji ? (
              <Button size="lg" icon={<ArrowRight size={18} />} onClick={() => go('kanji')}>
                Sang chữ Hán
              </Button>
            ) : (
              <Button size="lg" icon={<ArrowRight size={18} />} onClick={() => go('grammar')}>
                Sang ngữ pháp
              </Button>
            )}
          </div>
          </>
          )}
        </>
      )}

      {step === 'kanji' && allKanji && hasKanji && (
        <>
          <KanjiStep key={lesson.id} lessonId={lesson.id} num={index + 1} kanji={lessonKanji} all={allKanji} />
          <div className="ld-footer">
            <Button variant="outline" icon={<ArrowLeft size={16} />} onClick={() => go('learn')}>
              Xem lại từ
            </Button>
            <Button size="lg" icon={<ArrowRight size={18} />} onClick={() => go('grammar')}>
              Sang ngữ pháp
            </Button>
          </div>
        </>
      )}

      {step === 'grammar' && (
        <>
          <p className="ld-hint">
            Đọc giải thích, nghe các câu ví dụ và thử tự đặt một câu tương tự. Sau đó luyện từ vựng rồi sang bước{' '}
            <b>Viết câu</b> để dùng mẫu câu này.
          </p>
          {grammar ? (
            <GrammarView points={grammar.points} />
          ) : (
            <p className="ld-hint">{content ? 'Bài này chưa có phần ngữ pháp.' : 'Đang tải ngữ pháp…'}</p>
          )}
          <div className="ld-footer">
            <Button variant="outline" icon={<ArrowLeft size={16} />} onClick={() => go(hasKanji ? 'kanji' : 'learn')}>
              {hasKanji ? 'Xem lại chữ Hán' : 'Xem lại từ'}
            </Button>
            <Button size="lg" icon={<ArrowRight size={18} />} onClick={() => go('practice')}>
              Sang luyện tập
            </Button>
          </div>
        </>
      )}

      {step === 'practice' && (
        <>
          <p className="ld-hint">
            Làm lần lượt từ ① đến ④ — mỗi chế độ khó hơn một chút. Bài được tính <b>hoàn thành</b> khi bạn đã
            học ít nhất 80% số từ.
          </p>
          <div className="setup-row ld-direction">
            <span className="setup-row-label">Chiều hỏi</span>
            <div className="chip-group">
              {(
                [
                  ['jp-vi', 'Nhật → Việt'],
                  ['vi-jp', 'Việt → Nhật'],
                  ['mixed', 'Trộn lẫn'],
                ] as const
              ).map(([id, label]) => (
                <button key={id} className={`chip ${direction === id ? 'active' : ''}`} onClick={() => setDirection(id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="practice-grid">
            {PRACTICE.map((m) => (
              <button key={m.mode} className="practice-card" onClick={() => onPractice(m.mode, direction)}>
                <span className="pc-label">{m.label}</span>
                <span className="pc-desc">{m.desc}</span>
                <ArrowRight size={18} className="pc-arrow" />
              </button>
            ))}
          </div>
          <div className="ld-footer">
            <Button variant="outline" icon={<ArrowLeft size={16} />} onClick={() => go('grammar')}>
              Xem lại ngữ pháp
            </Button>
            <Button size="lg" icon={<PenLine size={18} />} onClick={() => go('write')}>
              Sang viết câu
            </Button>
          </div>
        </>
      )}

      {step === 'write' && (
        <>
          <div className={grammar?.points.length ? 'wr-layout' : undefined}>
          {grammar?.points.length ? <GrammarAside points={grammar.points} /> : null}
          <div className="wr-main">
          <div className="ld-subtabs" role="tablist" aria-label="Phần luyện viết">
            {writeTabs.map((t, i) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={writeTab === t.id}
                className={`ld-subtab ${writeTab === t.id ? 'active' : ''} ${t.done ? 'done' : ''}`}
                onClick={() => setWriteTab(t.id as WriteTab)}
              >
                {t.done ? <Check size={14} /> : <span className="ld-subtab-num">{i + 1}</span>} {t.label}
              </button>
            ))}
          </div>
          {!content ? (
            <p className="ld-hint">Đang tải bài tập…</p>
          ) : writeTab === 'build' ? (
            <>
              <p className="ld-hint">
                Làm quen cách đặt câu: xếp các cụm từ thành câu tiếng Nhật đúng trật tự. Ghép thạo rồi thì sang phần{' '}
                <b>Trợ từ</b> và <b>Dịch câu</b>.
              </p>
              <BuildView key={lesson.id} lessonId={lesson.id} items={buildItems} />
            </>
          ) : writeTab === 'particle' && practice ? (
            <>
              <p className="ld-hint">
                Trợ từ (は, が, を, に, で…) quyết định nghĩa của câu — người Việt hay nhầm nhất. Chọn trợ từ đúng cho
                từng chỗ trống, đọc kỹ phần giải thích sau mỗi câu.
              </p>
              <ParticleView key={lesson.id} lessonId={lesson.id} items={practice.particles} />
            </>
          ) : writeTab === 'compose' && practice ? (
            <>
              <p className="ld-hint">
                Ghép các câu đã học thành một đoạn văn ngắn của riêng bạn. Viết xong bấm <b>Kiểm tra</b> rồi so với bài
                mẫu.
              </p>
              <CompositionView key={lesson.id} lessonId={lesson.id} comp={practice.composition} />
            </>
          ) : (
            <>
              <p className="ld-hint">
                Tự dịch cả câu: Nhật → Việt và Việt → Nhật. Câu có nhãn <b>Mức 1–3</b> khó dần — mức 3 kết hợp kiến thức
                các bài trước. Quên mẫu câu thì quay lại bước <b>Ngữ pháp</b>.
              </p>
              {writeItems.length ? (
                <WritingView key={lesson.id} lessonId={lesson.id} exercises={writeItems} />
              ) : (
                <p className="ld-hint">Bài này chưa có bài tập viết câu.</p>
              )}
            </>
          )}
          </div>
          </div>
          <div className="ld-footer">
            <Button variant="outline" icon={<ArrowLeft size={16} />} onClick={() => go('grammar')}>
              Xem lại ngữ pháp
            </Button>
            <Button size="lg" icon={<FileText size={18} />} onClick={() => go('read')}>
              Sang bài đọc
            </Button>
          </div>
        </>
      )}

      {step === 'read' && (
        <>
          {reading && (
            <div className="ld-subtabs" role="tablist" aria-label="Phần bài đọc">
              <button
                role="tab"
                aria-selected={readTab === 'read'}
                className={`ld-subtab ${readTab === 'read' ? 'active' : ''} ${(progress.readings?.[lesson.id] ?? 0) > 0 ? 'done' : ''}`}
                onClick={() => setReadTab('read')}
              >
                {(progress.readings?.[lesson.id] ?? 0) > 0 ? <Check size={14} /> : <span className="ld-subtab-num">1</span>}{' '}
                Đọc hiểu
              </button>
              <button
                role="tab"
                aria-selected={readTab === 'translate'}
                className={`ld-subtab ${readTab === 'translate' ? 'active' : ''} ${(progress.translation?.[lesson.id] ?? 0) > 0 ? 'done' : ''}`}
                onClick={() => setReadTab('translate')}
              >
                {(progress.translation?.[lesson.id] ?? 0) > 0 ? (
                  <Check size={14} />
                ) : (
                  <span className="ld-subtab-num">2</span>
                )}{' '}
                Dịch đoạn văn
              </button>
            </div>
          )}
          {reading && readTab === 'translate' ? (
            <>
              <p className="ld-hint">
                Dịch lần lượt từng câu của đoạn văn — cả đoạn luôn hiện trên màn hình để bạn dịch theo ngữ cảnh. Làm
                xong sẽ thấy đoạn văn của bạn đặt cạnh bản mẫu.
              </p>
              <ParagraphView key={lesson.id} lessonId={lesson.id} reading={reading} />
            </>
          ) : reading ? (
            <ReadingView key={lesson.id} lessonId={lesson.id} reading={reading} />
          ) : (
            <p className="ld-hint">{content ? 'Bài này chưa có bài đọc.' : 'Đang tải bài đọc…'}</p>
          )}
          <div className="ld-footer">
            <Button variant="outline" icon={<ArrowLeft size={16} />} onClick={() => go('write')}>
              Luyện viết câu
            </Button>
            <Button size="lg" icon={<Headphones size={18} />} onClick={() => go('listen')}>
              Sang luyện nghe
            </Button>
          </div>
        </>
      )}
      {step === 'listen' && (
        <>
          <p className="ld-hint">
            Nghe từng câu của hội thoại trong bài rồi gõ lại. Muốn luyện nghe hiểu thì vào{' '}
            <b>Bài đọc</b> và bật <b>Chỉ nghe</b>.
          </p>
          {content ? (
            <ListenStep lessonId={lesson.id} reading={reading} />
          ) : (
            <p className="ld-hint">Đang tải…</p>
          )}
          <div className="ld-footer">
            <Button variant="outline" icon={<ArrowLeft size={16} />} onClick={() => go('read')}>
              Về bài đọc
            </Button>
            {onNext && (
              <Button size="lg" icon={<ArrowRight size={18} />} onClick={onNext}>
                Học bài tiếp theo
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
