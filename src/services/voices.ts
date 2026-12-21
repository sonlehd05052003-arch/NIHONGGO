/* =========================================================================
 * Chọn giọng đọc tốt nhất của trình duyệt cho một ngôn ngữ.
 * Giọng cài sẵn đời cũ của Windows (Microsoft Haruka / Ayumi / Ichiro…) đọc
 * trường âm (ー, おう, えい…) bị cụt và méo; giọng neural của Edge hoặc giọng
 * Google của Chrome đọc tự nhiên hơn nhiều → ưu tiên các giọng đó.
 * ========================================================================= */

const norm = (lang: string) => lang.replace('_', '-').toLowerCase()

/** Điểm càng nhỏ càng tốt */
function rank(v: SpeechSynthesisVoice): number {
  const n = v.name
  if (/natural|neural/i.test(n)) return 0 // Edge: Microsoft Nanami Online (Natural)…
  if (/google/i.test(n)) return 1 // Chrome: Google 日本語
  if (/online/i.test(n)) return 2
  if (/premium|enhanced|siri/i.test(n)) return 3 // Apple bản chất lượng cao
  if (/kyoko|o-ren|otoya|hattori/i.test(n)) return 4 // Apple
  return v.localService ? 6 : 5
}

/** Mọi giọng của một ngôn ngữ ('ja', 'vi'…), giọng tốt nhất đứng đầu */
export function voicesFor(lang: string): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return []
  const all = window.speechSynthesis.getVoices().filter((v) => norm(v.lang).startsWith(lang))
  return all.map((v, i) => ({ v, i, r: rank(v) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.v)
}

export const bestVoice = (lang: string): SpeechSynthesisVoice | undefined => voicesFor(lang)[0]

/** Gán giọng tốt nhất cho câu đọc (không có thì để trình duyệt tự chọn theo u.lang) */
export function applyBestVoice(u: SpeechSynthesisUtterance, lang = 'ja') {
  const v = bestVoice(lang)
  try {
    if (v) u.voice = v
  } catch {
    /* giọng không hợp lệ → dùng giọng mặc định theo u.lang */
  }
}

// Chrome nạp danh sách giọng không đồng bộ: gọi sớm để lần bấm nghe đầu tiên đã có đủ giọng
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.getVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', () => window.speechSynthesis.getVoices())
}
