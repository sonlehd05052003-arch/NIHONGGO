import React, { useMemo, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, ChevronRight, Eye, EyeOff, Headphones } from 'lucide-react'
import { Ruby } from '@/components/ui/Ruby'
import { Mascot } from '@/components/mascot/Mascot'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useSessionState } from '@/hooks/useSessionState'
import { useProgress } from '@/hooks/useProgress'
import { PHONE_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'
import type { Reading } from '@/types'
import { DictationView, dictationSentences } from './DictationView'
import { useReadingPlayer } from './useReadingPlayer'
import {
  ComprehensionQuiz,
  DialogueLines,
  PlayerBar,
  RATES,
  ToQuizButton,
  ViewSwitch,
  parseReadingLines,
  quizTabLabel,
  scrollToTop,
  type RateId,
  type ViewId,
  type ViewTab,
} from './ReadListenShared'
import './ReadListen.css'

/** Nguồn luyện nghe bên ngoài (mở trang của họ) */
const MORE_SOURCES: { name: string; url: string; desc: string }[] = [
  { name: 'Akaiwa', url: 'https://akaiwa.tv', desc: 'Video có phụ đề song ngữ Nhật–Việt và bài luyện' },
  { name: 'NHK World – Easy Japanese', url: 'https://www3.nhk.or.jp/nhkworld/vi/learnjapanese/', desc: 'Bài học hội thoại miễn phí của NHK (tiếng Việt)' },
  { name: 'NHK News Web Easy', url: 'https://www3.nhk.or.jp/news/easy/', desc: 'Tin tức tiếng Nhật đơn giản, có furigana và đọc to' },
  { name: 'Erin’s Challenge (Japan Foundation)', url: 'https://www.erin.jpf.go.jp/', desc: 'Video hội thoại đời thường cho người mới học' },
]
const SOURCES_PREVIEW = 3

const MoreSources: React.FC = () => {
  const phone = useMediaQuery(PHONE_QUERY)
  const [all, setAll] = useState(false)
  /** Điện thoại: gọn thành một dòng, chạm để mở */
  const [open, setOpen] = useState(false)
  const shown = all ? MORE_SOURCES : MORE_SOURCES.slice(0, SOURCES_PREVIEW)
  if (phone)
    return (
      <section className={`rl-card rl-more ${open ? 'is-open' : ''}`} aria-label="Nghe thêm ở ngoài">
        <button type="button" className="rl-more-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span className="rl-more-ico" aria-hidden="true">
            <Headphones size={20} />
          </span>
          <span className="rl-more-txt">
            <b>Nghe thêm ở ngoài</b>
            <span>
              {MORE_SOURCES.slice(0, 2)
                .map((m) => m.name.split(' – ')[0])
                .join(', ')}{' '}
              · {MORE_SOURCES.length} nguồn
            </span>
          </span>
          <ChevronRight size={20} className="rl-more-chev" aria-hidden="true" />
        </button>
        {open && (
          <div className="rl-links">
            {MORE_SOURCES.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
                <span>
                  {s.name}
                  <small>{s.desc}</small>
                </span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
      </section>
    )
  return (
    <section className="rl-card rl-sec" aria-label="Nghe thêm ở ngoài">
      <h3 className="rl-h3">Nghe thêm ở ngoài</h3>
      <div className="rl-links">
        {shown.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noreferrer" title={s.desc}>
            <span>
              {s.name}
              <small>{s.desc}</small>
            </span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        ))}
        {MORE_SOURCES.length > SOURCES_PREVIEW && (
          <button type="button" className="rl-chip sm" onClick={() => setAll((v) => !v)} aria-expanded={all}>
            {all ? 'Thu gọn' : `+${MORE_SOURCES.length - SOURCES_PREVIEW} nguồn khác`}
          </button>
        )}
      </div>
    </section>
  )
}

type Part = 'comp' | 'dict'

/** Bước "Nghe": 1 · Nghe hiểu (nghe hội thoại không nhìn chữ) và 2 · Nghe chép */
export const ListenStep: React.FC<{ lessonId: string; reading?: Reading }> = ({ lessonId, reading }) =>
  reading ? (
    <ListenParts key={lessonId} lessonId={lessonId} reading={reading} />
  ) : (
    <div className="rl">
      <p className="ld-hint">Đang tải hội thoại…</p>
      <MoreSources />
    </div>
  )

const ListenParts: React.FC<{ lessonId: string; reading: Reading }> = ({ lessonId, reading }) => {
  const { progress } = useProgress()
  /** Điểm nghe hiểu tốt nhất theo bài (0..1) */
  const [compBest, setCompBest] = useLocalStorage<Record<string, number>>('nihongo_listen_comp', {})
  const comp = compBest[lessonId]
  const dict = progress.dictation?.[lessonId]
  const nQ = reading.questions.length
  const nDict = useMemo(() => dictationSentences(reading).length, [reading])
  // Đã nghe hiểu bài này rồi thì mở thẳng phần nghe chép
  const [part, setPart] = useSessionState<Part>(`nihongo_listen_${lessonId}_part`, comp !== undefined ? 'dict' : 'comp')

  const tabs: { id: Part; title: string; desc: React.ReactNode; done: boolean; status: string }[] = [
    {
      id: 'comp',
      title: 'Nghe hiểu',
      desc: (
        <>
          Nghe hội thoại 「<Ruby text={reading.title} />」 không nhìn chữ, trả lời {nQ} câu
        </>
      ),
      done: comp !== undefined,
      status: comp !== undefined ? `${Math.round(comp * nQ)}/${nQ}` : `${nQ} câu hỏi`,
    },
    {
      id: 'dict',
      title: 'Nghe chép',
      desc: 'Nghe từng câu rồi gõ lại đúng từng chữ',
      done: (dict ?? 0) > 0,
      status: dict !== undefined ? `${Math.round(dict * 100)}%` : `${nDict} câu`,
    },
  ]

  return (
    <div className="rl rl-listen">
      <div className="rl-parts" role="tablist" aria-label="2 phần của Nghe">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={part === t.id}
            className={`rl-part ${part === t.id ? 'on' : ''} ${t.done ? 'done' : ''}`}
            onClick={() => setPart(t.id)}
          >
            <span className="rl-part-num" aria-hidden="true">
              {t.done ? <Check size={16} strokeWidth={3.5} /> : i + 1}
            </span>
            <span className="rl-part-txt">
              <b>
                <span className="rl-part-pre">{i + 1} · </span>
                {t.title}
              </b>
              <span>{t.desc}</span>
            </span>
            <b className="rl-part-status">{t.status}</b>
          </button>
        ))}
      </div>

      {part === 'comp' ? (
        <ListenComprehension
          lessonId={lessonId}
          reading={reading}
          best={comp}
          onFinish={(score) => setCompBest((b) => ({ ...b, [lessonId]: Math.max(b[lessonId] ?? 0, score) }))}
          onNext={() => setPart('dict')}
        />
      ) : (
        <DictationView lessonId={lessonId} reading={reading} aside={<MoreSources />} />
      )}
    </div>
  )
}

