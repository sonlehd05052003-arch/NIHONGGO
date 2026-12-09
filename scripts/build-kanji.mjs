// Gộp dữ liệu chữ Hán → src/data/courses/n5/kanji.json (tải lười ở tab Kanji)
//  - Âm On/Kun, số nét: scripts/kanji/kanjidic.json (trích từ kanji-data / KANJIDIC — xem extract-kanjidic.mjs)
//  - Âm Hán Việt, nghĩa, mẹo nhớ, từ ví dụ thêm: scripts/kanji/hv-*.json (tự soạn, quy cách SPEC.md)
// Chạy: node scripts/build-kanji.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { checkGroup } from './kanji/check-kanji.mjs'
import { kanjiOrder } from './kanji/worklist.mjs'

const errors = [1, 2, 3, 4].flatMap((n) => checkGroup(n).map((e) => `hv-${n}: ${e}`))
if (errors.length) {
  console.error(errors.slice(0, 30).join('\n'))
  process.exit(1)
}

const kd = JSON.parse(readFileSync('scripts/kanji/kanjidic.json', 'utf8'))
const words = JSON.parse(readFileSync('src/data/courses/n5/vocab.json', 'utf8'))
const hv = Object.assign({}, ...[1, 2, 3, 4].map((n) => JSON.parse(readFileSync(`scripts/kanji/hv-${n}.json`, 'utf8'))))
const first = kanjiOrder()

const toKata = (s) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
// KANJIDIC: "ひと.つ" = gốc ひと + okurigana つ; "-" là tiền/hậu tố → hiển thị "ひと(つ)"
const kun = (r) => r.replace(/\.(.+)$/, '($1)')
// Bỏ dạng tiền/hậu tố ("-だか") cho gọn, giữ tối đa 4 cách đọc
const kunList = (rs) => {
  const main = rs.filter((r) => !r.includes('-'))
  return [...new Set((main.length ? main : rs).map(kun))].slice(0, 4)
}

const list = Object.keys(first)
  .sort((a, b) => first[a] - first[b] || Number(kd[b].n5) - Number(kd[a].n5))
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
      lesson: first[c],
      words: words.filter((w) => w.kanji.includes(c)).map((w) => w.id),
    }
    if (k.n5) item.n5 = true
    if (h.tip) item.tip = h.tip
    if (h.ex?.length) item.ex = h.ex
    return item
  })

writeFileSync('src/data/courses/n5/kanji.json', JSON.stringify(list) + '\n')
console.log(`Chữ Hán: ${list.length} chữ (${list.filter((k) => k.n5).length} chữ N5) → src/data/courses/n5/kanji.json`)
