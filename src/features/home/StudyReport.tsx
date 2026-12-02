import React, { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ArrowRight, ChevronDown, ClipboardList, Info, TrendingDown, TrendingUp, XCircle } from 'lucide-react'
import { useProgress } from '@/hooks/useProgress'
import { loadKanji } from '@/services/kanji'
import { LESSONS } from '@/services/lessons'
import { buildStudyReport, type ReportAction } from '@/services/studyReport'
import type { StudySettings } from '@/types'
import './StudyReport.css'

const pct = (x?: number) => (x === undefined ? '—' : `${Math.round(x * 100)}%`)
const level = (x?: number) => (x === undefined ? 'none' : x >= 0.85 ? 'good' : x >= 0.7 ? 'ok' : x >= 0.5 ? 'warn' : 'bad')

/** Ghi thẳng vào bộ nhớ trình duyệt để trang đích mở đúng chỗ khi được dựng */
function writeStorage(store: Storage, key: string, value: unknown) {
  try {
    store.setItem(key, JSON.stringify(value))
  } catch {
    /* bỏ qua */
  }
}

interface Props {
  onNavigate: (tab: 'lessons' | 'study' | 'kanji') => void
}

export const StudyReport: React.FC<Props> = ({ onNavigate }) => {
  const { progress, reachedIds, dueIds, kanjiDue } = useProgress()
  const [kanjiLessons, setKanjiLessons] = useState<number[] | null>(null)
  const [showSkills, setShowSkills] = useState(false)

  useEffect(() => {
    let alive = true
    loadKanji().then((all) => alive && setKanjiLessons(all.map((k) => k.lesson)))
    return () => {
      alive = false
    }
  }, [])

  const report = useMemo(() => {
    // Số chữ Hán thuộc các bài đã học tới (bài đánh số 1..48)
    const reached = LESSONS.filter((l) => l.words.some((id) => reachedIds.has(id))).length
    const kanjiTotal = kanjiLessons?.filter((l) => l <= reached).length
    return buildStudyReport(progress, { reachedIds, dueCount: dueIds.length, kanjiDueCount: kanjiDue.length, kanjiTotal })
  }, [progress, reachedIds, dueIds.length, kanjiDue.length, kanjiLessons])

  const act = (a: ReportAction) => {
    switch (a.kind) {
      case 'review':
        // Mở thẳng danh sách Ôn tập hôm nay (từ vựng + chữ Hán)
        writeStorage(localStorage, 'nihongo_open_lesson', null)
        writeStorage(sessionStorage, 'nihongo_open_exam', null)
        writeStorage(sessionStorage, 'nihongo_review_open', true)
        return onNavigate('lessons')
      case 'kanji':
        return onNavigate('lessons')
      case 'hard': {
        let cur: Partial<StudySettings> = {}
        try {
          cur = JSON.parse(localStorage.getItem('nihongo_study_settings') ?? '{}')
        } catch {
          /* bỏ qua */
        }
        writeStorage(localStorage, 'nihongo_study_settings', { categories: [], count: 20, direction: 'jp-vi', ...cur, filter: 'hard' })
        return onNavigate('study')
      }
      case 'lesson':
        writeStorage(sessionStorage, 'nihongo_open_exam', null)
        writeStorage(localStorage, 'nihongo_open_lesson', a.lessonId)
        return onNavigate('lessons')
      case 'exam':
        writeStorage(localStorage, 'nihongo_open_lesson', null)
        writeStorage(sessionStorage, 'nihongo_open_exam', a.unitIndex)
        return onNavigate('lessons')
    }
  }

  const triedSkills = report.skills.filter((s) => s.total > 0)

  return (
    <section className="report">
      <div className="report-head">
        <div className={`report-ring ${report.grade.tone}`} style={{ '--pct': (report.overall ?? 0) / 100 } as React.CSSProperties}>
          <b>{report.overall ?? '—'}</b>
          <small>/100</small>
        </div>
        <div>
          <span className="report-kicker">
            <ClipboardList size={15} /> Đánh giá học tập
          </span>
          <h2 className={`report-grade ${report.grade.tone}`}>{report.grade.label}</h2>
          <p className="report-summary">{report.summary}</p>
        </div>
      </div>

      <div className="report-metrics">
        {report.metrics.map((m) => (
          <div key={m.key} className={`report-metric ${level(m.value)}`}>
            <div className="report-metric-top">
              <span>{m.label}</span>
              <b>{pct(m.value)}</b>
            </div>
            <div className="report-bar">
              <i style={{ width: `${(m.value ?? 0) * 100}%` }} />
            </div>
            <small>{m.note}</small>
          </div>
        ))}
      </div>

      {triedSkills.length > 0 && (
        <div className="report-skills">
          <button className="report-skills-toggle" onClick={() => setShowSkills(!showSkills)}>
            <span>Kết quả theo dạng câu JLPT</span>
            <span className="report-parts">
              {report.parts.map((p) => (
                <span key={p.id} className={`report-part ${level(p.total ? p.ok / p.total : undefined)}`} title={p.label}>
                  <span lang="ja">{p.label.split(' ')[0]}</span> {p.total ? pct(p.ok / p.total) : '—'}
                </span>
              ))}
            </span>
            <ChevronDown size={18} className={showSkills ? 'open' : ''} />
          </button>
          {showSkills && (
            <div className="report-skill-list">
              {report.skills.map((s) => {
                const r = s.total ? s.ok / s.total : undefined
                const trend = s.recent !== undefined && r !== undefined ? s.recent - r : 0
                return (
                  <div key={s.type} className={`report-skill ${level(r)}`}>
                    <span className="report-skill-name">
                      <b lang="ja">{s.jp}</b>
                      <small>{s.vi}</small>
                    </span>
                    <div className="report-bar">
                      <i style={{ width: `${(r ?? 0) * 100}%` }} />
                    </div>
                    <span className="report-skill-num">
                      {s.total ? (
                        <>
                          {pct(r)} <small>({s.ok}/{s.total})</small>
                          {trend >= 0.1 && <TrendingUp size={14} className="up" aria-label="Đang tiến bộ" />}
                          {trend <= -0.1 && <TrendingDown size={14} className="down" aria-label="Đang giảm" />}
                        </>
                      ) : (
                        <small>chưa làm</small>
                      )}
                    </span>
                  </div>
                )
              })}
              <p className="report-note">
                Tính cả luyện tập lẫn kiểm tra. Mũi tên: 20 câu gần nhất tốt hơn ↗ hoặc kém hơn ↘ so với tổng.
              </p>
            </div>
          )}
        </div>
      )}

      <div className="report-advice">
        <h3>Cần ôn luyện</h3>
        {report.advice.length === 0 && <p className="report-note">Học vài bài và làm bài kiểm tra để nhận gợi ý ôn tập.</p>}
        {report.advice.slice(0, 8).map((a, i) => (
          <div key={i} className={`report-item ${a.tone}`}>
            {a.tone === 'bad' ? <XCircle size={18} /> : a.tone === 'warn' ? <AlertTriangle size={18} /> : <Info size={18} />}
            <div>
              <b>{a.title}</b>
              <p>{a.detail}</p>
            </div>
            {a.action && (
              <button className="report-go" onClick={() => act(a.action!)}>
                {a.actionLabel} <ArrowRight size={14} />
              </button>
            )}
          </div>
        ))}
      </div>

      {report.hardWords.length > 0 && (
        <div className="report-hard">
          <h3>Từ hay sai</h3>
          <div className="report-chips">
            {report.hardWords.slice(0, 16).map((w) => (
              <span key={w.id} className="report-chip" title={w.kana}>
                <b lang="ja">{w.kanji || w.kana.split('、')[0]}</b> {w.meaningVi.split(',')[0]}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
