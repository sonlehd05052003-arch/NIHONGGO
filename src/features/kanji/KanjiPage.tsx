import React, { useEffect, useMemo, useState } from 'react'
import { Dumbbell, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useProgress } from '@/hooks/useProgress'
import { useSessionState } from '@/hooks/useSessionState'
import { useBackLayer } from '@/hooks/useBackLayer'
import { LESSONS, UNITS } from '@/services/lessons'
import { kanjiStatus as statusOf, loadKanji, type KanjiItem } from '@/services/kanji'
import { foldVi } from '@/services/vocabularyService'
import { romajiToHira } from '@/services/sentenceCheck'

const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
import { KanjiQuiz } from './KanjiQuiz'
import { KanjiDetail, KanjiTile } from './KanjiDetail'
import './KanjiPage.css'
import { LEVEL } from '@/services/course'

interface QuizSpec {
  title: string
  chars: string[]
}

export const KanjiPage: React.FC = () => {
  const [all, setAll] = useState<KanjiItem[] | null>(null)
  const { getKanji } = useProgress()
  const [showOthers, setShowOthers] = useSessionState('nihongo_kanji_others', false)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [quiz, setQuiz] = useSessionState<QuizSpec | null>('nihongo_kanji_quiz', null)
  useBackLayer(!!open, () => setOpen(null), 3)
  useBackLayer(!!quiz, () => setQuiz(null), 4)

  useEffect(() => {
    loadKanji().then(setAll)
  }, [])

  const byLesson = useMemo(() => {
    const m = new Map<number, KanjiItem[]>()
    for (const k of all ?? []) m.set(k.lesson, [...(m.get(k.lesson) ?? []), k])
    return m
  }, [all])

  const filtered = useMemo(() => {
    const raw = query.trim()
    const q = foldVi(raw.toLowerCase())
    if (!q || !all) return null
    // Âm đọc so theo hiragana: gõ にち vẫn ra ニチ; gõ romaji (nichi, hito) cũng được
    const kana = toHira(/[a-z]/i.test(raw) ? romajiToHira(raw.replace(/\s+/g, '')) : raw)
    const rawLower = raw.toLowerCase().normalize('NFC')
    const score = (k: KanjiItem): number | null => {
      if (k.c === raw) return 0
      const hv = k.hv.toLowerCase().split(/,\s*/)
      if (hv.includes(rawLower)) return 0 // đúng cả dấu: "nhật" → 日 trước 一 (nhất)
      if (k.on.some((r) => toHira(r) === kana) || k.kun.some((r) => toHira(r.replace(/[()-]/g, '')) === kana)) return 1
      if (hv.map(foldVi).includes(q)) return 2
      if (k.kun.some((r) => toHira(r.replace(/[()-]/g, '')).startsWith(kana) && kana.length > 1)) return 3
      if (foldVi(k.vi.toLowerCase()).includes(q)) return 4
      return null
    }
    return all
      .map((k) => ({ k, s: score(k) }))
      .filter((x): x is { k: KanjiItem; s: number } => x.s !== null)
      .sort((a, b) => a.s - b.s)
      .map((x) => x.k)
  }, [query, all])

  if (!all) return <div className="kj-container kj-wide kj-loading">Đang tải chữ Hán…</div>

  const byChar = new Map(all.map((k) => [k.c, k]))
  const n5 = all.filter((k) => k.n5)
  const n5Good = n5.filter((k) => statusOf(getKanji(k.c)) === 'good').length
  const openItem = open ? byChar.get(open) : undefined

  if (quiz) {
    const set = quiz.chars.map((c) => byChar.get(c)).filter((k): k is KanjiItem => !!k)
    return (
      <div className="kj-container">
        <KanjiQuiz set={set} all={all} title={quiz.title} onExit={() => setQuiz(null)} />
      </div>
    )
  }

  const tile = (k: KanjiItem) => <KanjiTile key={k.c} k={k} status={statusOf(getKanji(k.c))} onOpen={() => setOpen(k.c)} />

  return (
    <div className="kj-container kj-wide">
      <header>
        <h1 className="kj-title">Tra cứu chữ Hán</h1>
        <p className="kj-sub">
          <b>{n5.length}</b> chữ Hán {LEVEL} xếp theo bài đầu tiên có từ chứa chữ đó — đã nhớ tốt <b>{n5Good}</b> / {n5.length}.
          Chữ Hán được học ở bước <b>Chữ Hán</b> trong từng bài và ôn cùng từ vựng ở mục <b>Ôn tập hôm nay</b>; trang này để
          tra cứu. Chữ ngoài {LEVEL} trong từ vựng ({all.length - n5.length} chữ) chỉ để tham khảo.
        </p>
      </header>

      <div className="kj-toolbar">
        <label className="kj-search">
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm chữ, âm Hán Việt, nghĩa, âm đọc…"
          />
        </label>
        <label className="kj-check">
          <input type="checkbox" checked={showOthers} onChange={(e) => setShowOthers(e.target.checked)} />
          Hiện chữ ngoài {LEVEL}
        </label>
      </div>

      <div className="kj-legend">
        <span className="st-new">Chưa học</span>
        <span className="st-learning">Đang học</span>
        <span className="st-good">Nhớ tốt</span>
        <span className="other">Ngoài {LEVEL}</span>
      </div>

      {filtered ? (
        <section className="kj-lesson">
          <div className="kj-lesson-head">
            <h3>Kết quả tìm kiếm ({filtered.length})</h3>
          </div>
          <div className="kj-grid">{filtered.map(tile)}</div>
        </section>
      ) : (
        UNITS.map((u) => {
          const lessons = u.lessons.filter((l) => {
            const ks = byLesson.get(LESSONS.indexOf(l) + 1) ?? []
            return ks.some((k) => k.n5) || (showOthers && ks.length)
          })
          if (!lessons.length) return null
          return (
            <section key={u.unit} className="kj-unit">
              <h2 className="kj-unit-title">{u.unit}</h2>
              {lessons.map((l) => {
                const num = LESSONS.indexOf(l) + 1
                const ks = byLesson.get(num) ?? []
                const main = ks.filter((k) => k.n5)
                const others = ks.filter((k) => !k.n5)
                const practice = main.length ? main : others
                return (
                  <div key={l.id} className="kj-lesson">
                    <div className="kj-lesson-head">
                      <h3>
                        <span className="kj-lesson-num">Bài {num}</span> {l.title}
                      </h3>
                      {(main.length > 0 || showOthers) && practice.length > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          icon={<Dumbbell size={15} />}
                          onClick={() =>
                            setQuiz({ title: `Chữ Hán bài ${num}`, chars: (showOthers ? ks : practice).map((k) => k.c) })
                          }
                        >
                          Luyện tập
                        </Button>
                      )}
                    </div>
                    {main.length > 0 && <div className="kj-grid">{main.map(tile)}</div>}
                    {showOthers && others.length > 0 && (
                      <div className="kj-others">
                        <span className="kj-others-label">Chữ khác trong bài</span>
                        <div className="kj-grid sm">{others.map(tile)}</div>
                      </div>
                    )}
                  </div>
                )
              })}
            </section>
          )
        })
      )}

      <p className="kj-credit">
        Âm On/Kun: KANJIDIC (© EDRDG, CC BY-SA 4.0) qua kanji-data. Thứ tự nét: KanjiVG (© Ulrich Apel, CC BY-SA 3.0).
      </p>

      {openItem && (
        <KanjiDetail
          k={openItem}
          onClose={() => setOpen(null)}
          onPractice={() => {
            setOpen(null)
            setQuiz({ title: `Chữ ${openItem.c}`, chars: [openItem.c] })
          }}
        />
      )}
    </div>
  )
}

