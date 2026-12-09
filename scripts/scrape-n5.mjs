// Trích xuất bộ từ vựng N5 từ riki.edu.vn thành src/data/courses/n5/vocab.json
// Chạy: node scripts/scrape-n5.mjs [đường-dẫn-html-đã-tải]  (bỏ trống để tự tải)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { romaji } from './romaji.mjs'

const URL = 'https://riki.edu.vn/goc-chia-se/tu-vung-n5/'
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/courses/n5/vocab.json')

const CATEGORIES = ['Danh từ', 'Động từ', 'Tính từ い', 'Tính từ な', 'Từ khác']

const html = process.argv[2]
  ? readFileSync(process.argv[2], 'utf8')
  : await (await fetch(URL, { headers: { 'User-Agent': 'Mozilla/5.0' } })).text()

const decode = (s) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;| /g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()

// ---------- parse ----------
const tables = html.split('<table>').slice(1).map((t) => t.split('</table>')[0])
if (tables.length < CATEGORIES.length) throw new Error(`Chỉ tìm thấy ${tables.length} bảng`)

// Sửa nghĩa nguồn chưa đủ (giữ lại khi chạy lại script)
const MEANING_FIX = {
  '背|せ': 'chiều cao (vóc dáng), lưng', // 背が高い = cao; "cái lưng" thường nói 背中
}

const words = []
const seen = new Set()
tables.slice(0, CATEGORIES.length).forEach((table, ti) => {
  const rows = table.match(/<tr>[\s\S]*?<\/tr>/g) ?? []
  for (const row of rows) {
    const cells = (row.match(/<td[^>]*>[\s\S]*?<\/td>/g) ?? []).map(decode)
    if (cells.length < 3) continue
    let [kanji, kana, meaning] = cells
    if (/^kanji$/i.test(kanji) || /^hiragana$/i.test(kana)) continue
    if (!kana && !kanji) continue
    if (!kana) kana = kanji
    kana = kana.replace(/\s*[,、，/／]\s*/g, '、')
    meaning = meaning.replace(/（/g, '(').replace(/）/g, ')').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s*\(/g, ' (').trim()
    meaning = meaning.charAt(0).toLowerCase() === meaning.charAt(0) ? meaning : meaning.charAt(0).toLowerCase() + meaning.slice(1)
    meaning = MEANING_FIX[`${kanji}|${kana}`] ?? meaning
    const key = `${kanji}|${kana}|${ti}`
    if (seen.has(key)) continue
    seen.add(key)
    words.push({
      id: `n5-${words.length + 1}`,
      kanji,
      kana,
      romaji: kana.split('、').map(romaji).join(', '),
      meaningVi: meaning,
      level: 'N5',
      category: CATEGORIES[ti],
    })
  }
})

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, JSON.stringify(words, null, 0).replace(/},{/g, '},\n{') + '\n')
const byCat = Object.fromEntries(CATEGORIES.map((c) => [c, words.filter((w) => w.category === c).length]))
console.log(`Đã ghi ${words.length} từ vào ${OUT}`, byCat)
