// Tạo ảnh minh hoạ AI miễn phí cho từ vựng (N5, N4…), cùng một phong cách.
// Mặc định dùng Pollinations.ai (không cần tài khoản, ~47 giây/ảnh → 604 từ mất ~8 tiếng).
//
// Muốn ảnh đẹp hơn: dùng Cloudflare Workers AI (FLUX.1 schnell, gói Free không cần thẻ), thêm vào .env.local:
//   CF_ACCOUNT_ID=...   (Cloudflare dashboard → Account home → ⋯ cạnh tên tài khoản → Copy account ID)
//   CF_API_TOKEN=...    (My Profile → API Tokens → Create Token → mẫu "Workers AI")
//
// Chạy:  node --env-file=.env.local scripts/gen-ai-images.mjs [tuỳ chọn]
//   --course n4        khoá cần vẽ (mặc định n5)
//   --only n5-1,n5-2   chỉ làm các từ này
//   --limit 10         chỉ vẽ tối đa 10 ảnh (để thử)
//   --force            vẽ lại kể cả ảnh đã có
//   --seed 2           đổi seed (dùng cùng --only để vẽ lại ảnh chưa ưng)
//
// Mô tả cảnh cho từng từ: scripts/image-prompts.json  { id: "mô tả tiếng Anh" } — sửa tay được;
// sửa mô tả từ nào thì chạy lại, script tự vẽ lại đúng từ đó.
// Ảnh: public/words/<id>.webp (đã thu nhỏ, nén). Danh sách cho app: src/data/word-images.json { id: mã phiên bản }.
//
// Gói Free có hạn mức mỗi ngày (10.000 neuron ≈ 150 ảnh). Hết hạn mức script tự dừng;
// hôm sau chạy lại lệnh cũ là làm tiếp các từ còn thiếu.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// --course n4  → vẽ cho khoá N4 (mặc định n5). Ảnh mọi khoá dùng chung public/words và word-images.json (mã từ n5-…, n4-… không trùng)
const COURSE = (() => {
  const i = process.argv.indexOf('--course')
  return i >= 0 ? process.argv[i + 1] : 'n5'
})()
const WORDS = JSON.parse(readFileSync(resolve(ROOT, `src/data/courses/${COURSE}/vocab.json`), 'utf8'))
const PROMPTS_FILE = resolve(ROOT, 'scripts/image-prompts.json')
const MANIFEST = resolve(ROOT, 'src/data/word-images.json')
const OUT_DIR = resolve(ROOT, 'public/words')

const { CF_ACCOUNT_ID, CF_API_TOKEN } = process.env
// FLUX.2 klein 4B: vẽ đúng cỡ cần dùng (Cloudflare tính neuron theo kích thước) → rẻ hơn nhiều so với
// FLUX.1 schnell (luôn vẽ 1024×1024, ~250 neuron/ảnh). 121 ảnh đầu vẽ bằng schnell vẫn được giữ.
const MODEL = '@cf/black-forest-labs/flux-2-klein-4b'
const OLD_MODELS = ['@cf/black-forest-labs/flux-1-schnell']
const WIDTH = 576
const HEIGHT = 432

const STYLE =
  'Flat vector illustration, clean simple shapes, bright friendly colors, soft solid pastel background, ' +
  'one clear main subject centered with empty margin around it, ' +
  'no text, no letters, no words, no signs, no captions, no watermark, no border'

// Model miễn phí của Pollinations theo phong cách tốt hơn khi đặt phong cách ngắn gọn ở đầu
const POLL_STYLE = 'flat vector illustration, cute simple cartoon, pastel background, no text'

const args = process.argv.slice(2)
const opt = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const only = opt('--only')?.split(',').map((s) => s.trim())
const limit = Number(opt('--limit') ?? Infinity)
const seed = Number(opt('--seed') ?? 1)
const force = args.includes('--force')

const CLOUDFLARE = !!(CF_ACCOUNT_ID && CF_API_TOKEN)
const MODEL_ID = CLOUDFLARE ? MODEL : 'pollinations'
console.log(CLOUDFLARE ? 'Dùng Cloudflare Workers AI (FLUX).' : 'Không có CF_ACCOUNT_ID / CF_API_TOKEN → dùng Pollinations miễn phí (~47 giây/ảnh).')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const readJson = (f, d) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : d)
const version = (prompt, model = MODEL_ID) =>
  createHash('sha1').update(`${model}|${prompt}|${seed}`).digest('hex').slice(0, 8)
/** Ảnh đã vẽ đúng mô tả hiện tại (bằng model đang dùng hoặc model cũ) thì không vẽ lại */
const upToDate = (id, prompt) => [MODEL_ID, ...OLD_MODELS].some((m) => manifest[id] === version(prompt, m))

const prompts = readJson(PROMPTS_FILE, {})
const manifest = readJson(MANIFEST, {})
mkdirSync(OUT_DIR, { recursive: true })

