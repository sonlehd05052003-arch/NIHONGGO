import React, { useMemo, useState } from 'react'
import { ArrowLeft, Check, Dumbbell, Volume2, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Mascot } from '@/components/mascot/Mascot'
import { StrokeOrder } from '@/features/kanji/StrokeOrder'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useSessionState } from '@/hooks/useSessionState'
import { useBackLayer } from '@/hooks/useBackLayer'
import { speak } from '@/services/vocabularyService'
import { EXTRA_GROUPS, ROMAJI, ROWS, inScript, kanaInfo, rowChars, rowConfusion, toKata, type Script } from './kanaData'
import { KanaSession, STEP_INFO, sayKana, type KanaStep } from './KanaSession'
import './Kana.css'

const STEPS: KanaStep[] = ['look', 'trace', 'listen', 'type']

/** Tiến độ: số bước đã xong (0..4) của từng hàng, tách Hiragana / Katakana */
export type KanaProgress = Record<Script, number[]>
export const KANA_KEY = 'nihongo_kana'
const EMPTY: KanaProgress = { h: [], k: [] }

/** Số chữ đã thuộc (hàng đã xong cả 4 bước) */
export const kanaLearned = (p: KanaProgress, script: Script) =>
  ROWS.reduce((n, r, i) => n + ((p[script]?.[i] ?? 0) >= STEPS.length ? rowChars(r).length : 0), 0)

export const KANA_TOTAL = ROWS.reduce((n, r) => n + rowChars(r).length, 0)

type Session = { kind: 'row'; row: number; script: Script } | { kind: 'review'; script: Script; chars: string[] }

