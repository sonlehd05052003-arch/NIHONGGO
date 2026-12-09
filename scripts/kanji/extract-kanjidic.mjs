// Trích phần cần dùng (402 chữ trong từ vựng + chữ N5) từ bộ kanji-data
// (https://github.com/davidluzgouveia/kanji-data, MIT; dữ liệu gốc KANJIDIC © EDRDG, CC BY-SA 4.0).
// Chạy: node scripts/kanji/extract-kanjidic.mjs <đường-dẫn-kanji.json>
import { readFileSync, writeFileSync } from 'node:fs'

const src = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const words = JSON.parse(readFileSync('src/data/courses/n5/vocab.json', 'utf8'))
const chars = new Set()
for (const w of words) for (const c of w.kanji) if (/\p{Script=Han}/u.test(c) && c !== '々') chars.add(c)
for (const [c, k] of Object.entries(src)) if (k.jlpt_new === 5) chars.add(c)

const out = {}
for (const c of [...chars].sort()) {
  const k = src[c]
  if (!k) throw new Error(`Thiếu dữ liệu cho ${c}`)
  out[c] = { strokes: k.strokes, n5: k.jlpt_new === 5, on: k.readings_on, kun: k.readings_kun, en: k.meanings.slice(0, 3) }
}
writeFileSync('scripts/kanji/kanjidic.json', JSON.stringify(out, null, 0).replace(/\},"/g, '},\n"') + '\n')
console.log(`Đã ghi ${Object.keys(out).length} chữ`)
