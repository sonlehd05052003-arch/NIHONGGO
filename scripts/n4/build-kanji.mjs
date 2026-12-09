// Gộp dữ liệu chữ Hán khoá N4 → src/data/courses/n4/kanji.json (tải lười)
//  - Âm On/Kun, số nét: scripts/n4/kanji/kanjidic.json (trích từ KANJIDIC — xem kanji/extract.mjs)
//  - Âm Hán Việt, nghĩa, mẹo nhớ, từ ví dụ thêm: scripts/n4/kanji/hv.json (tự soạn, quy cách kanji/SPEC.md)
// Chỉ gồm chữ MỚI so với khoá N5; trường `n5` = chữ nằm trong đề thi của cấp đang học (ở đây là N4).
// Chạy: node scripts/n4/build-kanji.mjs   (thêm --check để chỉ kiểm tra)
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { checkRuby } from '../check-grammar.mjs'

const kd = JSON.parse(readFileSync('scripts/n4/kanji/kanjidic.json', 'utf8'))
const words = JSON.parse(readFileSync('src/data/courses/n4/vocab.json', 'utf8'))
const lessons = JSON.parse(readFileSync('src/data/courses/n4/lessons.json', 'utf8'))
const HV_FILE = 'scripts/n4/kanji/hv.json'
const hv = existsSync(HV_FILE) ? JSON.parse(readFileSync(HV_FILE, 'utf8')) : {}

const errors = []
for (const c of Object.keys(hv)) if (!kd[c]) errors.push(`${c}: thừa (không phải chữ mới của từ vựng N4)`)
for (const c of Object.keys(kd)) {
  const e = hv[c]
  if (!e) { errors.push(`${c}: thiếu`); continue }
  if (typeof e.hv !== 'string' || !e.hv.trim()) errors.push(`${c}: thiếu hv`)
  else if (e.hv !== '—' && e.hv !== e.hv.toUpperCase()) errors.push(`${c}: hv phải viết hoa ("${e.hv}")`)
  if (typeof e.vi !== 'string' || !e.vi.trim()) errors.push(`${c}: thiếu vi`)
  else if (e.vi.length > 40) errors.push(`${c}: vi quá dài`)
  if (typeof e.tip !== 'string' || e.tip.length < 10) errors.push(`${c}: thiếu tip (mẹo nhớ)`)
  else if (e.tip.length > 180) errors.push(`${c}: tip quá dài (${e.tip.length})`)
  for (const [i, x] of (e.ex ?? []).entries()) {
    if (typeof x.jp !== 'string' || typeof x.vi !== 'string' || !x.vi.trim()) { errors.push(`${c}.ex[${i}]: sai dạng`); continue }
    checkRuby(`${c}.ex[${i}]`, x.jp, errors)
    if (!x.jp.includes(c)) errors.push(`${c}.ex[${i}]: từ ví dụ không chứa chữ ${c}`)
  }
}
if (errors.length) {
  console.error(`${errors.length} lỗi:\n` + errors.slice(0, 60).join('\n'))
  process.exit(1)
}
if (process.argv.includes('--check')) {
  console.log('Không có lỗi')
  process.exit(0)
}

const toKata = (s) => s.replace(/[ぁ-ゖ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60))
const kun = (r) => r.replace(/\.(.+)$/, '($1)')
const kunList = (rs) => {
  const main = rs.filter((r) => !r.includes('-'))
  return [...new Set((main.length ? main : rs).map(kun))].slice(0, 4)
}
// Bài đầu tiên (1..n) có từ chứa chữ này
const firstLesson = (c) => lessons.findIndex((l) => l.words.some((id) => words.find((w) => w.id === id)?.kanji.includes(c))) + 1

const list = Object.keys(kd)
  .map((c) => {
    const k = kd[c]
    const h = hv[c]
    const item = {
      c,
      hv: h.hv,
      vi: h.vi,
      on: k.on.map(toKata),
      kun: kunList(k.kun),
      strokes: k.strokes,
      lesson: firstLesson(c),
      words: words.filter((w) => w.kanji.includes(c)).map((w) => w.id),
    }
    if (k.n4) item.n5 = true
    item.tip = h.tip
    if (h.ex?.length) item.ex = h.ex
    return item
  })
  .sort((a, b) => a.lesson - b.lesson || Number(!!b.n5) - Number(!!a.n5))

writeFileSync('src/data/courses/n4/kanji.json', JSON.stringify(list) + '\n')
console.log(`Chữ Hán N4: ${list.length} chữ (${list.filter((k) => k.n5).length} chữ trong đề N4) → src/data/courses/n4/kanji.json`)
