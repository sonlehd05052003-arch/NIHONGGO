// Gộp các file scripts/content/part-*.json thành src/data/courses/<khoá>/content.json và kiểm tra lỗi.
// Chạy: node scripts/build-content.mjs   (khoá khác: COURSE=n4 node scripts/build-content.mjs)
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { checkLesson } from './check-grammar.mjs'
import { checkExtra } from './check-reading-extra.mjs'
import { checkPractice } from './check-practice.mjs'
import { UNIT_IDS, checkJlpt, loadJlpt } from './check-jlpt.mjs'

import { DATA_DIR, LESSONS_FILE, SRC_DIR } from './level.mjs'
const DIR = resolve(SRC_DIR, 'content')
const lessons = JSON.parse(readFileSync(LESSONS_FILE, 'utf8'))

const examples = {}
const readings = {}
for (const f of readdirSync(DIR).filter((f) => /^part-\d+\.json$/.test(f)).sort()) {
  const part = JSON.parse(readFileSync(resolve(DIR, f), 'utf8'))
  Object.assign(examples, part.examples)
  Object.assign(readings, part.readings)
}

const errors = []
const KANJI = /[一-鿿々]/
function checkRuby(where, s) {
  if (typeof s !== 'string' || !s.trim()) return errors.push(`${where}: rỗng`)
  const outside = s.replace(/\{[^|{}]+\|[^{}]+\}/g, '')
  if (/[{}|]/.test(outside)) errors.push(`${where}: furigana lỗi cú pháp → ${s}`)
  if (KANJI.test(outside)) errors.push(`${where}: kanji thiếu furigana → ${s}`)
  for (const m of s.matchAll(/\{[^|{}]+\|([^{}]+)\}/g))
    if (!/^[ぁ-ゟー]+$/.test(m[1])) errors.push(`${where}: furigana không phải hiragana "${m[1]}"`)
}

for (const l of lessons) {
  for (const id of l.words) {
    const e = examples[id]
    if (!e) { errors.push(`${l.id} ${id}: thiếu câu ví dụ`); continue }
    checkRuby(`${id}.jp`, e.jp)
    if (!e.vi?.trim()) errors.push(`${id}: thiếu bản dịch`)
    if (!e.tip?.trim()) errors.push(`${id}: thiếu mẹo nhớ`)
  }
  const r = readings[l.id]
  if (!r) { errors.push(`${l.id}: thiếu bài đọc`); continue }
  checkRuby(`${l.id}.title`, r.title)
  r.lines?.forEach((x, i) => { checkRuby(`${l.id}.line${i}`, x.jp); if (!x.vi?.trim()) errors.push(`${l.id}.line${i}: thiếu dịch`) })
  if (!(r.lines?.length >= 3)) errors.push(`${l.id}: bài đọc quá ngắn`)
  r.questions?.forEach((q, i) => {
    if (!(q.options?.length >= 2) || !(q.answer >= 0 && q.answer < q.options.length)) errors.push(`${l.id}.q${i}: đáp án sai chỉ số`)
  })
}

// Ngữ pháp & bài tập viết câu: scripts/grammar/part-*.json
const GDIR = resolve(SRC_DIR, 'grammar')
const grammar = {}
for (const f of readdirSync(GDIR).filter((f) => /^part-\d+\.json$/.test(f)).sort())
  Object.assign(grammar, JSON.parse(readFileSync(resolve(GDIR, f), 'utf8')))
for (const l of lessons) {
  if (!grammar[l.id]) errors.push(`${l.id}: thiếu ngữ pháp`)
  else checkLesson(l.id, grammar[l.id], errors)
}

// Từ mới trong đoạn văn + câu hỏi đọc hiểu tiếng Nhật: scripts/reading-extra/part-*.json
const XDIR = resolve(SRC_DIR, 'reading-extra')
const extra = {}
for (const f of readdirSync(XDIR).filter((f) => /^part-\d+\.json$/.test(f)).sort())
  Object.assign(extra, JSON.parse(readFileSync(resolve(XDIR, f), 'utf8')))
for (const l of lessons) {
  const r = readings[l.id]
  const x = extra[l.id]
  if (!r) continue
  if (!x) { errors.push(`${l.id}: thiếu từ mới / câu hỏi tiếng Nhật`); continue }
  checkExtra(l.id, x, r, errors)
  readings[l.id] = {
    ...r,
    glossary: x.glossary,
    questions: r.questions.map((q, i) => ({ ...q, jp: x.questions?.[i]?.jp, optionsJp: x.questions?.[i]?.options })),
  }
}

// Luyện viết mở rộng (câu 3 mức, điền trợ từ, viết đoạn văn): <nguồn khoá>/practice/part-*.json
// Khoá chưa có thư mục practice thì bỏ qua (bài vẫn có Viết câu từ phần ngữ pháp)
const PDIR = resolve(SRC_DIR, 'practice')
const practice = {}
if (existsSync(PDIR)) {
  for (const f of readdirSync(PDIR).filter((f) => /^part-\d+\.json$/.test(f)).sort())
    Object.assign(practice, JSON.parse(readFileSync(resolve(PDIR, f), 'utf8')))
  for (const l of lessons) {
    if (!practice[l.id]) errors.push(`${l.id}: thiếu luyện viết mở rộng`)
    else checkPractice(l.id, practice[l.id], errors)
  }
}

// Chỉ giữ dữ liệu của từ/bài có thật
const ids = new Set(lessons.flatMap((l) => l.words))
const out = {
  examples: Object.fromEntries(Object.entries(examples).filter(([k]) => ids.has(k))),
  readings: Object.fromEntries(lessons.filter((l) => readings[l.id]).map((l) => [l.id, readings[l.id]])),
  grammar: Object.fromEntries(lessons.filter((l) => grammar[l.id]).map((l) => [l.id, grammar[l.id]])),
  practice: Object.fromEntries(lessons.filter((l) => practice[l.id]).map((l) => [l.id, practice[l.id]])),
}
writeFileSync(resolve(DATA_DIR, 'content.json'), JSON.stringify(out) + '\n')

// Ngân hàng câu hỏi dạng đề JLPT N5: scripts/jlpt/*.json → src/data/courses/n5/jlpt.json (tải riêng khi làm bài kiểm tra)
const jlpt = loadJlpt()
checkJlpt(jlpt, errors)
for (const l of lessons) if (!jlpt.lessons[l.id]) errors.push(`${l.id}: thiếu ngân hàng câu hỏi JLPT`)
for (const u of UNIT_IDS) if (!jlpt.units[u]) errors.push(`${u}: thiếu bài văn JLPT của chủ đề`)
writeFileSync(resolve(DATA_DIR, 'jlpt.json'), JSON.stringify(jlpt) + '\n')
console.log(
  `Câu ví dụ: ${Object.keys(out.examples).length}/${ids.size} · Bài đọc: ${Object.keys(out.readings).length}/${lessons.length}` +
    ` · Ngữ pháp: ${Object.keys(out.grammar).length}/${lessons.length}` +
    ` · Luyện viết: ${Object.keys(out.practice).length}/${lessons.length}` +
    ` · Đề JLPT: ${Object.keys(jlpt.lessons).length}/${lessons.length} bài, ${Object.keys(jlpt.units).length}/${UNIT_IDS.length} chủ đề`,
)
if (errors.length) {
  console.log(`\n${errors.length} lỗi:`)
  console.log(errors.slice(0, 80).join('\n'))
  process.exitCode = 1
}
