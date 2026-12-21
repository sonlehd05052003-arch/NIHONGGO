import type { DeckFilter, ProgressState, VocabularyItem, WordCategory, WordImage } from '@/types'
import { isMastered } from '@/services/srs'
import { courseLessons, courseVocab } from '@/services/course'
import n5Images from '@/data/n5-images.json'
import aiImages from '@/data/word-images.json'
import acceptVi from '@/data/accept-vi.json'
import { applyBestVoice } from '@/services/voices'
import { playClipFor, prepareClips, stopClip } from '@/services/clips'

/** Các cách nói khác được chấm đúng khi gõ nghĩa (không hiển thị) */
const ACCEPT_VI = acceptVi as unknown as Record<string, string[] | undefined>

// Ảnh từ Wikimedia Commons, lưu gọn: [đường dẫn sau "wikipedia/commons/", tác giả, giấy phép]
const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/'
const IMAGES = n5Images as unknown as Record<string, [string, string, string]>

function toImage([path, credit, license]: [string, string, string]): WordImage {
  // thumb/a/ab/<tên>/500px-<tên>  hoặc  a/ab/<tên>
  const parts = path.split('/')
  const file = parts[0] === 'thumb' ? parts[3] : parts[2]
  return { src: COMMONS + path, page: `https://commons.wikimedia.org/wiki/File:${file}`, credit, license }
}

// Ảnh AI (scripts/gen-ai-images.mjs): public/words/<id>.webp, giá trị là mã phiên bản để tránh cache ảnh cũ
const AI_IMAGES = aiImages as Record<string, string | undefined>

function aiImage(id: string): WordImage | undefined {
  const v = AI_IMAGES[id]
  return v ? { src: `${import.meta.env.BASE_URL}words/${id}.webp?v=${v}` } : undefined
}

/** Từ vựng của khoá đang chọn (N5 hoặc N4) */
export const VOCABULARY: VocabularyItem[] = courseVocab<VocabularyItem>().map((w) => {
  const old = IMAGES[w.kanji || w.kana]
  const image = aiImage(w.id) ?? (old ? toImage(old) : undefined)
  return image ? { ...w, image } : w
})

/** Tải trước ảnh để lúc chuyển thẻ hiện ngay */
export function preloadImage(w?: VocabularyItem) {
  if (w?.image) new Image().src = w.image.src
}

export const CATEGORIES: WordCategory[] = ['Danh từ', 'Động từ', 'Tính từ い', 'Tính từ な', 'Từ khác']

/** Chữ hiển thị chính: Kanji nếu có, ngược lại là kana */
export const displayText = (w: VocabularyItem) => w.kanji || w.kana

export function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function buildDeck(
  categories: WordCategory[],
  filter: DeckFilter,
  progress: ProgressState,
): VocabularyItem[] {
  const cats = new Set(categories.length ? categories : CATEGORIES)
  return VOCABULARY.filter((w) => {
    if (!cats.has(w.category)) return false
    const p = progress.words[w.id]
    switch (filter) {
      case 'learned':
        return !!p && (!!p.srs || !!p.correct || !!p.wrong)
      case 'unknown':
        return !isMastered(p ?? {})
      case 'starred':
        return !!p?.starred
      case 'hard':
        return (p?.wrong ?? 0) > (p?.correct ?? 0) / 2 && (p?.wrong ?? 0) > 0
      default:
        return true
    }
  })
}

/**
 * Nghĩa dùng làm lựa chọn trắc nghiệm (Nhật → Việt): bỏ phần trong ngoặc có chữ Nhật,
 * vd. "phía đó (thể thông thường của そちら)" → "phía đó", vì chữ Nhật trong ngoặc làm lộ đáp án.
 * Ngoặc chỉ có tiếng Việt ("bao nhiêu? (Hỏi giá tiền)") vẫn giữ để phân biệt nghĩa.
 */
export const optionMeaning = (w: VocabularyItem) =>
  w.meaningVi.replace(/\s*[（(][^）)]*[\u3040-\u30ff\u4e00-\u9fff][^）)]*[）)]/g, '').trim() || w.meaningVi

/** Từ → số thứ tự bài (0, 1, 2…) trong khoá đang học; tính một lần khi cần */
let lessonIndex: Map<string, number> | null = null
const lessonOf = (id: string) => {
  if (!lessonIndex) {
    lessonIndex = new Map()
    courseLessons<{ words: string[] }>().forEach((l, i) =>
      l.words.forEach((w) => lessonIndex!.has(w) || lessonIndex!.set(w, i)),
    )
  }
  return lessonIndex.get(id)
}

