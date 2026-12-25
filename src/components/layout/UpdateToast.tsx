import React, { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { applyUpdate, isUpdateReady, onUpdateReady } from '@/services/swUpdate'
import './UpdateToast.css'

/** Thông báo "Có bản mới" khi service worker mới đã cài xong mà người dùng đang dùng dở app */
export const UpdateToast: React.FC = () => {
  const [ready, setReady] = useState(isUpdateReady)
  const [hidden, setHidden] = useState(false)
  useEffect(() => onUpdateReady(setReady), [])
  if (!ready || hidden) return null
  return (
    <div className="upd-toast" role="status">
      <RefreshCw size={18} aria-hidden="true" className="upd-ic" />
      <span className="upd-text">
        <b>Có bản mới của NihonGo</b>
        <small>Cập nhật để dùng tính năng mới nhất</small>
      </span>
      <button type="button" className="upd-later" onClick={() => setHidden(true)}>
        Để sau
      </button>
      <button type="button" className="upd-go" onClick={applyUpdate}>
        Cập nhật
      </button>
    </div>
  )
}