export const KanaPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [prog, setProg] = useLocalStorage<KanaProgress>(KANA_KEY, EMPTY)
  const [script, setScript] = useLocalStorage<Script>('nihongo_kana_script', 'h')
  const [session, setSession] = useSessionState<Session | null>('nihongo_kana_session', null)
  const [sel, setSel] = useState<string | null>(null)
  const [extras, setExtras] = useState(false)
  useBackLayer(!!session, () => setSession(null), 4)
  useBackLayer(!session && !!sel, () => setSel(null), 3)

  const steps = (s: Script, row: number) => prog[s]?.[row] ?? 0
  const rowDone = (s: Script, row: number) => steps(s, row) >= STEPS.length
  const learnedChars = (s: Script) => ROWS.flatMap((r, i) => (rowDone(s, i) ? rowChars(r) : []))
  const current = ROWS.findIndex((_, i) => !rowDone(script, i))
  const learned = kanaLearned(prog, script)

  const setSteps = (s: Script, row: number, n: number) =>
    setProg((p) => {
      const arr = [...(p[s] ?? [])]
      arr[row] = Math.max(arr[row] ?? 0, n)
      return { ...p, [s]: arr }
    })

  const open = (v: Session | null) => {
    setSession(v)
    window.scrollTo({ top: 0 })
  }
  const startRow = (row: number) => open({ kind: 'row', row, script })
  const startReview = () => {
    const pool = learnedChars(script)
    const chars = [...pool].sort(() => Math.random() - 0.5).slice(0, 12)
    open({ kind: 'review', script, chars })
  }

  const confusion = useMemo(() => (current >= 0 ? rowConfusion(ROWS[current], script) : null), [current, script])

  if (session) {
    const s = session.script
    if (session.kind === 'row') {
      const r = ROWS[session.row]
      const chars = rowChars(r)
      const nextRow = ROWS.findIndex((_, i) => i !== session.row && !rowDone(s, i))
      const done = steps(s, session.row)
      return (
        <div className="study-container kn-run">
          <KanaSession
            key={`${s}${session.row}`}
            script={s}
            chars={chars}
            learned={learnedChars(s)}
            steps={STEPS}
            startStep={done >= STEPS.length ? 0 : done}
            title={`Hàng ${inScript(r.head, s)}`}
            onStepDone={(n) => setSteps(s, session.row, n + 1)}
            onExit={() => open(null)}
            onNext={
              nextRow >= 0
                ? { label: `Học hàng ${inScript(ROWS[nextRow].head, s)}`, go: () => open({ kind: 'row', row: nextRow, script: s }) }
                : undefined
            }
          />
        </div>
      )
    }
    return (
      <div className="study-container kn-run">
        <KanaSession
          key={`review${session.chars.join('')}`}
          script={s}
          chars={session.chars}
          learned={learnedChars(s)}
          steps={['listen', 'type']}
          title="Ôn chữ đã học"
          onStepDone={() => {}}
          onExit={() => open(null)}
          onNext={{ label: 'Ôn lượt khác', go: startReview }}
        />
      </div>
    )
  }

  const k = (h: string) => inScript(h, script)
  const status = (row: number) => (rowDone(script, row) ? 'good' : row === current ? 'now' : 'new')
  const curRow = current >= 0 ? ROWS[current] : null
  const curSteps = current >= 0 ? steps(script, current) : 0
  const selInfo = sel ? kanaInfo(sel, script) : null

  return (
    <div className="kn-page">
      <header className="kn-head">
        <div>
          <button className="kn-crumb" onClick={onBack}>
            <ArrowLeft size={16} /> Giáo trình <span>/ Bắt đầu từ số 0</span>
          </button>
          <h1>Bảng chữ cái Kana</h1>
        </div>
        <div className="kn-switch" role="tablist" aria-label="Bảng chữ">
          {(['h', 'k'] as const).map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={script === s}
              className={script === s ? 'on' : ''}
              onClick={() => {
                setScript(s)
                setSel(null)
              }}
            >
              {s === 'h' ? 'Hiragana' : 'Katakana'} <span className="jp">{s === 'h' ? 'あ' : 'ア'}</span>
            </button>
          ))}
        </div>
      </header>

      <div className="kn-layout">
        <section className="kn-card kn-chart-card">
          <div className="kn-chart-head">
            <h2>46 chữ cơ bản</h2>
            <div className="kn-legend">
              <span className="good">Đã thuộc {learned}</span>
              <span className="now">Đang học</span>
              <span className="new">Chưa học</span>
            </div>
          </div>
          <div className="kn-mobile-progress">
            <b>
              {learned}/{KANA_TOTAL} đã thuộc
            </b>
            <span className="kn-bar">
              <i style={{ width: `${(learned / KANA_TOTAL) * 100}%` }} />
            </span>
          </div>
          <div className="kn-chart">
            <span />
            {['a', 'i', 'u', 'e', 'o'].map((v) => (
              <span key={v} className="kn-col">
                {v}
              </span>
            ))}
            {ROWS.map((r, ri) => (
              <React.Fragment key={r.head}>
                <button className={`kn-row-label ${status(ri)}`} onClick={() => startRow(ri)} title={`Học hàng ${k(r.head)}`}>
                  Hàng <span className="jp">{k(r.head)}</span>
                  {rowDone(script, ri) && <Check size={14} strokeWidth={3} />}
                </button>
                {r.cells.map((c, ci) =>
                  c ? (
                    <button
                      key={c}
                      className={`kn-cell ${status(ri)} ${sel === c ? 'sel' : ''}`}
                      onClick={() => {
                        setSel(c)
                        sayKana(c)
                      }}
                    >
                      <span className="jp">{k(c)}</span>
                      <small>{ROMAJI[c]}</small>
                    </button>
                  ) : (
                    <span key={`${r.head}${ci}`} className="kn-empty" aria-hidden="true" />
                  ),
                )}
              </React.Fragment>
            ))}
          </div>
          {curRow && (
            <button className="kn-mobile-go" onClick={() => startRow(current)}>
              {curSteps > 0 ? 'Học tiếp' : 'Bắt đầu'} hàng <span className="jp">{k(curRow.head)}</span>
            </button>
          )}
          <div className="kn-after">
            <span>Sau 46 chữ:</span>
            {EXTRA_GROUPS.map((g) => (
              <button key={g.title} className={`kn-chip ${extras ? 'on' : ''}`} onClick={() => setExtras((e) => !e)}>
                {g.title} <span className="jp">{k(g.rows[0][0][0])}</span>
              </button>
            ))}
          </div>
          {extras && (
            <div className="kn-extras">
              {EXTRA_GROUPS.map((g) => (
                <div key={g.title} className="kn-extra">
                  <h3>
                    {g.title} <span>{g.note}</span>
                  </h3>
                  {g.rows.map((row, i) => (
                    <div key={i} className="kn-extra-row">
                      {row.map(([c, ro]) => (
                        <button key={c} onClick={() => speak(toKata(c))} title="Nghe">
                          <span className="jp">{k(c)}</span>
                          <small>{ro}</small>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="kn-side">
          {sel && selInfo ? (
            <section className="kn-card kn-sel">
              <div className="kn-sel-top">
                <span className="kn-tag">Hàng {k(ROWS.find((r) => r.cells.includes(sel))!.head)}</span>
                <button className="wp-close" onClick={() => setSel(null)} title="Đóng">
                  <X size={18} />
                </button>
              </div>
              <div className="kn-sel-main">
                <StrokeOrder key={k(sel)} char={k(sel)} size={130} onPress={() => sayKana(sel)} />
                <div>
                  <b className="kn-sel-ro">{ROMAJI[sel]}</b>
                  <button className="kn-say" onClick={() => sayKana(sel)} title="Nghe">
                    <Volume2 size={20} />
                  </button>
                </div>
              </div>
              {selInfo.tip && <p className="kn-tip">{selInfo.tip}</p>}
              {selInfo.ex.length > 0 && (
                <div className="kn-ex">
                  {selInfo.ex.map(([w, vi]) => (
                    <button key={w} onClick={() => speak(w)}>
                      <b className="jp">{w}</b>
                      <span>{vi}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          ) : null}

          {curRow ? (
            <section className="kn-now">
              <span className="kn-now-kicker">
                {curSteps > 0 ? 'Đang học' : 'Tiếp theo'} · Hàng {current + 1}/{ROWS.length}
              </span>
              <h2>
                Hàng <span className="jp">{k(curRow.head)}</span>
              </h2>
              <div className="kn-now-chars jp">
                {rowChars(curRow).map((c) => (
                  <span key={c}>{k(c)}</span>
                ))}
              </div>
              <div className="kn-now-bar">
                <span>
                  <i style={{ width: `${(curSteps / STEPS.length) * 100}%` }} />
                </span>
                <b>
                  {curSteps}/{STEPS.length} bước
                </b>
              </div>
              <button className="kn-now-btn" onClick={() => startRow(current)}>
                {curSteps > 0 ? `Học tiếp: ${STEP_INFO[STEPS[curSteps]].label}` : `Bắt đầu hàng ${k(curRow.head)}`}
              </button>
              <Mascot mood="hello" size={96} still className="kn-now-mascot" />
            </section>
          ) : (
            <section className="kn-now done">
              <span className="kn-now-kicker">Hoàn thành</span>
              <h2>Đã thuộc cả 46 chữ {script === 'h' ? 'Hiragana' : 'Katakana'}!</h2>
              <p>Ôn lại thường xuyên để nhớ lâu{script === 'h' ? ', rồi sang bảng Katakana nhé.' : '.'}</p>
              {script === 'h' && (
                <button className="kn-now-btn" onClick={() => setScript('k')}>
                  Sang Katakana <span className="jp">ア</span>
                </button>
              )}
              <Mascot mood="happy" size={96} still className="kn-now-mascot" />
            </section>
          )}

          {learned >= 3 && (
            <Button variant="gold" fullWidth icon={<Dumbbell size={18} />} onClick={startReview}>
              Ôn {Math.min(learned, 12)} chữ đã học
            </Button>
          )}

          <section className="kn-card kn-stepcard">
            <h2>Mỗi hàng có 4 bước</h2>
            {STEPS.map((s, n) => (
              <div key={s} className={`kn-step ${n < curSteps ? 'done' : n === curSteps && curRow ? 'now' : ''}`}>
                <span className="kn-step-ico">{n < curSteps ? <Check size={18} strokeWidth={3} /> : n + 1}</span>
                <span>
                  <b>{STEP_INFO[s].label}</b>
                  <small>{STEP_INFO[s].sub}</small>
                </span>
              </div>
            ))}
          </section>

          {confusion && (
            <section className="kn-card kn-tama">
              <Mascot mood="think" size={60} still />
              <p>
                Dễ nhầm: <b className="jp">{k(confusion[0])}</b> và <b className="jp">{k(confusion[1])}</b>. Ở bước Nhận diện,
                mình sẽ đố riêng cặp này nhé!
              </p>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
