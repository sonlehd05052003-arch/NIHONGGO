// Gộp thông tin gọn của các video Luyện nói (src/data/speaking/<id>.json) vào src/data/speaking/index.json
// Dùng: node scripts/speaking/build-index.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = join(import.meta.dirname, '../../src/data/speaking')
const LV = { N5: 0, N4: 1, N3: 2, N2: 3 }
const list = readdirSync(dir)
  .filter((f) => f.endsWith('.json') && f !== 'index.json')
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
  .map((v) => ({
    id: v.id,
    title: v.title,
    level: v.level,
    topics: v.topics,
    duration: v.duration,
    count: v.conversations.length,
    lines: v.conversations.reduce((n, c) => n + c.lines.length, 0),
    convs: v.conversations.map((c) => c.title),
  }))
  .sort((a, b) => LV[a.level] - LV[b.level] || b.count - a.count)
writeFileSync(join(dir, 'index.json'), JSON.stringify(list, null, 1) + '\n')
console.log(`index.json: ${list.length} video, ${list.reduce((n, v) => n + v.count, 0)} hội thoại`)
