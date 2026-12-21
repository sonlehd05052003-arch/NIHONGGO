// Sinh trang HTML tĩnh cho Google (SEO), chạy sau `vite build` (xem package.json → build).
// App chính là một trang React, mọi nội dung do JavaScript vẽ nên Google khó đọc; script này
// in sẵn nội dung thật của từng bài học / chữ Hán ra HTML, mỗi trang một tiêu đề + mô tả riêng:
//   /n5/, /n4/                 danh sách bài của khoá
//   /n5/bai-1/ …               từ vựng, ngữ pháp, bài đọc, chữ Hán của bài
//   /kanji/, /kanji/何/ …      chữ Hán: âm Hán Việt, nghĩa, On/Kun, mẹo nhớ, từ ví dụ
//   sitemap.xml, robots.txt
// Mỗi trang có nút mở đúng bài đó trong app (/?hoc=n5:L1, xem src/services/deepLink.ts).
// Đổi tên miền: đặt biến môi trường SITE_URL lúc build (Cloudflare → Build variables).
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const DIST = path.join(ROOT, 'dist')
const SITE = (process.env.SITE_URL || 'https://nihongo.hoctiengnhat.workers.dev').replace(/\/+$/, '')
const TODAY = new Date().toISOString().slice(0, 10)

const COURSES = [
  { id: 'n5', badge: 'N5', name: 'JLPT N5 · Nhập môn' },
  { id: 'n4', badge: 'N4', name: 'JLPT N4 · Sơ cấp 2' },
]

const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))
const data = Object.fromEntries(
  COURSES.map((c) => [
    c.id,
    Object.fromEntries(
      ['vocab', 'lessons', 'content', 'kanji'].map((f) => [f, readJson(`src/data/courses/${c.id}/${f}.json`)]),
    ),
  ]),
)
const WORDS = new Map(COURSES.flatMap((c) => data[c.id].vocab.map((w) => [w.id, w])))

// ---------------------------------------------------------------------------
// Tiện ích HTML
// ---------------------------------------------------------------------------
const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
/** {漢字|かな} → <ruby> */
const ruby = (s) =>
  esc(s).replace(/\{([^|{}]+)\|([^{}]+)\}/g, (_, k, r) => `<ruby>${k}<rt>${r}</rt></ruby>`)
/** {漢字|かな} → 漢字 (cho tiêu đề, mô tả) */
const plain = (s) => String(s ?? '').replace(/\{([^|{}]+)\|([^{}]+)\}/g, '$1')
const clip = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/[\s,;:·–-]+\S*$/, '') + '…')

const lessonUrl = (courseId, i) => `/${courseId}/bai-${i + 1}/`
const kanjiUrl = (c) => `/kanji/${c}/`
const encodePath = (p) => p.split('/').map(encodeURIComponent).join('/')

const CREDITS =
  'Thứ tự nét: <a href="https://kanjivg.tagaini.net/" rel="noreferrer">KanjiVG</a> (CC BY-SA 3.0) · ' +
  'Âm On/Kun: <a href="https://www.edrdg.org/wiki/index.php/KANJIDIC_Project" rel="noreferrer">KANJIDIC (EDRDG)</a> (CC BY-SA 4.0)'

