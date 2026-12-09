// Dựng src/data/courses/n4/{vocab,lessons}.json từ scripts/n4/lessons-src.mjs.
// Từ đã có giữ nguyên id (không mất tiến độ học); từ mới lấy từ riki-vocab.json, id tiếp theo n4-<số>.
// Chạy: node scripts/n4/build-vocab.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ROOT } from '../level.mjs'
import { LESSONS, UNUSED } from './lessons-src.mjs'

const DATA = resolve(ROOT, 'src/data/courses/n4')
const vocab = JSON.parse(readFileSync(resolve(DATA, 'vocab.json'), 'utf8'))
const riki = JSON.parse(readFileSync(resolve(ROOT, 'scripts/n4/riki-vocab.json'), 'utf8'))
const keyOf = (w) => w.kanji || w.kana
const byKey = new Map(vocab.map((w) => [keyOf(w), w]))
const rikiByKey = new Map(riki.map((w) => [keyOf(w), w]))
let next = Math.max(...vocab.map((w) => +w.id.split('-')[1])) + 1

const errors = []
const used = new Set()
const lessons = LESSONS.map(([unit, title, keys], i) => {
  const words = keys.map((k) => {
    if (used.has(k)) errors.push(`"${k}" lặp ở nhiều bài`)
    used.add(k)
    let w = byKey.get(k)
    if (!w) {
      const r = rikiByKey.get(k)
      if (!r) { errors.push(`N4L${i + 1}: không có từ "${k}"`); return null }
      w = { id: `n4-${next++}`, kanji: r.kanji, kana: r.kana, romaji: r.romaji, meaningVi: r.meaningVi, level: 'N4', category: r.category }
      vocab.push(w)
      byKey.set(k, w)
    }
    return w.id
  })
  return { id: `N4L${i + 1}`, unit, title, words }
})
// riki ghi 予約する / 必要な… trong khi khoá có sẵn 予約 / 必要 → coi là đã có
const base = (k) => k.replace(/(な|する)$/, '')
const left = riki.map(keyOf).filter((k) => !used.has(k) && !UNUSED.includes(k) && !byKey.has(base(k)))
if (left.length) errors.push(`Từ riki chưa xếp bài: ${left.join(' ')}`)
const orphan = vocab.filter((w) => !used.has(keyOf(w))).map(keyOf)
if (orphan.length) errors.push(`Từ trong vocab không thuộc bài nào: ${orphan.join(' ')}`)
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }

writeFileSync(resolve(DATA, 'vocab.json'), JSON.stringify(vocab, null, 0).replace(/},{/g, '},\n{') + '\n')
writeFileSync(resolve(DATA, 'lessons.json'), JSON.stringify(lessons, null, 1) + '\n')
console.log(`${vocab.length} từ, ${lessons.length} bài, ${new Set(lessons.map((l) => l.unit)).size} chương`)
