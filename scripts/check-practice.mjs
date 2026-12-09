// Kiểm tra nội dung luyện viết mở rộng: node scripts/check-practice.mjs [scripts/practice/part-1.json ...]
// Không truyền file → kiểm tra tất cả scripts/practice/part-*.json. Quy cách: scripts/practice/SPEC.md
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkRuby } from './check-grammar.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIR = resolve(ROOT, 'scripts/practice')
const LESSON_IDS = JSON.parse(readFileSync(resolve(ROOT, 'src/data/lessons.json'), 'utf8')).map((l) => l.id)

const PARTICLES = new Set(
  'は が を に で へ と も の から まで や か ね よ より には では へは とは にも でも からも までに'.split(' '),
)
const plain = (s) => s.replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1')
const kana = (s) => s.replace(/\{[^|{}]+\|([^{}]+)\}/g, '$1')
const toHira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

function checkSentences(id, list, errors) {
  if (!Array.isArray(list) || list.length < 10) return errors.push(`${id}.sentences: cần 10 câu (đang ${list?.length ?? 0})`)
  const lv = [1, 2, 3].map((l) => list.filter((s) => s.level === l).length)
  if (lv[0] < 3 || lv[1] < 3 || lv[2] < 3) errors.push(`${id}.sentences: cần đủ 3 mức (đang ${lv.join('/')})`)
  const jv = list.filter((e) => e.dir === 'jv').length
  const vj = list.filter((e) => e.dir === 'vj').length
  if (jv < 4 || vj < 4) errors.push(`${id}.sentences: cần ~5 jv + 5 vj (đang ${jv}/${vj})`)
  const seen = new Set()
  list.forEach((e, j) => {
    const w = `${id}.sentences[${j}]`
    if (![1, 2, 3].includes(e.level)) errors.push(`${w}: level phải là 1, 2 hoặc 3`)
    if (e.dir !== 'jv' && e.dir !== 'vj') errors.push(`${w}: dir phải là "jv" hoặc "vj"`)
    checkRuby(`${w}.jp`, e.jp, errors)
    if (!e.vi?.trim()) errors.push(`${w}: thiếu vi`)
    if (seen.has(e.jp)) errors.push(`${w}: trùng câu`)
    seen.add(e.jp)
    for (const a of e.acceptJp ?? [])
      if (typeof a !== 'string' || /[{}|[\]]/.test(a)) errors.push(`${w}: acceptJp là chữ thường, không có furigana`)
    if (e.dir === 'jv' && !(e.acceptVi?.length >= 2)) errors.push(`${w}: Nhật→Việt cần ≥2 cách dịch khác trong acceptVi`)
    if (e.dir === 'vj' && !e.hint?.trim()) errors.push(`${w}: Việt→Nhật cần hint`)
  })
}

function checkParticles(id, list, errors) {
  if (!Array.isArray(list) || list.length < 6) return errors.push(`${id}.particles: cần 8 câu (đang ${list?.length ?? 0})`)
  list.forEach((p, j) => {
    const w = `${id}.particles[${j}]`
    if (typeof p.jp !== 'string') return errors.push(`${w}: thiếu jp`)
    const blanks = [...p.jp.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1])
    if (blanks.length < 1 || blanks.length > 2) errors.push(`${w}: cần 1–2 chỗ trống [..] (đang ${blanks.length})`)
    // Chỗ trống không được nằm trong {}
    if (/\{[^}]*\[/.test(p.jp)) errors.push(`${w}: chỗ trống nằm trong cặp furigana {}`)
    checkRuby(`${w}.jp`, p.jp.replace(/\[([^\]]+)\]/g, '$1'), errors)
    if (!Array.isArray(p.options) || p.options.length < 3 || p.options.length > 4)
      errors.push(`${w}: options cần 3–4 lựa chọn`)
    else {
      if (new Set(p.options).size !== p.options.length) errors.push(`${w}: options bị trùng`)
      for (const o of p.options) if (!PARTICLES.has(o)) errors.push(`${w}: "${o}" không phải trợ từ hợp lệ`)
      for (const b of blanks) if (!p.options.includes(b)) errors.push(`${w}: đáp án "${b}" không có trong options`)
    }
    if (!p.vi?.trim()) errors.push(`${w}: thiếu vi`)
    if (!p.explain?.trim()) errors.push(`${w}: thiếu explain`)
  })
}

/** Giống cách app chấm: tìm chuỗi trong bài viết (đã đổi katakana → hiragana) */
const passes = (text, c) => {
  const t = toHira(text)
  const has = (x) => t.includes(toHira(x))
  return (c.any ? c.any.some(has) : true) && (c.all ? c.all.every(has) : true)
}

function checkComposition(id, c, n, errors) {
  const w = `${id}.composition`
  if (!c) return errors.push(`${w}: thiếu`)
  for (const k of ['topic', 'task']) if (!c[k]?.trim()) errors.push(`${w}: thiếu ${k}`)
  const min = n <= 8 ? 3 : n <= 24 ? 4 : 5
  if (c.minSentences !== min) errors.push(`${w}: minSentences phải là ${min}`)
  if (!(c.frame?.length >= 3)) errors.push(`${w}: frame cần 3–5 dòng`)
  if (!(c.checks?.length >= 2 && c.checks.length <= 4)) errors.push(`${w}: checks cần 2–4 tiêu chí`)
  if (!(c.model?.length >= min)) errors.push(`${w}: model cần ít nhất ${min} câu`)
  c.model?.forEach((m, j) => {
    checkRuby(`${w}.model[${j}]`, m.jp, errors)
    if (!m.vi?.trim()) errors.push(`${w}.model[${j}]: thiếu vi`)
  })
  const text = (c.model ?? []).map((m) => plain(m.jp) + kana(m.jp)).join('')
  c.checks?.forEach((ch, j) => {
    if (!ch.label?.trim()) errors.push(`${w}.checks[${j}]: thiếu label`)
    if (!ch.any && !ch.all) errors.push(`${w}.checks[${j}]: cần any hoặc all`)
    for (const x of [...(ch.any ?? []), ...(ch.all ?? [])])
      if (typeof x !== 'string' || !x || /[{}|]/.test(x)) errors.push(`${w}.checks[${j}]: chuỗi không hợp lệ "${x}"`)
    if (!passes(text, ch)) errors.push(`${w}.checks[${j}]: bài mẫu không thoả tiêu chí "${ch.label}"`)
  })
}

export function checkPractice(id, p, errors) {
  const n = LESSON_IDS.indexOf(id) + 1
  if (!n) return errors.push(`${id}: không có trong lessons.json`)
  checkSentences(id, p.sentences, errors)
  checkParticles(id, p.particles, errors)
  checkComposition(id, p.composition, n, errors)
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const files = process.argv.slice(2).length
    ? process.argv.slice(2).map((f) => resolve(ROOT, f))
    : readdirSync(DIR)
        .filter((f) => /^part-\d+\.json$/.test(f))
        .map((f) => resolve(DIR, f))
  const errors = []
  let n = 0
  for (const f of files) {
    let data
    try {
      data = JSON.parse(readFileSync(f, 'utf8'))
    } catch (e) {
      errors.push(`${f}: JSON lỗi — ${e.message}`)
      continue
    }
    for (const [id, p] of Object.entries(data)) {
      checkPractice(id, p, errors)
      n++
    }
  }
  console.log(`Đã kiểm tra ${n} bài.`)
  if (errors.length) {
    console.log(`${errors.length} lỗi:\n` + errors.slice(0, 100).join('\n'))
    process.exitCode = 1
  } else console.log('Không có lỗi.')
}
