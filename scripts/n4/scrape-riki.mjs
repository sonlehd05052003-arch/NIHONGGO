// Lấy bộ từ vựng N4 từ riki.edu.vn thành scripts/n4/riki-vocab.json (nguồn thô, chưa chia bài).
// Bỏ các từ đã có trong khoá N5. Chạy: node scripts/n4/scrape-riki.mjs [html-đã-tải]
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ROOT } from '../level.mjs'
import { romaji } from '../romaji.mjs'

const URL = 'https://riki.edu.vn/goc-chia-se/tu-vung-n4/'
const OUT = resolve(ROOT, 'scripts/n4/riki-vocab.json')
const CATEGORIES = ['Danh từ', 'Động từ', 'Tính từ い', 'Tính từ な', 'Từ khác']

const html = process.argv[2]
  ? readFileSync(process.argv[2], 'utf8')
  : await (await fetch(URL, { headers: { 'User-Agent': 'Mozilla/5.0' } })).text()

const decode = (s) =>
  s.replace(/<[^>]+>/g, '').replace(/&nbsp;| /g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()

// Sửa chỗ nguồn ghi chưa chuẩn: khoá = kanji (hoặc kana nếu không có kanji) như trên riki
const FIX = {
  '驚く': { kana: 'おどろく' },
  '掛ける': { kana: 'かける', meaningVi: 'khoá (cửa), treo' },
  '気がつく / 気づく': { kanji: '気がつく', kana: 'きがつく' },
  '用意する/準備する/支度する': { kanji: '用意する', kana: 'よういする' },
  '普通（電車）': { kanji: '普通', kana: 'ふつう', meaningVi: 'tàu thường (dừng mọi ga), bình thường' },
  '急行（電車）': { kanji: '急行', kana: 'きゅうこう' },
  '特急（電車）': { kanji: '特急', kana: 'とっきゅう' },
  '（朝）寝坊する': { kanji: '寝坊する', kana: 'ねぼうする' },
  'わしょく': { kanji: '和食' },
  'やきゅう': { kanji: '野球' },
  'たっきゅう': { kanji: '卓球' },
  '玉ねぎ': { meaningVi: 'hành tây' },
  '泊まる': { meaningVi: 'trọ lại, nghỉ lại (qua đêm)' },
  '焼く': { meaningVi: 'nướng' },
  '運動会': { meaningVi: 'hội thao (ở trường)' },
  '課長': { meaningVi: 'trưởng ban, trưởng nhóm' },
  '生産する': { meaningVi: 'sản xuất' },
  '競争する': { meaningVi: 'cạnh tranh, thi đua' },
  '質問する': { meaningVi: 'hỏi, đặt câu hỏi' },
  '計画する': { meaningVi: 'lên kế hoạch' },
  '楽しむ': { meaningVi: 'tận hưởng, vui thú' },
  '捕まる': { meaningVi: 'bị bắt; bám, nắm vào' },
  '付き合う': { meaningVi: 'hẹn hò; giao du, đi cùng' },
  '務める': { meaningVi: 'đảm nhiệm (vai trò)' },
  '倒れる': { meaningVi: 'đổ, ngã' },
  '気持ちがいい': { meaningVi: 'dễ chịu, sảng khoái' },
  '育てる': { meaningVi: 'nuôi, nuôi dạy, trồng' },
  '親': { meaningVi: 'bố mẹ' },
}
// Bỏ hẳn: trùng nghĩa với từ khác hoặc đã có ở dạng khác
const SKIP = new Set(['都合が悪い', '黒い', '黒色', '白色', '赤色', '青色'])

// So trùng N5 sau khi bỏ đuôi な / する và phần trong ngoặc
const norm = (s) => s.replace(/（[^）]*）|\([^)]*\)/g, '').replace(/(な|する)$/, '').trim()
const n5 = JSON.parse(readFileSync(resolve(ROOT, 'src/data/courses/n5/vocab.json'), 'utf8'))
const n5Keys = new Set(n5.flatMap((w) => [w.kanji, ...w.kana.split('、')].filter(Boolean).map(norm)))
// Từ N5 viết bằng kana (vd. いろいろ) → so cả với kana của từ N4
const n5KanaOnly = new Set(n5.filter((w) => !w.kanji).flatMap((w) => w.kana.split('、').map(norm)))

const tables = html.split(/<table[^>]*>/).slice(1).map((t) => t.split('</table>')[0])
if (tables.length < CATEGORIES.length) throw new Error(`Chỉ tìm thấy ${tables.length} bảng`)

const words = []
let dup = 0
tables.slice(0, CATEGORIES.length).forEach((table, ti) => {
  for (const row of table.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) ?? []) {
    const cells = (row.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/g) ?? []).map(decode)
    if (cells.length < 3) continue
    let [kana, kanji, meaning] = cells // riki N4: Hiragana | Kanji | Nghĩa
    if (/^hiragana$/i.test(kana)) continue
    if (/^[–—-]$/.test(kanji)) kanji = ''
    if (!kana) continue
    const key = kanji || kana
    if (SKIP.has(key)) continue
    meaning = meaning.replace(/（/g, '(').replace(/）/g, ')').replace(/\(\s+/g, '(').replace(/\s*\(/g, ' (').trim()
    meaning = meaning.charAt(0).toLowerCase() + meaning.slice(1)
    ;({ kanji = kanji, kana = kana, meaningVi: meaning = meaning } = FIX[key] ?? {})
    kana = kana.replace(/\s*[,、，/／]\s*/g, '、')
    const kanas = kana.split('、').map(norm)
    if ((kanji && n5Keys.has(norm(kanji))) || (!kanji && kanas.some((k) => n5Keys.has(k))) || kanas.some((k) => n5KanaOnly.has(k))) { dup++; continue }
    words.push({ kanji, kana, romaji: kana.split('、').map(romaji).join(', '), meaningVi: meaning, category: CATEGORIES[ti] })
  }
})
writeFileSync(OUT, JSON.stringify(words, null, 0).replace(/},{/g, '},\n{') + '\n')
console.log(`Đã ghi ${words.length} từ (bỏ ${dup} từ trùng N5) vào ${OUT}`)
