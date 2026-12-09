// Sinh danh sách chữ cần viết âm Hán Việt / nghĩa (chia nhóm cho người soạn)
import { readFileSync, writeFileSync } from 'node:fs'
export const EXTRA_LESSON = { 円: 38, 高: 43 } // chữ N5 chưa có trong từ vựng → gắn vào bài (số thứ tự 1..48)
const kd = JSON.parse(readFileSync('scripts/kanji/kanjidic.json', 'utf8'))
const words = JSON.parse(readFileSync('src/data/courses/n5/vocab.json', 'utf8'))
const lessons = JSON.parse(readFileSync('src/data/courses/n5/lessons.json', 'utf8'))
export function kanjiOrder() {
  const first = {}
  lessons.forEach((l, i) => l.words.forEach((id) => {
    const w = words.find((x) => x.id === id)
    for (const c of w?.kanji ?? '') if (kd[c] && !(c in first)) first[c] = i + 1
  }))
  for (const [c, n] of Object.entries(EXTRA_LESSON)) first[c] ??= n
  return first
}
if (process.argv[1].endsWith('worklist.mjs')) {
  const first = kanjiOrder()
  const items = Object.keys(first).sort((a, b) => first[a] - first[b]).map((c) => ({
    c, lesson: first[c], n5: kd[c].n5, en: kd[c].en.join('; '),
    words: words.filter((w) => w.kanji.includes(c)).map((w) => `${w.kanji}（${w.kana}）${w.meaningVi}`).slice(0, 5),
  }))
  const n = 4, size = Math.ceil(items.length / n)
  for (let i = 0; i < n; i++) writeFileSync(`scripts/kanji/work-${i + 1}.json`, JSON.stringify(items.slice(i * size, (i + 1) * size), null, 1))
  console.log(items.length, 'chữ, mỗi nhóm', size)
}