const queue = WORDS.filter((w) => !only || only.includes(w.id))
  .filter((w) => prompts[w.id])
  .filter(
    (w) =>
      force ||
      !upToDate(w.id, prompts[w.id]) ||
      !existsSync(resolve(OUT_DIR, `${w.id}.webp`)),
  )
  .slice(0, limit)

const noPrompt = WORDS.filter((w) => !prompts[w.id]).length
console.log(`Vẽ ${queue.length} ảnh.` + (noPrompt ? ` ${noPrompt} từ chưa có mô tả trong image-prompts.json.` : ''))

function saveManifest() {
  // Giữ nguyên ảnh của khoá khác; từ của khoá đang vẽ xếp theo thứ tự trong vocab.json
  const mine = new Set(WORDS.map((w) => w.id))
  const others = Object.entries(manifest).filter(([id]) => !mine.has(id))
  const ours = WORDS.filter((w) => manifest[w.id]).map((w) => [w.id, manifest[w.id]])
  const sorted = Object.fromEntries([...others, ...ours])
  writeFileSync(MANIFEST, JSON.stringify(sorted, null, 1) + '\n')
}

class QuotaError extends Error {}

// Pollinations (không cần tài khoản): 1 ảnh / 45 giây, có logo ở mép dưới → xin ảnh cao hơn rồi cắt bỏ phần đáy
const POLL_GAP_MS = 47_000
let lastPoll = 0
async function fetchPollinations(prompt) {
  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(`${POLL_STYLE}, ${prompt}`)}?` +
    new URLSearchParams({ width: '768', height: '640', seed: String(seed) })
  for (let attempt = 0; attempt < 10; attempt++) {
    const wait = lastPoll + POLL_GAP_MS - Date.now()
    if (wait > 0) await sleep(wait)
    lastPoll = Date.now()
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(180_000) })
      if (res.ok && (res.headers.get('content-type') ?? '').startsWith('image/')) {
        const buf = Buffer.from(await res.arrayBuffer())
        return sharp(buf).extract({ left: 0, top: 0, width: 768, height: 576 }).toBuffer()
      }
      const body = await res.text().catch(() => '')
      const retry = Number(body.match(/Retry after (\d+)s/)?.[1] ?? 0)
      console.log(`  HTTP ${res.status}, thử lại...`)
      if (retry) lastPoll = Date.now() + retry * 1000 + 2000 - POLL_GAP_MS
    } catch (e) {
      console.log(`  ${e.message}, thử lại...`)
    }
  }
  throw new Error('quá số lần thử')
}

async function fetchImage(prompt) {
  if (!CLOUDFLARE) return fetchPollinations(prompt)
  const url = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/ai/run/${MODEL}`
  for (let attempt = 0; ; attempt++) {
    // FLUX.2 nhận multipart form; muốn ảnh khác thì --seed
    const form = new FormData()
    form.append('prompt', `${STYLE}. ${prompt}`)
    form.append('width', String(WIDTH))
    form.append('height', String(HEIGHT))
    if (seed > 1) form.append('seed', String(seed))
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${CF_API_TOKEN}` },
      body: form,
      signal: AbortSignal.timeout(120_000),
    })
    if (res.ok && (res.headers.get('content-type') ?? '').startsWith('image/')) {
      return Buffer.from(await res.arrayBuffer())
    }
    const data = await res.json().catch(() => null)
    const b64 = data?.result?.image
    if (res.ok && b64) return Buffer.from(b64, 'base64')
    const msg = data?.errors?.map((e) => `${e.code} ${e.message}`).join('; ') || `HTTP ${res.status}`
    if (/neuron|quota|daily|allocation|4006/i.test(msg)) throw new QuotaError(msg)
    if (res.status === 401 || res.status === 403) throw new Error(`token / account ID không hợp lệ: ${msg}`)
    if (attempt >= 4 || (res.status >= 400 && res.status < 500 && res.status !== 429)) throw new Error(msg)
    console.log(`  ${msg}, thử lại...`)
    await sleep(5000 * (attempt + 1))
  }
}

let done = 0
const failed = []
for (const w of queue) {
  try {
    const buf = await fetchImage(prompts[w.id])
    await sharp(buf).resize(WIDTH, HEIGHT, { fit: 'cover' }).webp({ quality: 78 }).toFile(resolve(OUT_DIR, `${w.id}.webp`))
    manifest[w.id] = version(prompts[w.id])
    saveManifest()
    console.log(`  [${++done}/${queue.length}] ${w.id} ${w.kanji || w.kana} — ${w.meaningVi}`)
  } catch (e) {
    if (e instanceof QuotaError) {
      console.log(`Hết hạn mức miễn phí hôm nay (${e.message}). Ngày mai chạy lại lệnh cũ để làm tiếp.`)
      break
    }
    failed.push(`${w.id} ${w.kanji || w.kana}: ${e.message}`)
    if (/token/.test(e.message)) break
  }
}

console.log(`Xong lượt này: ${done} ảnh. Tổng có ảnh AI (${COURSE.toUpperCase()}): ${WORDS.filter((w) => manifest[w.id]).length}/${WORDS.length} từ. Lỗi: ${failed.length}`)
if (failed.length) console.log(failed.join('\n'))
