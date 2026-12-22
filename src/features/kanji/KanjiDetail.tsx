import React, { useEffect, useRef } from 'react'
import { X, Volume2, Dumbbell } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Ruby } from '@/components/ui/Ruby'
import { useProgress } from '@/hooks/useProgress'
import { kanjiReading, kanjiWords, plainReading as plain, type KanjiItem, type KanjiStatus } from '@/services/kanji'
import { speak } from '@/services/vocabularyService'
import { MASTER_BOX, SRS_LABELS, isMastered } from '@/services/srs'
import { StrokeOrder } from './StrokeOrder'
import './KanjiPage.css'
import { LEVEL } from '@/services/course'

/** Ô chữ Hán nhỏ (màu theo mức nhớ), bấm để xem chi tiết */
export const KanjiTile: React.FC<{ k: KanjiItem; status: KanjiStatus; on?: boolean; onOpen: () => void }> = ({ k, status, on, onOpen }) => (
  <button className={`kj-tile ${k.n5 ? '' : 'other'} st-${status} ${on ? 'on' : ''}`} onClick={onOpen} title={`${k.hv} – ${k.vi}`}>
    <span className="kj-tile-char" lang="ja">
      {k.c}
    </span>
    <span className="kj-tile-hv">{k.hv.split(',')[0]}</span>
  </button>
)

/** Nội dung chi tiết một chữ (dùng chung cho hộp thoại và khung bên) */
const KanjiInfo: React.FC<{ k: KanjiItem; onPractice: () => void; strokeSize?: number }> = ({ k, onPractice, strokeSize = 170 }) => {
  const { getKanji } = useProgress()
  const p = getKanji(k.c)
  const words = kanjiWords(k)
  return (
    <>
      <div className="kj-d-top">
        <StrokeOrder key={k.c} char={k.c} size={strokeSize} onPress={() => speak(kanjiReading(k))} />
        <div className="kj-d-info">
          <div className="kj-d-hv">
            {k.hv}
            <button className="icon-btn sm" onClick={() => speak(kanjiReading(k))} title={`Nghe: ${kanjiReading(k)}`}>
              <Volume2 size={18} />
            </button>
          </div>
          <div className="kj-d-vi">{k.vi}</div>
          <div className="kj-d-tags">
            {k.n5 ? <span className="kj-tag n5">{LEVEL}</span> : <span className="kj-tag">Ngoài {LEVEL}</span>}
            <span className="kj-tag">{k.strokes} nét</span>
            <span className="kj-tag">Bài {k.lesson}</span>
            {p.srs && (
              <span className="kj-tag" title={`Tự tính theo lịch ôn: đúng ${MASTER_BOX} lần liên tiếp vào các ngày khác nhau là đã thuộc`}>
                {isMastered(p) ? 'Đã thuộc' : SRS_LABELS[p.srs.box]}
              </span>
            )}
          </div>
          <dl className="kj-d-read">
            {k.on.length > 0 && (
              <>
                <dt>On</dt>
                <dd lang="ja">
                  {k.on.map((r) => (
                    <button key={r} className="kj-read" onClick={() => speak(r)} title="Nghe">
                      {r}
                    </button>
                  ))}
                </dd>
              </>
            )}
            {k.kun.length > 0 && (
              <>
                <dt>Kun</dt>
                <dd lang="ja">
                  {k.kun.map((r) => (
                    <button key={r} className="kj-read" onClick={() => speak(plain(r))} title="Nghe">
                      {r}
                    </button>
                  ))}
                </dd>
              </>
            )}
          </dl>
        </div>
      </div>

      {k.tip && <p className="kj-d-tip">💡 {k.tip}</p>}

      {(words.length > 0 || (k.ex?.length ?? 0) > 0) && (
        <div className="kj-d-words">
          <h4>Từ có chữ {k.c}</h4>
          {words.map((w) => (
            <div key={w.id} className="kj-word">
              <span className="jp">{w.kanji}</span>
              <span className="kana">{w.kana}</span>
              <span className="vi">{w.meaningVi}</span>
              <button className="icon-btn sm" onClick={() => speak(w.kana.split('、')[0])} title="Nghe">
                <Volume2 size={15} />
              </button>
            </div>
          ))}
          {k.ex?.map((x) => (
            <div key={x.jp} className="kj-word extra">
              <Ruby text={x.jp} className="jp" />
              <span className="vi">{x.vi}</span>
              <span className="kj-tag">thêm</span>
            </div>
          ))}
        </div>
      )}

      <div className="kj-d-actions">
        <Button size="sm" icon={<Dumbbell size={15} />} onClick={onPractice}>
          Luyện chữ này
        </Button>
      </div>
    </>
  )
}

export const KanjiDetail: React.FC<{ k: KanjiItem; onClose: () => void; onPractice: () => void }> = ({ k, onClose, onPractice }) => {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className="kj-dialog"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      aria-label={`Chữ ${k.c}`}
    >
      <div className="kj-d-body">
        <button className="icon-btn kj-d-close" onClick={() => ref.current?.close()} title="Đóng (Esc)">
          <X size={20} />
        </button>
        <KanjiInfo k={k} onPractice={onPractice} />
      </div>
    </dialog>
  )
}

/** Khung chi tiết bên phải ở Tra cứu (màn hẹp: nổi từ dưới lên), cùng kiểu khung chi tiết từ vựng */
export const KanjiPanel: React.FC<{ k: KanjiItem; onClose: () => void; onPractice: () => void }> = ({ k, onClose, onPractice }) => (
  <aside className="wp kj-panel" aria-label={`Chữ ${k.c}`}>
    <div className="wp-top">
      <span className="wp-tag">Chữ Hán · Bài {k.lesson}</span>
      <button className="wp-close" onClick={onClose} title="Đóng (Esc)">
        <X size={18} />
      </button>
    </div>
    <KanjiInfo k={k} onPractice={onPractice} strokeSize={150} />
  </aside>
)
