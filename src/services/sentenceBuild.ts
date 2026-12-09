/**
 * Chia một câu tiếng Nhật (có furigana dạng {漢字|かな}) thành các thẻ để người học ghép lại câu.
 * Dùng Intl.Segmenter tách từ, rồi gộp lại cho thành cụm vừa phải:
 *  - trợ từ (は, を, に, から…) luôn là một thẻ riêng — đây là thứ cần luyện;
 *  - đuôi chỉ toàn hiragana (です, ます, ください, い…) dính vào từ đứng trước;
 *  - tiền tố お/ご dính vào từ đứng sau;
 *  - không bao giờ cắt ngang một chữ có furigana.
 * Dấu câu không thành thẻ và không tính khi chấm.
 */

export interface Tile {
  /** Mã thẻ trong câu (thứ tự gốc) */
  id: number
  /** Chữ hiển thị, có furigana dạng {漢字|かな} */
  ruby: string
  /** Chữ không furigana, dùng để chấm */
  plain: string
}

const PARTICLES = new Set([
  'は', 'が', 'を', 'に', 'で', 'へ', 'と', 'も', 'の', 'から', 'まで', 'や', 'か', 'ね', 'よ', 'より',
  'には', 'では', 'とは', 'へは', 'からは', 'までは', 'にも', 'でも', 'とも', 'へも', 'からも',
  'ので', 'のに', 'けど', 'けれど', 'が、', 'など', 'だけ', 'しか', 'ごろ', 'ぐらい', 'くらい',
])
const PREFIX = new Set(['お', 'ご'])
/** Đuôi chia / trợ động từ: dính vào từ đứng trước kể cả khi từ đó kết thúc bằng hiragana (食べ+て) */
const AUX = /^(ま$|です|でし|でしょ|ます|まし|ませ|ましょ|くだ|ください|ながら|たい|たく|ない|なかっ|なく|じゃ|て|た|だ|ば|られ|させ|すぎ|やす|にく)/
/** Số đếm dính trợ từ: "六時に" → "六時" + "に" */
const NUM_PARTICLE = /^([〇一二三四五六七八九十百千万0-9０-９]+[一-鿿々ァ-ヺー]*)([にはをがへでともの])$/
/** Từ hiragana đứng riêng được, không bao giờ dính vào từ trước dù bắt đầu giống đuôi chia */
const STANDALONE = new Set([
  'だれ', 'たくさん', 'たぶん', 'だから', 'ただ', 'たいへん', 'たいてい', 'だんだん', 'ださい', 'たまに', 'たかい',
  'ないです', 'ながい', 'なかなか', 'てがみ',
  'いい', 'よく', 'すこし', 'ちょっと', 'とても', 'もう', 'まだ', 'また', 'いつも', 'ときどき', 'あまり', 'ぜんぜん',
  'みんな', 'いっしょに', 'ここ', 'そこ', 'あそこ', 'どこ', 'これ', 'それ', 'あれ', 'どれ', 'この', 'その', 'あの',
  'どの', 'こちら', 'そちら', 'あちら', 'どちら', 'いつ', 'なに', 'なん', 'どう', 'どうして', 'どんな',
])
/** Bộ tách từ hay dính trợ từ vào động từ đi sau: "がいます" → "が" + "います" */
const STUCK_PARTICLE = /^([がをはにへもと])((?:い|あ)[ぁ-ゖ]*)$/
/** Mảnh đuôi chia hay bị bộ tách từ cắt rời (ま|した, くだ|さい, しな|け|れば) */
const TAIL_FRAG = /^(す|し|せ|さい|でした|でしょう|う|け|れば|なり|ま|ん|いま|います|いる|ない|た|て|だ|く|かっ|か$)/
const KANJI_KATA_END = /[一-鿿々ァ-ヺー]$/
const PUNCT = /^[\s。、．，,.!！?？「」『』（）()・…〜~"'“”：:―—–]+$/
const PUNCT_G = /[\s。、．，,.!！?？「」『』（）()・…〜~"'“”：:―—–]/g
const HIRA_ONLY = /^[ぁ-ゖー]+$/

/** Bỏ tên người nói ở đầu câu thoại: "リン：…", "{田中|たなか}：…" */
export const stripSpeaker = (s: string) => s.replace(/^(?:\{[^}]*\}|[^：:{}。]){1,10}[：:]\s*/, '')
/** Tên người nói ở đầu câu thoại (nếu có), dạng có furigana */
export const speakerOf = (s: string) => s.match(/^((?:\{[^}]*\}|[^：:{}。]){1,10})[：:]/)?.[1]
/** Bỏ tên người nói ở bản dịch: "Linh: …" */
export const stripSpeakerVi = (s: string) => s.replace(/^[^:：]{1,20}[:：]\s+/, '')