/** Nghe hiểu: phát hội thoại với chữ bị ẩn, trả lời câu hỏi, xong thì hiện chữ để đối chiếu */
const ListenComprehension: React.FC<{
  lessonId: string
  reading: Reading
  best?: number
  onFinish: (score: number) => void
  onNext: () => void
}> = ({ lessonId, reading, best, onFinish, onNext }) => {
  const k = `nihongo_listen_${lessonId}`
  const [rate, setRate] = useLocalStorage<RateId>('nihongo_reading_rate', 'normal')
  const [revealed, setRevealed] = useSessionState(`${k}_revealed`, false)
  const [openVi, setOpenVi] = useState<number[]>([])
  const { lines, dialogue } = useMemo(() => parseReadingLines(reading), [reading])
  const spoken = useMemo(() => lines.map((l) => l.spoken), [lines])
  const player = useReadingPlayer(spoken, RATES[rate])
  /** Điện thoại: hội thoại và câu hỏi hiện lần lượt */
  const phone = useMediaQuery(PHONE_QUERY)
  const [view, setView] = useSessionState<ViewId>(`${k}_view`, 'dlg')
  const [answered, setAnswered] = useState(0)
  const topRef = useRef<HTMLDivElement>(null)

  const nQ = reading.questions.length
  const views: ViewTab[] = [
    { id: 'dlg', label: 'Hội thoại' },
    ...(nQ ? [{ id: 'quiz' as const, label: quizTabLabel(answered, nQ) }] : []),
  ]
  const cur = views.some((v) => v.id === view) ? view : 'dlg'
  const off = (id: ViewId) => (phone && cur !== id ? 'rl-pv-off' : '')
  const switchView = (v: ViewId, force = false) => {
    setView(v)
    requestAnimationFrame(() => scrollToTop(topRef.current, force))
  }

  const titleRow = (
    <div className="rl-title-row">
      <span className="rl-title-ico indigo" aria-hidden="true">
        <Headphones size={phone ? 22 : 26} />
      </span>
      <div className="rl-title-txt">
        <h2 className="rl-title">
          <Ruby text={reading.title} />
        </h2>
        <span className="rl-sub">
          {reading.titleVi} · {lines.length} câu
        </span>
      </div>
      <button
        type="button"
        className={`rl-chip ${revealed ? 'on' : ''}`}
        aria-pressed={revealed}
        onClick={() => setRevealed((v) => !v)}
      >
        {revealed ? <EyeOff size={16} /> : <Eye size={16} />}
        {revealed ? 'Ẩn chữ' : 'Hiện chữ'}
      </button>
    </div>
  )

  return (
    <>
      {phone && (
        <div ref={topRef} className="rl-phone-top">
          {titleRow}
          {views.length > 1 && (
            <ViewSwitch views={views} value={cur} onChange={(v) => switchView(v)} label="Xem" />
          )}
        </div>
      )}
      <div className="rl-grid">
        <section className={`rl-card rl-main ${off('dlg')}`} aria-label="Nghe hiểu">
          <div className="rl-main-head">
            {!phone && titleRow}
            {!player.canSpeak && (
              <p className="rl-note">Trình duyệt này không hỗ trợ đọc to — hãy hiện chữ để làm bài.</p>
            )}
            <PlayerBar player={player} count={lines.length} rate={rate} setRate={setRate} />
          </div>

          <div className="rl-main-body">
            {!revealed && (
              <div className="rl-banner" role="note">
                <Mascot mood="think" size={phone ? 40 : 52} still />
                <span>
                  <b>Nghe không nhìn chữ.</b> Bấm ▶ nghe cả hội thoại — nghe lại hoặc chọn <b>Chậm</b> bao nhiêu lần
                  cũng được — rồi trả lời câu hỏi. Làm xong chữ sẽ hiện ra để đối chiếu.
                </span>
              </div>
            )}
            <DialogueLines
              lines={lines}
              dialogue={dialogue}
              player={player}
              hidden={!revealed}
              showAllVi={false}
              openVi={openVi}
              onToggleVi={(i) => setOpenVi((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))}
              compact={phone}
            />
          </div>
          {phone && nQ > 0 && best === undefined && (
            <ToQuizButton count={nQ} onClick={() => switchView('quiz', true)} />
          )}
          {best !== undefined && (
            <div className="rl-main-foot rl-next-row">
              <span>Nghe hiểu xong rồi! Tiếp theo: nghe từng câu rồi gõ lại.</span>
              <button type="button" className="rl-btn red" onClick={onNext}>
                Sang Nghe chép <ArrowRight size={18} />
              </button>
            </div>
          )}
        </section>

        <div className={`rl-side ${phone && cur === 'dlg' ? 'rl-pv-off' : ''}`}>
          <ComprehensionQuiz
            className={off('quiz')}
            reading={reading}
            storageKey={k}
            title="Câu hỏi nghe hiểu"
            best={best}
            onFinish={(score) => {
              onFinish(score)
              setRevealed(true)
            }}
            onAnswered={setAnswered}
          />
          {phone && best !== undefined && (
            <button type="button" className={`rl-btn red rl-to-quiz ${off('quiz')}`} onClick={onNext}>
              Sang Nghe chép <ArrowRight size={18} />
            </button>
          )}
          {!phone && <MoreSources />}
        </div>
      </div>
      {phone && <MoreSources />}
    </>
  )
}
