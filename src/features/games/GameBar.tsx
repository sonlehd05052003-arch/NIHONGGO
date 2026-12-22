import React, { useEffect, useRef, useState } from 'react'
import { X, Clock, Volume2, VolumeX } from 'lucide-react'
import { isSoundOn, setSoundOn } from '@/services/sound'
import { fmtTime } from './games'

/** Đếm ngược theo giây; gọi onEnd đúng một lần khi hết giờ */
export function useCountdown(seconds: number, running: boolean, onEnd: () => void) {
  const [left, setLeft] = useState(seconds)
  const endAt = useRef(Date.now() + seconds * 1000)
  const endRef = useRef(onEnd)
  const fired = useRef(false)
  useEffect(() => {
    endRef.current = onEnd
  })
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      const l = Math.max(0, (endAt.current - Date.now()) / 1000)
      setLeft(l)
      if (l <= 0 && !fired.current) {
        fired.current = true
        endRef.current()
      }
    }, 200)
    return () => window.clearInterval(id)
  }, [running])
  return left
}

/** Thanh trên cùng khi đang chơi: thoát · đồng hồ · tên · điểm · mạng · âm thanh */
export const GameBar: React.FC<{
  title?: string
  time?: number
  score?: React.ReactNode
  hearts?: { left: number; max: number }
  onExit: () => void
  dark?: boolean
}> = ({ title, time, score, hearts, onExit, dark }) => {
  const [sound, setSound] = useState(isSoundOn)
  return (
    <div className={`gm-bar ${dark ? 'dark' : ''}`}>
      <button className="icon-btn" onClick={onExit} title="Dừng chơi (Esc)" aria-label="Dừng chơi">
        <X size={20} />
      </button>
      {time !== undefined && (
        <span className={`gm-pill ${time <= 10 ? 'warn' : ''}`} aria-label="Thời gian còn lại">
          <Clock size={16} /> {fmtTime(Math.ceil(time))}
        </span>
      )}
      <b className="gm-bar-title">{title}</b>
      {score !== undefined && <span className="gm-pill gm-score">{score}</span>}
      {hearts && (
        <span className="gm-pill gm-hearts" aria-label={`Còn ${hearts.left} mạng`}>
          {Array.from({ length: hearts.max }, (_, i) => (i < hearts.left ? '♥' : '♡')).join('')}
        </span>
      )}
      <button
        className="icon-btn"
        onClick={() => {
          setSoundOn(!sound)
          setSound(!sound)
        }}
        title={sound ? 'Tắt âm thanh' : 'Bật âm thanh'}
      >
        {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
      </button>
    </div>
  )
}
