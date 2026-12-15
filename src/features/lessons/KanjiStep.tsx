import React, { useState } from 'react'
import { Dumbbell, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useProgress } from '@/hooks/useProgress'
import { useSessionState } from '@/hooks/useSessionState'
import { useBackLayer } from '@/hooks/useBackLayer'
import { kanjiReading, kanjiStatus, kanjiWords, type KanjiItem } from '@/services/kanji'
import { speak } from '@/services/vocabularyService'
import { KanjiDetail } from '@/features/kanji/KanjiDetail'
import { KanjiQuiz } from '@/features/kanji/KanjiQuiz'
import { LEVEL } from '@/services/course'

/** Bước Chữ Hán trong bài: các chữ xuất hiện lần đầu ở bài này + luyện tập */
export const KanjiStep: React.FC<{ lessonId: string; num: number; kanji: KanjiItem[]; all: KanjiItem[] }> = ({
  lessonId,
  num,
  kanji,
  all,
}) => {
  const { getKanji } = useProgress()
  const [open, setOpen] = useState<string | null>(null)
  const [quiz, setQuiz] = useSessionState<string[] | null>(`nihongo_lesson_kanji_quiz_${lessonId}`, null)
  useBackLayer(!!open, () => setOpen(null), 3)
  useBackLayer(!!quiz, () => setQuiz(null), 4)
  // Chữ trong đề của cấp đang học lên trước
  const list = [...kanji.filter((k) => k.n5), ...kanji.filter((k) => !k.n5)]
  const n5 = list.filter((k) => k.n5)
  const byChar = new Map(all.map((k) => [k.c, k]))
  const openItem = open ? byChar.get(open) : undefined

  if (quiz) {
    const set = quiz.map((c) => byChar.get(c)).filter((k): k is KanjiItem => !!k)
    return <KanjiQuiz set={set} all={all} title={`Chữ Hán bài ${num}`} onExit={() => setQuiz(null)} />
  }

  return (
    <>
      <p className="ld-hint">
        Các chữ Hán xuất hiện lần đầu trong từ của bài này (chữ có nhãn <b>{LEVEL}</b> nằm trong đề thi {LEVEL}). Nhìn âm Hán Việt,
        bấm vào chữ để xem thứ tự nét, rồi bấm <b>Luyện chữ Hán</b>. Chữ đã luyện sẽ được ôn cùng từ vựng ở mục <b>Ôn tập hôm nay</b>.
      </p>
      <div className="lk-list">
        {list.map((k) => {
          const st = kanjiStatus(getKanji(k.c))
          const words = kanjiWords(k).filter((w) => w.kanji)
          return (
            <article key={k.c} className={`lk-card st-${st}`}>
              <button
                className="lk-char"
                lang="ja"
                onClick={() => {
                  speak(kanjiReading(k))
                  setOpen(k.c)
                }}
                title="Nghe, xem thứ tự nét và chi tiết"
              >
                {k.c}
              </button>
              <div className="lk-body">
                <div className="lk-head">
                  <b className="lk-hv">{k.hv}</b>
                  <span className="lk-vi">{k.vi}</span>
                  {k.n5 && <span className="kj-tag n5">{LEVEL}</span>}
                </div>
                <div className="lk-read" lang="ja">
                  {k.on.length > 0 && (
                    <span>
                      <i>On</i> {k.on.join('、')}
                    </span>
                  )}
                  {k.kun.length > 0 && (
                    <span>
                      <i>Kun</i> {k.kun.join('、')}
                    </span>
                  )}
                </div>
                {k.tip && <p className="lk-tip">💡 {k.tip}</p>}
                {words.length > 0 && (
                  <div className="lk-words">
                    {words.slice(0, 4).map((w) => (
                      <button key={w.id} className="lk-word" onClick={() => speak(w.kana.split('、')[0])} title="Nghe">
                        <span lang="ja">{w.kanji}</span>
                        <span className="lk-word-kana" lang="ja">
                          {w.kana.split('、')[0]}
                        </span>
                        <span className="lk-word-vi">{w.meaningVi.split(',')[0]}</span>
                        <Volume2 size={13} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </article>
          )
        })}
      </div>
      <div className="lk-practice">
        <Button icon={<Dumbbell size={16} />} onClick={() => setQuiz(list.map((k) => k.c))}>
          Luyện chữ Hán ({list.length} chữ)
        </Button>
        {n5.length > 0 && n5.length < list.length && (
          <Button variant="outline" onClick={() => setQuiz(n5.map((k) => k.c))}>
            Chỉ chữ {LEVEL} ({n5.length})
          </Button>
        )}
      </div>
      {openItem && (
        <KanjiDetail
          k={openItem}
          onClose={() => setOpen(null)}
          onPractice={() => {
            setOpen(null)
            setQuiz([openItem.c])
          }}
        />
      )}
    </>
  )
}
