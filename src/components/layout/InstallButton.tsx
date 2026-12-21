import React, { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Download, Share, SquarePlus, X } from 'lucide-react'
import { installMode, promptInstall, subscribeInstall } from '@/services/installPrompt'
import './InstallButton.css'

/** Nút "Cài app" trên thanh trên cùng (ẩn khi đã cài hoặc trình duyệt không cho cài) */
export const InstallButton: React.FC = () => {
  const mode = useSyncExternalStore(subscribeInstall, installMode)
  const [showIos, setShowIos] = useState(false)
  useEffect(() => {
    if (!showIos) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setShowIos(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showIos])
  if (!mode) return null

  return (
    <>
      <button
        type="button"
        className="install-btn"
        onClick={() => (mode === 'prompt' ? promptInstall() : setShowIos(true))}
        title="Cài NihonGo lên máy như một ứng dụng, mở được cả khi mất mạng"
        aria-label="Cài app"
      >
        <Download size={17} />
        <span>Cài app</span>
      </button>

      {/* Gắn vào body: nằm trong thanh trên cùng thì bị thanh tab dưới (điện thoại) đè lên */}
      {showIos &&
        createPortal(
        <div className="install-sheet-backdrop" onClick={() => setShowIos(false)}>
          <div
            className="install-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-sheet-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="install-sheet-close" onClick={() => setShowIos(false)} aria-label="Đóng">
              <X size={18} />
            </button>
            <h2 id="install-sheet-title">Cài NihonGo lên iPhone / iPad</h2>
            <p className="install-sheet-sub">Mở bằng Safari, rồi làm 2 bước:</p>
            <ol>
              <li>
                <span className="install-step-icon">
                  <Share size={18} />
                </span>
                <span>
                  Bấm nút <b>Chia sẻ</b> ở thanh dưới (hoặc trên cùng) của Safari
                </span>
              </li>
              <li>
                <span className="install-step-icon">
                  <SquarePlus size={18} />
                </span>
                <span>
                  Kéo xuống, chọn <b>Thêm vào MH chính</b> rồi bấm <b>Thêm</b>
                </span>
              </li>
            </ol>
            <p className="install-sheet-note">
              Biểu tượng NihonGo sẽ hiện trên màn hình chính, mở toàn màn hình và học được cả khi mất mạng.
            </p>
          </div>
        </div>,
        document.body,
        )}
    </>
  )
}