/**
 * Chọn n phương án nhiễu, không trùng giá trị hiển thị, không trùng nghĩa.
 * Ưu tiên từ cùng bài (これ / それ / あれ…) rồi tới các bài gần đó, để người học phải nhớ thật
 * chứ không loại trừ được ngay ("chỗ đó" giữa "cà phê", "rau", "cuốn sách"); trong mỗi nhóm
 * ưu tiên cùng loại từ. Thiếu thì mới lấy từ bất kỳ trong khoá.
 */
export function pickDistractors(
  word: VocabularyItem,
  n: number,
  valueOf: (w: VocabularyItem) => string,
): VocabularyItem[] {
  const used = new Set([valueOf(word)])
  // Không lấy từ trùng nghĩa (家族 / 家庭 đều là "gia đình") → tránh câu có hai đáp án đúng
  const sameMeaning = sharesMeaningWith(word)
  const home = lessonOf(word.id)
  /** 0 = cùng bài, 1 = bài gần (cách ≤ 2 bài), 2 = bài khác / không thuộc bài nào */
  const distance = (w: VocabularyItem) => {
    const l = lessonOf(w.id)
    if (home === undefined || l === undefined) return 2
    if (l === home) return 0
    return Math.abs(l - home) <= 2 ? 1 : 2
  }
  const others = shuffle(VOCABULARY.filter((w) => w.id !== word.id))
  const rank = (w: VocabularyItem) => distance(w) * 2 + (w.category === word.category ? 0 : 1)
  // sort ổn định: cùng hạng thì giữ thứ tự đã trộn
  others.sort((a, b) => rank(a) - rank(b))
  const result: VocabularyItem[] = []
  for (const w of others) {
    if (result.length >= n) break
    const v = valueOf(w)
    if (!v || used.has(v) || sameMeaning(w)) continue
    used.add(v)
    result.push(w)
  }
  return result
}

const toHiragana = (s: string) =>
  s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/** Chuẩn hoá để so khớp lỏng: bỏ khoảng trắng/dấu, kana -> hiragana, gộp nguyên âm dài romaji */
