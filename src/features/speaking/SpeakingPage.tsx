import React from 'react'
import { useSessionState } from '@/hooks/useSessionState'
import { useBackLayer } from '@/hooks/useBackLayer'
import { OPEN_KEY, VIDEOS } from './data'
import { SpeakingList } from './SpeakingList'
import { SpeakingPlay } from './SpeakingPlay'
import './Speaking.css'

/** Luyện nói (shadowing): danh sách video ↔ màn luyện một video */
/** head: đầu trang + thanh tab của Tự luyện, hiện ở trang danh sách (màn luyện có thanh đầu riêng) */
export const SpeakingPage: React.FC<{ head?: React.ReactNode }> = ({ head }) => {
  const [open, setOpen] = useSessionState<string | null>(OPEN_KEY, null, (v) => v === null || VIDEOS.some((x) => x.id === v))
  const close = () => {
    setOpen(null)
    window.scrollTo({ top: 0 })
  }
  useBackLayer(!!open, close, 2)

  return open ? (
    <SpeakingPlay key={open} videoId={open} onBack={close} />
  ) : (
    <SpeakingList
      head={head}
      onOpen={(id) => {
        setOpen(id)
        window.scrollTo({ top: 0 })
      }}
    />
  )
}