/** Khung trang chung */
function page({ url, title, description, h1, crumbs = [], body, cta }) {
  const canonical = SITE + encodePath(url)
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'NihonGo', url: '/' }, ...crumbs].map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: SITE + encodePath(c.url),
    })),
  }
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta property="og:type" content="article">
<meta property="og:site_name" content="NihonGo">
<meta property="og:url" content="${canonical}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/seo.css">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<header class="top"><div class="wrap">
<a class="brand" href="/"><span class="logo">日</span><span>Nihon<b>Go</b></span></a>
<nav><a href="/n5/">N5</a><a href="/n4/">N4</a><a href="/kanji/">Chữ Hán</a><a class="btn sm" href="/">Mở app</a></nav>
</div></header>
<main class="wrap">
${crumbs.length ? `<p class="crumbs"><a href="/">NihonGo</a>${crumbs.map((c, i) => (i === crumbs.length - 1 ? ` › <span>${esc(c.name)}</span>` : ` › <a href="${esc(c.url)}">${esc(c.name)}</a>`)).join('')}</p>` : ''}
<h1>${h1}</h1>
${cta ? `<p class="cta"><a class="btn" href="${esc(cta.href)}">${esc(cta.label)}</a><span>${esc(cta.note ?? '')}</span></p>` : ''}
${body}
${cta ? `<p class="cta end"><a class="btn" href="${esc(cta.href)}">${esc(cta.label)}</a></p>` : ''}
</main>
<footer class="foot"><div class="wrap">
<p><b>NihonGo</b> · Học tiếng Nhật JLPT N5 – N4 miễn phí: từ vựng có ảnh, ngữ pháp, chữ Hán, luyện nghe, luyện viết.</p>
<p class="small">${CREDITS}</p>
</div></footer>
</body>
</html>
`
}

const written = []
function emit(url, html, priority = '0.6') {
  const file = path.join(DIST, ...url.split('/').filter(Boolean), 'index.html')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, html)
  written.push({ url, priority })
}

// ---------------------------------------------------------------------------
// Bài học
// ---------------------------------------------------------------------------
function vocabTable(ids) {
  const rows = ids
    .map((id) => WORDS.get(id))
    .filter(Boolean)
    .map(
      (w) =>
        `<tr><td class="jp">${esc(w.kanji || w.kana)}</td><td class="jp">${w.kanji ? esc(w.kana) : ''}</td><td>${esc(w.romaji)}</td><td>${esc(w.meaningVi)}</td></tr>`,
    )
  if (!rows.length) return ''
  return `<section><h2>Từ vựng (${rows.length} từ)</h2>
<div class="scroll"><table><thead><tr><th>Từ</th><th>Cách đọc</th><th>Romaji</th><th>Nghĩa</th></tr></thead><tbody>
${rows.join('\n')}
</tbody></table></div></section>`
}

function grammarSection(g) {
  if (!g?.points?.length) return ''
  return `<section><h2>Ngữ pháp</h2>
${g.points
  .map(
    (p) => `<article class="card">
<h3 class="jp">${ruby(p.pattern)}</h3>
<p class="meaning">${esc(p.meaning)}</p>
${p.structure ? `<p class="structure jp">${ruby(p.structure)}</p>` : ''}
${p.explain ? `<p>${esc(p.explain)}</p>` : ''}
${p.note ? `<p class="note">Lưu ý: ${esc(p.note)}</p>` : ''}
${p.examples?.length ? `<ul class="ex">${p.examples.map((e) => `<li><span class="jp">${ruby(e.jp)}</span><span>${esc(e.vi)}</span></li>`).join('')}</ul>` : ''}
</article>`,
  )
  .join('\n')}
</section>`
}

function readingSection(r) {
  if (!r?.lines?.length) return ''
  return `<section><h2>Bài đọc: <span class="jp">${ruby(r.title)}</span>${r.titleVi ? ` – ${esc(r.titleVi)}` : ''}</h2>
<ul class="ex reading">${r.lines.map((l) => `<li><span class="jp">${ruby(l.jp)}</span><span>${esc(l.vi)}</span></li>`).join('')}</ul>
</section>`
}

function kanjiChips(list) {
  if (!list.length) return ''
  return `<section><h2>Chữ Hán trong bài (${list.length} chữ)</h2>