function normalize(s: string) {
  let t = toHiragana(s.toLowerCase().normalize('NFKC')).replace(/[\s'’\-・.~〜()（）]/g, '')
  if (/^[a-z]+$/.test(t)) t = t.replace(/ou/g, 'o').replace(/([aiueo])\1/g, '$1').replace(/m(?=[bmp])/g, 'n')
  return t
}

/** Hàm kiểm tra một từ khác có trùng ít nhất một nghĩa tiếng Việt với `word` không */
function sharesMeaningWith(word: VocabularyItem) {
  const meanings = new Set(meaningAlternatives(word.meaningVi))
  return (w: VocabularyItem) => w.id !== word.id && meaningAlternatives(w.meaningVi).some((m) => meanings.has(m))
}

/**
 * Gõ tiếng Nhật cho một nghĩa tiếng Việt: chấp nhận cả từ N5 khác trùng nghĩa
 * (đề "gia đình" gõ かぞく hay かてい đều đúng, vì chỉ nhìn nghĩa thì không phân biệt được).
 */
export function checkTypedForMeaning(input: string, w: VocabularyItem): boolean {
  if (checkTypedAnswer(input, w)) return true
  const same = sharesMeaningWith(w)
  return VOCABULARY.some((o) => same(o) && checkTypedAnswer(input, o))
}

export function checkTypedAnswer(input: string, w: VocabularyItem): boolean {
  const n = normalize(input)
  if (!n) return false
  const accepted = [
    ...w.kana.split('、'),
    ...w.romaji.split(','),
    ...(w.kanji ? [w.kanji] : []),
  ].map(normalize)
  return accepted.includes(n)
}

/** Bỏ dấu tiếng Việt, chữ thường */
export const foldVi = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')

/**
 * Đưa dấu thanh về một kiểu: "hóa" = "hoá", "khỏe" = "khoẻ", "thủy" = "thuỷ".
 * Chỉ áp dụng cho oa/oe/uy ở cuối âm tiết (kiểu cũ đặt dấu ở o/u, kiểu mới đặt ở a/e/y).
 */
const TONES = '̣̀́̃̉'
const OLD_TONE = new RegExp(`(o)([${TONES}])([ae])(?!\\p{L})|(u)([${TONES}])(y)(?!\\p{L})`, 'gu')
const normTone = (s: string) =>
  s
    .normalize('NFD')
    .replace(OLD_TONE, (_, o, t1, a, u, t2, y) => (o ? o + a + t1 : u + y + t2))
    .normalize('NFC')

const cleanVi = (s: string) =>
  normTone(s.toLowerCase())
    // Dấu câu không tính: "vừa đúng vừa đủ" = "vừa đúng, vừa đủ"
    .replace(/[.,;/!?…"“”~～、，；]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Phần chú thích trong ngoặc, cả ngoặc thường lẫn ngoặc toàn khổ （） */
const PARENS = /[(（][^)）]*[)）]/g

/** Các nghĩa chấp nhận được: cả câu, từng ý ngăn bởi , ; /, có và không có phần trong ngoặc */
export function meaningAlternatives(meaning: string): string[] {
  const withoutParens = meaning.replace(PARENS, ' ')
  const parts = [meaning, withoutParens, ...withoutParens.split(/[,;/?]|\shoặc\s/)]
  return [...new Set(parts.map(cleanVi).filter(Boolean))]
}

// ---------------------------------------------------------------------------
// Chuẩn hoá nghĩa tiếng Việt: từ đồng nghĩa / Bắc–Nam và số chữ ↔ chữ số
// ---------------------------------------------------------------------------

/** Mỗi nhóm: từ đầu tiên là dạng chuẩn, các từ sau được quy về nó */
const VI_SYNONYMS: string[][] = [
  ['mùa hạ', 'mùa hè'],
  ['nghỉ hè', 'nghỉ hạ'],
  ['bố', 'cha', 'tía'],
  ['mẹ', 'má'],
  ['tivi', 'ti vi', 'ti-vi', 'tv', 'vô tuyến'],
  ['ô tô', 'ôtô', 'oto', 'xe ô tô', 'xe hơi'],
  ['xe máy', 'xe gắn máy'],
  ['cốc', 'ly'],
  ['bát', 'chén'],
  ['thìa', 'muỗng'],
  ['xà phòng', 'xà bông'],
  ['nghìn', 'ngàn'],
  ['máy ảnh', 'máy chụp ảnh', 'máy chụp hình', 'máy hình'],
  ['nhà vệ sinh', 'toilet', 'wc'],
  ['lạc', 'đậu phộng'],
  ['béo', 'mập'],
  ['nhanh', 'lẹ'],
  ['mũ', 'nón'],
  ['kính', 'mắt kính', 'kính mắt'],
  ['sân bay', 'phi trường'],
  ['máy bay', 'phi cơ'],
  ['cảnh sát', 'công an'],
  ['rạp chiếu phim', 'rạp phim', 'rạp chiếu bóng'],
  ['bao giờ', 'khi nào', 'lúc nào'],
  ['như thế nào', 'thế nào', 'ra sao'],
  ['tại sao', 'vì sao'],
  ['vâng', 'dạ'],
  ['chủ nhật', 'cn'],
  ['mồng', 'mùng'],
  ['năm ngoái', 'năm trước', 'năm rồi'],
  ['tháng trước', 'tháng rồi'],
  ['tuần trước', 'tuần rồi'],
  ['hôm nay', 'bữa nay'],
  ['hôm qua', 'bữa qua'],
  ['ngày mai', 'mai'],
  ['tất', 'vớ'],
  ['thịt lợn', 'thịt heo'],
  ['dĩa', 'nĩa'],
  ['kỳ', 'kì'],
  ['ký', 'kí'],
  ['đợi', 'chờ'],
  ['hai mươi', 'hai chục'],
  // 毎〜: "mỗi tuần" = "hàng tuần" = "hằng tuần" = "tuần nào cũng"…
  ...[
    ['ngày'],
    ['tuần'],
    ['tháng'],
    ['năm'],
    ['sáng', 'buổi sáng'],
    ['trưa', 'buổi trưa'],
    ['chiều', 'buổi chiều'],
    ['tối', 'buổi tối'],
    ['đêm', 'buổi đêm'],
  ].map(([t, long]) => [
    `mỗi ${t}`,
    ...[t, long].filter(Boolean).flatMap((x) => [`hàng ${x}`, `hằng ${x}`, `${x} nào cũng`]),
    ...(long ? [`mỗi ${long}`] : []),
  ]),
]

/** Số đếm viết bằng chữ → chữ số (áp dụng cho cả đáp án và câu trả lời nên luôn nhất quán) */
const VI_NUMBERS: Record<string, string> = {
  một: '1', hai: '2', ba: '3', bốn: '4', tư: '4', năm: '5', sáu: '6',
  bảy: '7', bẩy: '7', tám: '8', chín: '9', mười: '10', trăm: '100', vạn: '10000',
  'hai mươi': '20',
}

const BOUND_L = '(?<![\\p{L}\\p{N}])'
const BOUND_R = '(?![\\p{L}\\p{N}])'
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Tạo hàm thay thế theo từ, ưu tiên cụm dài trước để "ô tô" không bị cắt thành "ô" */
function makeReplacer(map: Map<string, string>) {
  const keys = [...map.keys()].sort((a, b) => b.length - a.length).map(escapeRe)
  const re = new RegExp(`${BOUND_L}(${keys.join('|')})${BOUND_R}`, 'gu')
  return (s: string) => s.replace(re, (m) => map.get(m) ?? m)
}

function buildCanon(fold: (s: string) => string) {
  const syn = new Map<string, string>()
  for (const [canon, ...rest] of VI_SYNONYMS) for (const v of [canon, ...rest]) syn.set(fold(v), fold(canon))
  const num = new Map(Object.entries(VI_NUMBERS).map(([k, v]) => [fold(k), v]))
  const r1 = makeReplacer(syn)
  const r2 = makeReplacer(num)
  // Bỏ loại từ đứng đầu: "cái bàn" = "bàn", "bức tranh" = "tranh", "màu đỏ" = "đỏ"
  const CLASSIFIERS = ['cái', 'chiếc', 'con', 'quả', 'bức', 'cuốn', 'quyển', 'tờ', 'tấm', 'màu']
  const lead = new RegExp(`^(${CLASSIFIERS.map(fold).join('|')}) (?=\\S)`, 'u')
  // "ngày mồng 4" = "mồng 4" = "ngày 4"
  const ngay = fold('ngày')
  const mong = new RegExp(`(?:${ngay} )?${fold('mồng')} (\\d+)`, 'gu')
  return (s: string) =>
    r2(r1(fold(s)))
      .replace(lead, '')
      .replace(mong, `${ngay} $1`)
      .replace(/\s+/g, ' ')
      .trim()
}

const canonExact = buildCanon((s) => s)
const canonFolded = buildCanon(foldVi)

/**
 * Gõ thiếu dấu thì bỏ qua, nhưng dấu đã gõ phải khớp:
 * "ban" khớp "bàn"; "bẩn" thì không khớp "bàn".
 */
function accentCompatible(input: string, target: string): boolean {
  const a = [...input]
  const b = [...target]
  if (a.length !== b.length) return false
  return a.every((c, i) => c === b[i] || (foldVi(c) === c && foldVi(b[i]) === c))
}

/** So nghĩa tiếng Việt: đúng một ý là được; chấp nhận gõ thiếu dấu, số dạng chữ số và từ đồng nghĩa */
export function checkMeaningAnswer(input: string, w: VocabularyItem): boolean {
  const n = cleanVi(input.replace(PARENS, ' '))
  if (!n) return false
  const alts = [...meaningAlternatives(w.meaningVi), ...(ACCEPT_VI[w.id] ?? []).map(cleanVi)]
  if (alts.some((a) => accentCompatible(n, a))) return true
  const ce = canonExact(n)
  if (alts.some((a) => accentCompatible(ce, canonExact(a)))) return true
  // Gõ hoàn toàn không dấu: so trên bản đã bỏ dấu (để "mua he" vẫn khớp "mùa hạ")
  const folded = foldVi(n)
  if (folded !== n) return false
  const cf = canonFolded(folded)
  return alts.some((a) => canonFolded(foldVi(a)) === cf)
}

/** Đọc một từ (lấy cách đọc đầu tiên nếu có nhiều cách ngăn bởi "、") */
export function speak(text: string) {
  speakSentence(text.split('、')[0])
}

/** Đọc nguyên một câu/đoạn tiếng Nhật */
export function speakSentence(text: string, rate = 0.9) {
  const tts = 'speechSynthesis' in window
  if (tts) window.speechSynthesis.cancel()
  stopClip()
  // Từ / câu ví dụ đã có file giọng neural tạo sẵn → phát file (trường âm rõ hơn giọng máy)
  if (playClipFor(text, rate, () => tts && speakTts(text, rate))) return
  if (tts) speakTts(text, rate)
}

function speakTts(text: string, rate: number) {
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'ja-JP'
  applyBestVoice(u)
  u.rate = rate
  window.speechSynthesis.speak(u)
}

prepareClips()
