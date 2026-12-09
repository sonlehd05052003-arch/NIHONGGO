// Trích dữ liệu KANJIDIC cho các chữ Hán MỚI trong từ vựng khoá N4 (chữ đã có ở khoá N5 thì bỏ qua)
// từ bộ kanji-data (https://github.com/davidluzgouveia/kanji-data, MIT; dữ liệu gốc KANJIDIC © EDRDG, CC BY-SA 4.0).
// Chạy: node scripts/n4/kanji/extract.mjs <đường-dẫn-kanji.json>
import { readFileSync, writeFileSync } from 'node:fs'

const src = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const words = JSON.parse(readFileSync('src/data/courses/n4/vocab.json', 'utf8'))
const n5Chars = new Set(JSON.parse(readFileSync('src/data/courses/n5/kanji.json', 'utf8')).map((k) => k.c))
const chars = new Set()
for (const w of words) for (const c of w.kanji) if (/\p{Script=Han}/u.test(c) && c !== '々' && !n5Chars.has(c)) chars.add(c)

const out = {}
for (const c of [...chars].sort()) {
  const k = src[c]
  if (!k) throw new Error(`Thiếu dữ liệu cho ${c}`)
  out[c] = { strokes: k.strokes, n4: k.jlpt_new === 4, jlpt: k.jlpt_new, on: k.readings_on, kun: k.readings_kun, en: k.meanings.slice(0, 3) }
}
writeFileSync('scripts/n4/kanji/kanjidic.json', JSON.stringify(out, null, 0).replace(/\},"/g, '},\n"') + '\n')
console.log(`Đã ghi ${Object.keys(out).length} chữ (${Object.values(out).filter((k) => k.n4).length} chữ N4)`)