<ul class="chips">${list.map((k) => `<li><a href="${esc(kanjiUrl(k.c))}"><span class="jp big">${esc(k.c)}</span><span>${esc(k.hv ?? '')}</span><small>${esc(k.vi)}</small></a></li>`).join('')}</ul>
</section>`
}

for (const c of COURSES) {
  const { lessons, content, kanji } = data[c.id]
  const crumbCourse = { name: `Tiếng Nhật ${c.badge}`, url: `/${c.id}/` }

  lessons.forEach((l, i) => {
    const words = l.words.map((id) => WORDS.get(id)).filter(Boolean)
    const g = content.grammar[l.id]
    const r = content.readings[l.id]
    const lk = kanji.filter((k) => k.lesson === i + 1)
    const patterns = (g?.points ?? []).map((p) => plain(p.pattern))
    const title = clip(`Bài ${i + 1} ${c.badge}: ${l.title} – từ vựng, ngữ pháp tiếng Nhật`, 70) + ' | NihonGo'
    const description = clip(
      `Học tiếng Nhật ${c.badge} bài ${i + 1} "${l.title}": ${words.length} từ vựng (${words
        .slice(0, 4)
        .map((w) => `${w.kanji || w.kana} – ${w.meaningVi}`)
        .join(', ')}…)${patterns.length ? `, ngữ pháp ${patterns.slice(0, 2).join(', ')}` : ''}${r ? ', bài đọc có dịch' : ''}.`,
      160,
    )
    const nav = `<nav class="pager">${i > 0 ? `<a href="${lessonUrl(c.id, i - 1)}">← Bài ${i}: ${esc(lessons[i - 1].title)}</a>` : '<span></span>'}${
      i < lessons.length - 1 ? `<a href="${lessonUrl(c.id, i + 1)}">Bài ${i + 2}: ${esc(lessons[i + 1].title)} →</a>` : ''
    }</nav>`
    emit(
      lessonUrl(c.id, i),
      page({
        url: lessonUrl(c.id, i),
        title,
        description,
        h1: `Bài ${i + 1} ${esc(c.badge)}: ${esc(l.title)}`,
        crumbs: [crumbCourse, { name: `Bài ${i + 1}`, url: lessonUrl(c.id, i) }],
        cta: {
          href: `/?hoc=${c.id}:${l.id}`,
          label: 'Học bài này trong app →',
          note: 'Có thẻ ghi nhớ, nghe phát âm, luyện viết và chấm tự động. Miễn phí.',
        },
        body: `<p class="lead">Chương "${esc(l.unit)}" · ${words.length} từ vựng${patterns.length ? ` · ${patterns.length} mẫu ngữ pháp` : ''}${lk.length ? ` · ${lk.length} chữ Hán` : ''}</p>
${vocabTable(l.words)}
${grammarSection(g)}
${readingSection(r)}
${kanjiChips(lk)}
${nav}`,
      }),
      '0.8',
    )
  })

  // Trang khoá: danh sách bài theo chương
  const units = []
  lessons.forEach((l, i) => {
    if (!units.length || units.at(-1).name !== l.unit) units.push({ name: l.unit, items: [] })
    units.at(-1).items.push({ l, i })
  })
  emit(
    `/${c.id}/`,
    page({
      url: `/${c.id}/`,
      title: `Học tiếng Nhật ${c.badge} miễn phí – ${lessons.length} bài từ vựng, ngữ pháp, chữ Hán | NihonGo`,
      description: clip(
        `Lộ trình JLPT ${c.badge} gồm ${lessons.length} bài: ${data[c.id].vocab.length} từ vựng, ${kanji.length} chữ Hán, ngữ pháp có ví dụ và bài đọc có dịch tiếng Việt. Học miễn phí trên NihonGo.`,
        160,
      ),
      h1: `Tiếng Nhật ${esc(c.badge)}: ${lessons.length} bài học`,
      crumbs: [crumbCourse],
      cta: { href: `/?hoc=${c.id}:${lessons[0].id}`, label: `Bắt đầu học ${c.badge} →`, note: 'Miễn phí, không cần đăng ký.' },
      body: `<p class="lead">${data[c.id].vocab.length} từ vựng · ${kanji.length} chữ Hán · ${lessons.length} bài, chia theo chủ đề.</p>
${units
  .map(
    (u) => `<section><h2>${esc(u.name)}</h2><ol class="lessons" start="${u.items[0].i + 1}">${u.items
      .map(({ l, i }) => `<li><a href="${lessonUrl(c.id, i)}">Bài ${i + 1}: ${esc(l.title)}</a></li>`)
      .join('')}</ol></section>`,
  )
  .join('\n')}`,
    }),
    '0.9',
  )
}

// ---------------------------------------------------------------------------
// Chữ Hán
// ---------------------------------------------------------------------------
const KANJI = COURSES.flatMap((c) =>
  data[c.id].kanji.map((k) => ({ ...k, course: c, lessonIndex: k.lesson - 1 })),
)
const seen = new Set()
for (const k of KANJI) {
  if (seen.has(k.c)) continue
  seen.add(k.c)
  const lesson = data[k.course.id].lessons[k.lessonIndex]
  const words = (k.words ?? []).map((id) => WORDS.get(id)).filter(Boolean)
  const hv = k.hv ? ` (${k.hv})` : ''
  const url = kanjiUrl(k.c)
  emit(
    url,
    page({
      url,
      title: `Chữ Hán ${k.c}${hv} nghĩa là gì – cách đọc On, Kun | NihonGo`,
      description: clip(
        `Chữ ${k.c}${k.hv ? `, âm Hán Việt ${k.hv}` : ''}: ${k.vi}. Âm On ${(k.on ?? []).join('、') || '–'}, âm Kun ${(k.kun ?? []).join('、') || '–'}, ${k.strokes} nét, chữ Hán ${k.course.badge}${k.tip ? `. Mẹo nhớ: ${k.tip}` : ''}`,
        160,
      ),
      h1: `Chữ Hán <span class="jp">${esc(k.c)}</span>${esc(hv)}`,
      crumbs: [
        { name: 'Chữ Hán', url: '/kanji/' },
        { name: k.c, url },
      ],
      cta: lesson
        ? { href: `/?hoc=${k.course.id}:${lesson.id}`, label: 'Học chữ này trong app →', note: `Có trong bài ${k.lesson} ${k.course.badge}: ${lesson.title}` }
        : { href: '/', label: 'Mở app học tiếng Nhật →' },
      body: `<div class="kanji-hero"><span class="jp huge">${esc(k.c)}</span>
