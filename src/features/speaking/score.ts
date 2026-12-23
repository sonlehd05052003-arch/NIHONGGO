import { parseRuby } from '@/services/lessons'

/**
 * Chấm câu nói: so chuỗi máy nghe được (Web Speech, ja-JP: có thể ra kanji hoặc kana)
 * với câu mẫu dạng {漢字|かな}.
 *
 * Câu mẫu được tách thành các "mẩu": mỗi chữ kana là một mẩu, mỗi cụm {漢字|かな} là một mẩu
 * chấp nhận cả mặt chữ lẫn cách đọc. Gióng hàng bằng quy hoạch động (bỏ mẩu / bỏ chữ thừa)
 * để tìm cách khớp được nhiều âm nhất. Điểm = số âm khớp / tổng số âm.
 */

export type WordState = 'ok' | 'bad'
/** Một ô chữ hiển thị trong bảng kết quả */
export interface ScoredChunk {
  base: string
  rt?: string
  state: WordState
}
export interface ScoreResult {
  score: number
  chunks: ScoredChunk[]
  heard: string
}

interface Piece {
  base: string
  rt?: string
  /** Các cách viết chấp nhận được (đã chuẩn hoá) */
  forms: string[]
  /** Trọng số = số âm */
  w: number
}

const PUNCT = /[\s、。，．,.!?！？「」『』（）()・…〜~ー―\-:：;；"'“”]/g

/** Katakana → hiragana, bỏ dấu câu và khoảng trắng; chữ số toàn góc → thường */
export function normJa(s: string): string {
  return s
    .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(PUNCT, '')
}

const isPunct = (c: string) => c.replace(PUNCT, '') === ''

function pieces(jp: string): Piece[] {
  const out: Piece[] = []
  for (const p of parseRuby(jp)) {
    if (typeof p === 'string') {
      // Chữ số liền nhau gộp thành một mẩu (vd 530)
      for (const m of p.match(/[0-9０-９]+|./gu) ?? []) {
        if (isPunct(m)) continue
        const n = normJa(m)
        out.push({ base: m, forms: [n], w: /[0-9]/.test(n) ? n.length : 1 })
      }
    } else {
      const forms = [normJa(p.base), normJa(p.rt)]
      out.push({ base: p.base, rt: p.rt, forms, w: normJa(p.rt).length || 1 })
    }
  }
  return out
}

/** Gióng hàng một chuỗi nghe được với câu mẫu; trả về mẩu nào khớp */
function align(ps: Piece[], heard: string): { got: boolean[]; sum: number } {
  const n = ps.length
  const m = heard.length
  // f[i][j]: điểm tốt nhất khi đã xét i mẩu và j chữ nghe được
  const f: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(-1))
  const from: [number, number, boolean][][] = Array.from({ length: n + 1 }, () => new Array(m + 1))
  f[0][0] = 0
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const cur = f[i][j]
      if (cur < 0) continue
      // bỏ một chữ thừa trong chuỗi nghe được
      if (j < m && f[i][j + 1] < cur) {
        f[i][j + 1] = cur
        from[i][j + 1] = [i, j, false]
      }
      if (i < n) {
        // bỏ mẩu (không nói / nói sai)
        if (f[i + 1][j] < cur) {
          f[i + 1][j] = cur
          from[i + 1][j] = [i, j, false]
        }
        for (const form of ps[i].forms) {
          if (form && heard.startsWith(form, j)) {
            const k = j + form.length
            const v = cur + ps[i].w
            if (f[i + 1][k] < v) {
              f[i + 1][k] = v
              from[i + 1][k] = [i, j, true]
            }
          }
        }
      }
    }
  let bj = 0
  for (let j = 0; j <= m; j++) if (f[n][j] > f[n][bj]) bj = j
  const got = new Array<boolean>(n).fill(false)
  let i = n
  let j = bj
  while (i > 0 || j > 0) {
    const st = from[i][j]
    if (!st) break
    const [pi, pj, hit] = st
    if (hit) got[pi] = true
    i = pi
    j = pj
  }
  return { got, sum: f[n][bj] }
}

/** Chấm nhiều kết quả nhận dạng (alternatives), lấy cái cao điểm nhất */
export function scoreSpeech(jp: string, alternatives: string[]): ScoreResult {
  const ps = pieces(jp)
  const total = ps.reduce((n, p) => n + p.w, 0) || 1
  let best = { got: new Array<boolean>(ps.length).fill(false), sum: -1, heard: alternatives[0] ?? '' }
  for (const alt of alternatives) {
    const r = align(ps, normJa(alt))
    if (r.sum > best.sum) best = { ...r, heard: alt }
  }
  // Gộp các chữ kana liền nhau cùng trạng thái thành một ô; cụm kanji đứng riêng
  const chunks: ScoredChunk[] = []
  ps.forEach((p, i) => {
    const state: WordState = best.got[i] ? 'ok' : 'bad'
    const last = chunks[chunks.length - 1]
    if (!p.rt && last && !last.rt && last.state === state && !/[0-9]/.test(p.base)) last.base += p.base
    else chunks.push({ base: p.base, rt: p.rt, state })
  })
  return { score: Math.round((Math.max(best.sum, 0) / total) * 100), chunks, heard: best.heard }
}
