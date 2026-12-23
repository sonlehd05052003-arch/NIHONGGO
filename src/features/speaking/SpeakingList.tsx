import React, { useMemo, useState } from 'react'
import { Mic, Search, Play, Coffee, Briefcase, Factory, Handshake, Store, GraduationCap } from 'lucide-react'
import type { SpeakingLevel, SpeakingTopic, SpeakingVideoMeta } from '@/types'
import { TOPICS, VIDEOS, readProgress, readToday, scoreTone, type SpeakingProgress } from './data'
import { fmtDur, ytThumb } from './youtube'

const LEVELS: SpeakingLevel[] = ['N5', 'N4', 'N3', 'N2']

const TOPIC_ICON: Record<SpeakingTopic, React.ReactNode> = {
  'hang-ngay': <Coffee size={16} aria-hidden="true" />,
  'cong-so': <Briefcase size={16} aria-hidden="true" />,
  'nha-xuong': <Factory size={16} aria-hidden="true" />,
  'phong-van': <Handshake size={16} aria-hidden="true" />,
  'combini-nha-hang': <Store size={16} aria-hidden="true" />,
  'truong-hoc': <GraduationCap size={16} aria-hidden="true" />,
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')

const done = (p: SpeakingProgress, id: string) => Object.keys(p[id]?.best ?? {}).length

const Thumb: React.FC<{ v: SpeakingVideoMeta; pct?: number; className?: string }> = ({ v, pct, className = '' }) => (
  <div className={`spk-thumb ${className}`}>
    <img src={ytThumb(v.id)} alt="" loading="lazy" width={320} height={180} />
    <span className="spk-yt">
      <Play size={11} fill="currentColor" aria-hidden="true" /> YouTube
    </span>
    <span className={`spk-lv ${v.level.toLowerCase()}`}>{v.level}</span>
    <span className="spk-du">{fmtDur(v.duration)}</span>
    {pct ? (
      <span className="spk-pg" aria-hidden="true">
        <i style={{ width: `${Math.max(4, pct)}%` }} />
      </span>
    ) : null}
  </div>
)

/** head: đầu trang + thanh tab Tự luyện (trang danh sách nằm trong Tự luyện) */
export const SpeakingList: React.FC<{ onOpen: (id: string) => void; head: React.ReactNode }> = ({ onOpen, head }) => {
  const [level, setLevel] = useState<SpeakingLevel | null>(null)
  const [topic, setTopic] = useState<SpeakingTopic | null>(null)
  const [q, setQ] = useState('')
  const progress = useMemo(readProgress, [])
  const todayCount = useMemo(readToday, [])

  const levels = LEVELS.filter((l) => VIDEOS.some((v) => v.level === l))
  const topics = TOPICS.filter((t) => VIDEOS.some((v) => v.topics.includes(t.id)))

  const list = VIDEOS.filter(
    (v) =>
      (!level || v.level === level) &&
      (!topic || v.topics.includes(topic)) &&
      (!q.trim() || norm([v.title, ...v.convs].join(' ')).includes(norm(q.trim()))),
  )
  const groups = levels.map((l) => ({ l, items: list.filter((v) => v.level === l) })).filter((g) => g.items.length)

  // Video luyện gần nhất
  const last = Object.entries(progress)
    .filter(([id]) => VIDEOS.some((v) => v.id === id))
    .sort((a, b) => b[1].at - a[1].at)[0]
  const lastVideo = last && VIDEOS.find((v) => v.id === last[0])
  const lastScores = last ? Object.values(last[1].best) : []
  const lastAvg = lastScores.length ? Math.round(lastScores.reduce((a, b) => a + b, 0) / lastScores.length) : 0

  return (
    <div className="spk-page spk-list spk-embed">
      {head}
      <label className="spk-search spk-search-full">
        <Search size={18} aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm hội thoại…" aria-label="Tìm hội thoại" />
      </label>

      {lastVideo && last && (
        <section className="spk-resume">
          <button type="button" className="spk-resume-thumb" onClick={() => onOpen(lastVideo.id)} aria-label={`Mở ${lastVideo.title}`}>
            <Thumb v={lastVideo} pct={(done(progress, lastVideo.id) / lastVideo.lines) * 100} />
          </button>
          <div className="spk-resume-body">
            <span className="spk-tag red">ĐANG LUYỆN DỞ</span>
            <h2 className="spk-h2">{lastVideo.title}</h2>
            <div className="spk-resume-meta">
              Hội thoại {last[1].conv + 1}/{lastVideo.count}
              {lastVideo.convs[last[1].conv] && (
                <>
                  {' '}
                  · <b>{lastVideo.convs[last[1].conv]}</b>
                </>
              )}{' '}
              · đã nói {done(progress, lastVideo.id)}/{lastVideo.lines} câu
              {lastScores.length > 0 && (
                <>
                  {' '}
                  · điểm trung bình <b className={`spk-tone-${scoreTone(lastAvg)}`}>{lastAvg}</b>
                </>
              )}
            </div>
            <div className="spk-bar">
              <i style={{ width: `${(done(progress, lastVideo.id) / lastVideo.lines) * 100}%` }} />
            </div>
          </div>
          <div className="spk-resume-act">
            <button type="button" className="spk-btn red" onClick={() => onOpen(lastVideo.id)}>
              <Mic size={18} aria-hidden="true" /> Luyện tiếp
            </button>
            {todayCount > 0 && <span className="spk-muted">Hôm nay: {todayCount} câu</span>}
          </div>
        </section>
      )}

      <div className="spk-filters">
        <div className="spk-lvls" role="group" aria-label="Cấp độ">
          <button type="button" className={`spk-chip ${!level ? 'on' : ''}`} aria-pressed={!level} onClick={() => setLevel(null)}>
            Tất cả
          </button>
          {levels.map((l) => (
            <button
              key={l}
              type="button"
              className={`spk-chip lv-${l.toLowerCase()} ${level === l ? 'on' : ''}`}
              aria-pressed={level === l}
              onClick={() => setLevel(level === l ? null : l)}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="spk-topics" role="group" aria-label="Chủ đề">
          {topics.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`spk-chip spk-topic ${topic === t.id ? 'on' : ''}`}
              aria-pressed={topic === t.id}
              onClick={() => setTopic(topic === t.id ? null : t.id)}
            >
              {TOPIC_ICON[t.id]}
              <span className={t.short ? 'spk-long' : undefined}>{t.label}</span>
              {t.short && <span className="spk-short">{t.short}</span>}
            </button>
          ))}
        </div>
      </div>

      {groups.length === 0 && <p className="spk-empty">Không có video nào khớp. Thử bỏ bớt bộ lọc nhé.</p>}

      {groups.map((g) => (
        <section key={g.l} className="spk-sec">
          <h2 className="spk-h2">
            Hội thoại {g.l}{' '}
            <span className="spk-muted">
              {g.items.length} video · {g.items.reduce((n, v) => n + v.count, 0)} hội thoại
            </span>
          </h2>
          <div className="spk-grid">
            {g.items.map((v) => {
              const d = done(progress, v.id)
              return (
                <button key={v.id} type="button" className="spk-card" onClick={() => onOpen(v.id)}>
                  <Thumb v={v} pct={(d / v.lines) * 100} />
                  <b>{v.title}</b>
                  <small>
                    {v.count} hội thoại · {v.lines} câu{d ? ` · đã nói ${d}` : ''}
                  </small>
                </button>
              )
            })}
          </div>
        </section>
      ))}

      <p className="spk-credit">
        <Play size={14} fill="currentColor" aria-hidden="true" /> Video từ kênh YouTube <b>Nhật Ngữ 365</b> · phát ngay trong app.
      </p>
    </div>
  )
}
