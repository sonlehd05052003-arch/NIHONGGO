// Khoá đang xử lý cho các script nội dung: mặc định n5, đặt COURSE (hoặc LEVEL) để làm khoá khác.
//   COURSE=n4 node scripts/build-content.mjs
// Thêm khoá mới: thêm một dòng vào SOURCES (thư mục nguồn nội dung) và tạo src/data/courses/<id>/.
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Thư mục nguồn nội dung (content, grammar, jlpt, reading-extra…) của từng khoá */
const SOURCES = { n5: 'scripts', n4: 'scripts/n4' }

export const LEVEL = (process.env.COURSE ?? process.env.LEVEL ?? 'n5').toLowerCase()
if (!(LEVEL in SOURCES)) throw new Error(`Khoá không hợp lệ: ${LEVEL} (có: ${Object.keys(SOURCES).join(', ')})`)

/** Thư mục dữ liệu app của khoá này */
export const DATA_DIR = resolve(ROOT, 'src/data/courses', LEVEL)
export const SRC_DIR = resolve(ROOT, SOURCES[LEVEL])
export const LESSONS_FILE = resolve(DATA_DIR, 'lessons.json')
export const VOCAB_FILE = resolve(DATA_DIR, 'vocab.json')