interface Unit {
  plain: string
  ruby: string
  /** Từ đầu tiên sau dấu câu: không dính vào cụm trước */
  start?: boolean
}

/** Tách chuỗi furigana thành từng đơn vị: mỗi cụm {漢字|かな} hoặc từng ký tự thường */
function units(text: string): Unit[] {
  const out: Unit[] = []
  const re = /\{([^|}]+)\|([^}]+)\}|([\s\S])/gu
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) out.push(m[3] !== undefined ? { plain: m[3], ruby: m[3] } : { plain: m[1], ruby: m[0] })
  return out
}

const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('ja', { granularity: 'word' }) : null

/** Các điểm cắt (vị trí ký tự trong chuỗi không furigana) do bộ tách từ đề xuất */
function wordBreaks(plain: string): number[] {
  if (!segmenter) {
    // Trình duyệt cũ: cắt ở chỗ đổi loại chữ
    const kind = (c: string) => (/[ぁ-ゖ]/.test(c) ? 'h' : /[ァ-ヺー]/.test(c) ? 'k' : 'x')
    const b: number[] = []
    for (let i = 1; i < plain.length; i++) if (kind(plain[i]) !== kind(plain[i - 1])) b.push(i)
    return b
  }
  return [...segmenter.segment(plain)].map((s) => s.index).filter((i) => i > 0)
}