<dl>
${k.hv ? `<dt>Hán Việt</dt><dd>${esc(k.hv)}</dd>` : ''}
<dt>Nghĩa</dt><dd>${esc(k.vi)}</dd>
<dt>Âm On</dt><dd class="jp">${esc((k.on ?? []).join('、') || '–')}</dd>
<dt>Âm Kun</dt><dd class="jp">${esc((k.kun ?? []).join('、') || '–')}</dd>
<dt>Số nét</dt><dd>${esc(k.strokes)}</dd>
<dt>Cấp độ</dt><dd>JLPT ${esc(k.course.badge)}</dd>
</dl></div>
${k.tip ? `<section><h2>Mẹo nhớ</h2><p>${esc(k.tip)}</p></section>` : ''}
${k.ex?.length || words.length ? `<section><h2>Từ có chữ ${esc(k.c)}</h2><ul class="ex">${[
        ...(k.ex ?? []).map((e) => `<li><span class="jp">${ruby(e.jp)}</span><span>${esc(e.vi)}</span></li>`),
        ...words.map((w) => `<li><span class="jp"><ruby>${esc(w.kanji || w.kana)}<rt>${w.kanji ? esc(w.kana) : ''}</rt></ruby></span><span>${esc(w.meaningVi)}</span></li>`),
      ].join('')}</ul></section>` : ''}
${lesson ? `<p>Chữ này nằm trong <a href="${lessonUrl(k.course.id, k.lessonIndex)}">Bài ${k.lesson} ${esc(k.course.badge)}: ${esc(lesson.title)}</a>.</p>` : ''}`,
    }),
    '0.5',
  )
}

emit(
  '/kanji/',
  page({
    url: '/kanji/',
    title: `${seen.size} chữ Hán N5, N4: âm Hán Việt, nghĩa, cách đọc | NihonGo`,
    description: `Tra ${seen.size} chữ Hán JLPT N5 và N4: âm Hán Việt, nghĩa tiếng Việt, âm On, âm Kun, số nét, mẹo nhớ và từ ví dụ.`,
    h1: 'Chữ Hán N5 và N4',
    crumbs: [{ name: 'Chữ Hán', url: '/kanji/' }],
    cta: { href: '/?tra=kanji', label: 'Tra chữ Hán trong app →', note: 'Có thứ tự nét viết và ôn tập.' },
    body: COURSES.map(
      (c) => `<section><h2>Chữ Hán ${esc(c.badge)} (${data[c.id].kanji.length} chữ)</h2>
<ul class="chips">${data[c.id].kanji
        .map((k) => `<li><a href="${esc(kanjiUrl(k.c))}"><span class="jp big">${esc(k.c)}</span><span>${esc(k.hv ?? '')}</span><small>${esc(k.vi)}</small></a></li>`)
        .join('')}</ul></section>`,
    ).join('\n'),
  }),
  '0.8',
)

// ---------------------------------------------------------------------------
// CSS, sitemap, robots
// ---------------------------------------------------------------------------
fs.copyFileSync(path.join(ROOT, 'scripts/seo/seo.css'), path.join(DIST, 'seo.css'))

const urls = [{ url: '/', priority: '1.0' }, ...written]
fs.writeFileSync(
  path.join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(SITE + encodePath(u.url))}</loc><lastmod>${TODAY}</lastmod><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`,
)
fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`)

console.log(`SEO: ${written.length} trang + sitemap.xml (${urls.length} địa chỉ) → ${SITE}`)
