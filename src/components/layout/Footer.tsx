import React from 'react'
import { OCEAN_CREDIT } from '@/services/oceanSound'
import tamaFace from '@/assets/tama-face.svg'
import './Footer.css'

const CURRENT_YEAR = new Date().getFullYear()

/** Ghi công nguồn dữ liệu / âm thanh theo yêu cầu giấy phép */
const CREDITS: { label: string; href: string; license: string }[] = [
  { label: 'Thứ tự nét: KanjiVG', href: 'https://kanjivg.tagaini.net/', license: 'CC BY-SA 3.0' },
  { label: 'Âm On/Kun: KANJIDIC (EDRDG)', href: 'https://www.edrdg.org/wiki/index.php/KANJIDIC_Project', license: 'CC BY-SA 4.0' },
  { label: `Tiếng sóng: ${OCEAN_CREDIT.author}`, href: OCEAN_CREDIT.url, license: OCEAN_CREDIT.license },
]

/** onOpenAbout: mở trang giới thiệu (không truyền khi đang ở chính trang đó) */
export const Footer: React.FC<{ onOpenAbout?: () => void }> = ({ onOpenAbout }) => {
  return (
    <footer className="footer-container">
      <div className="footer-inner">
        <div className="footer-brand">
          <img className="footer-logo" src={tamaFace} alt="" width={44} height={36} />
          <div>
            <p className="footer-name">
              Nihon<span>Go</span>
            </p>
            <p className="footer-tagline">Học tiếng Nhật JLPT N5 – N4 miễn phí: từ vựng, ngữ pháp, chữ Hán, luyện nghe.</p>
          </div>
        </div>

        {/* Link tới các trang tĩnh (scripts/build-seo.mjs) để Google lần ra nội dung bài học */}
        <div className="footer-credits">
          <span className="footer-credits-title">Tài liệu</span>
          <ul>
            {onOpenAbout && (
              <li>
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault()
                    onOpenAbout()
                  }}
                >
                  Giới thiệu NihonGo
                </a>
              </li>
            )}
            <li>
              <a href="/n5/">Bài học tiếng Nhật N5</a>
            </li>
            <li>
              <a href="/n4/">Bài học tiếng Nhật N4</a>
            </li>
            <li>
              <a href="/kanji/">Chữ Hán N5, N4</a>
            </li>
          </ul>
        </div>

        <div className="footer-credits">
          <span className="footer-credits-title">Nguồn dữ liệu</span>
          <ul>
            {CREDITS.map((c) => (
              <li key={c.href}>
                <a href={c.href} target="_blank" rel="noreferrer">
                  {c.label}
                </a>{' '}
                <span className="footer-license">({c.license})</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        © {CURRENT_YEAR} NihonGo · Tiến độ học được lưu trên máy này, đăng nhập để đồng bộ giữa các thiết bị.
      </div>
    </footer>
  )
}