export function makeTiles(rubyText: string): Tile[] {
  const us = units(stripSpeaker(rubyText))
  // Vị trí bắt đầu của mỗi đơn vị trong chuỗi không furigana; chỉ được cắt ở đầu đơn vị
  const starts: number[] = []
  let plain = ''
  for (const u of us) {
    starts.push(plain.length)
    plain += u.plain
  }
  const unitAt = new Map(starts.map((s, i) => [s, i]))
  const cuts = new Set(wordBreaks(plain).filter((b) => unitAt.has(b)))
  // Dấu câu luôn tách riêng (để bỏ đi)
  us.forEach((u, i) => {
    if (PUNCT.test(u.plain)) {
      cuts.add(starts[i])
      if (i + 1 < us.length) cuts.add(starts[i + 1])
    }
  })

  // Gom đơn vị thành từ theo điểm cắt
  let words: Unit[] = []
  for (let i = 0; i < us.length; i++) {
    if (i === 0 || cuts.has(starts[i])) words.push({ plain: '', ruby: '' })
    const w = words[words.length - 1]
    w.plain += us[i].plain
    w.ruby += us[i].ruby
  }
  // Bỏ dấu câu, đánh dấu từ đứng ngay sau để không bị gộp xuyên qua ranh giới câu
  words = words.filter((w, i) => {
    if (!PUNCT.test(w.plain)) return true
    if (words[i + 1]) words[i + 1].start = true
    return false
  })

  // Sửa vài chỗ bộ tách từ cắt chưa hợp: "がいます" → "が" | "います"; "で" + "した" → "でした"
  const fixed: Unit[] = []
  for (const w of words) {
    const stuck = STUCK_PARTICLE.exec(w.plain)
    const num = NUM_PARTICLE.exec(w.plain)
    const prev = fixed[fixed.length - 1]
    const counter = /^([一-鿿々]{1,2})([にはをがへでとも])$/.exec(w.plain)
    if (counter && prev && /^[0-9０-９]+$/.test(prev.plain) && w.ruby.endsWith(counter[2])) {
      // "11" + "時に" → "11" + "時" + "に"
      fixed.push({ plain: counter[1], ruby: w.ruby.slice(0, -1), start: w.start }, { plain: counter[2], ruby: counter[2] })
    } else if (num && w.ruby.endsWith(num[2])) {
      fixed.push({ plain: num[1], ruby: w.ruby.slice(0, -1), start: w.start }, { plain: num[2], ruby: num[2] })
    } else if (stuck && prev && !PARTICLES.has(prev.plain) && w.ruby === w.plain) {
      fixed.push({ plain: stuck[1], ruby: stuck[1], start: w.start }, { plain: stuck[2], ruby: stuck[2] })
    } else if (prev && !w.start && prev.plain === 'で' && /^(し|す)/.test(w.plain) && w.ruby === w.plain) {
      prev.plain += w.plain
      prev.ruby += w.ruby
    } else fixed.push({ ...w })
  }
  words = fixed

  // Gộp thành cụm
  const chunks: Unit[] = []
  let pendingPrefix: Unit | null = null
  /** Cụm trước vừa nhận một đuôi chia → các mảnh hiragana ngay sau (ま|した, くだ|さい) dính tiếp */
  let tailOpen = false
  for (const w of words) {
    const isParticle = PARTICLES.has(w.plain)
    const prev = chunks[chunks.length - 1]
    const hira = HIRA_ONLY.test(w.plain) && !STANDALONE.has(w.plain)
    const masuSplit = !!prev && /ま$/.test(prev.plain) && /^(す|し|せ)/.test(w.plain) // "ありま" + "すか"
    // Từ hiragana bị cắt vụn: "ちゃ" + "わん" → "ちゃわん"
    const shortHira =
      !!prev &&
      !isParticle &&
      prev.plain.length <= 2 &&
      HIRA_ONLY.test(prev.plain) &&
      !PARTICLES.has(prev.plain) &&
      !STANDALONE.has(prev.plain)
    if (
      prev &&
      !w.start &&
      hira &&
      ((tailOpen && !isParticle && TAIL_FRAG.test(w.plain)) || shortHira || masuSplit || (w.plain === 'で' && /ない$/.test(prev.plain)))
    ) {
      // "吸わない" + "で" (ないでください) cũng là đuôi chia, không phải trợ từ で
      prev.plain += w.plain
      prev.ruby += w.ruby
      tailOpen = true
      continue
    }
    tailOpen = false
    if (pendingPrefix) {
      w.plain = pendingPrefix.plain + w.plain
      w.ruby = pendingPrefix.ruby + w.ruby
      pendingPrefix = null
      chunks.push(w)
    } else if (PREFIX.has(w.plain)) {
      pendingPrefix = w
    } else if (
      !isParticle &&
      HIRA_ONLY.test(w.plain) &&
      !STANDALONE.has(w.plain) &&
      !w.start &&
      prev &&
      !PARTICLES.has(prev.plain) &&
      (KANJI_KATA_END.test(prev.plain) || AUX.test(w.plain))
    ) {
      prev.plain += w.plain
      prev.ruby += w.ruby
      tailOpen = true
    } else {
      chunks.push({ ...w })
    }
  }
  if (pendingPrefix) chunks.push(pendingPrefix)
  return chunks.map((c, id) => ({ id, ruby: c.ruby, plain: c.plain }))
}

/** Chuẩn hoá để so: bỏ dấu câu, khoảng trắng */
export const plainForCompare = (s: string) => s.replace(PUNCT_G, '')

/** Ghép đúng khi trùng câu gốc hoặc một cách viết khác được chấp nhận */
export function checkOrder(chosen: Tile[], answers: string[]): boolean {
  const got = plainForCompare(chosen.map((t) => t.plain).join(''))
  return answers.some((a) => plainForCompare(a) === got)
}

/** Xáo thẻ, đảm bảo không trùng thứ tự gốc (nếu có từ 2 thẻ khác nhau) */
export function shuffleTiles(tiles: Tile[], rand: () => number = Math.random): Tile[] {
  const distinct = new Set(tiles.map((t) => t.plain)).size > 1
  for (let attempt = 0; attempt < 20; attempt++) {
    const a = [...tiles]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    if (!distinct || a.map((t) => t.plain).join('|') !== tiles.map((t) => t.plain).join('|')) return a
  }
  return [...tiles].reverse()
}
