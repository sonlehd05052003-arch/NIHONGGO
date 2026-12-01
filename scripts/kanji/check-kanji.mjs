// Kiểm tra dữ liệu chữ Hán tự soạn (scripts/kanji/hv-*.json) theo quy cách SPEC.md
// Chạy: node scripts/kanji/check-kanji.mjs [N]   (N = chỉ kiểm tra nhóm N)
import { existsSync, readFileSync } from 'node:fs'

const kd = JSON.parse(readFileSync('scripts/kanji/kanjidic.json', 'utf8'))
const FURI = /\{([^|{}]+)\|([^|{}]+)\}/g
const MUST_EX = new Set(['円', '高'])

export function checkGroup(n) {
  const errors = []
  const work = JSON.parse(readFileSync(`scripts/kanji/work-${n}.json`, 'utf8'))
  const file = `scripts/kanji/hv-${n}.json`
  if (!existsSync(file)) return [`${file}: chưa có file`]
  let data
  try {
    data = JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    return [`${file}: JSON lỗi — ${e.message}`]
  }
  const want = new Set(work.map((w) => w.c))
  for (const c of Object.keys(data)) if (!want.has(c)) errors.push(`${c}: thừa (không có trong work-${n}.json)`)
  for (const { c, n5 } of work) {
    const e = data[c]
    if (!e) {
      errors.push(`${c}: thiếu`)
      continue
    }
    if (typeof e.hv !== 'string' || !e.hv.trim()) errors.push(`${c}: thiếu hv`)
    else if (e.hv !== '—' && e.hv !== e.hv.toUpperCase()) errors.push(`${c}: hv phải viết hoa ("${e.hv}")`)
    if (typeof e.vi !== 'string' || !e.vi.trim()) errors.push(`${c}: thiếu vi`)
    else if (e.vi.length > 40) errors.push(`${c}: vi quá dài`)
    if (n5) {
      if (typeof e.tip !== 'string' || e.tip.length < 10) errors.push(`${c}: chữ N5 cần tip`)
      else if (e.tip.length > 180) errors.push(`${c}: tip quá dài (${e.tip.length})`)
    } else if (e.tip || e.ex) errors.push(`${c}: chỉ chữ N5 mới có tip/ex`)
    if (MUST_EX.has(c) && !(e.ex?.length > 0)) errors.push(`${c}: cần ex`)
    for (const x of e.ex ?? []) {
      if (typeof x.jp !== 'string' || typeof x.vi !== 'string') {
        errors.push(`${c}: ex sai dạng`)
        continue
      }
      if (!x.jp.includes(c)) errors.push(`${c}: ex "${x.jp}" không chứa chữ ${c}`)
      const rest = x.jp.replace(FURI, '')
      if (/[{}|]/.test(rest)) errors.push(`${c}: furigana sai dạng trong "${x.jp}"`)
      if (/\p{Script=Han}/u.test(rest.replace(/々/g, ''))) errors.push(`${c}: còn chữ Hán chưa có furigana trong "${x.jp}"`)
      for (const m of x.jp.matchAll(FURI)) if (!/^[\p{Script=Hiragana}ー]+$/u.test(m[2])) errors.push(`${c}: furigana phải là hiragana trong "${x.jp}"`)
    }
  }
  return errors
}

if (process.argv[1].endsWith('check-kanji.mjs')) {
  const groups = process.argv[2] ? [Number(process.argv[2])] : [1, 2, 3, 4]
  let bad = 0
  for (const n of groups) {
    const errs = checkGroup(n)
    bad += errs.length
    console.log(`Nhóm ${n}: ${errs.length ? `${errs.length} lỗi` : 'OK'}`)
    for (const e of errs.slice(0, 40)) console.log('  -', e)
  }
  if (!Object.keys(kd).length) bad++
  process.exit(bad ? 1 : 0)
}
