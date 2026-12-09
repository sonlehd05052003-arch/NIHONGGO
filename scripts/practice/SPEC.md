# Luyện viết mở rộng: câu theo 3 mức, điền trợ từ, viết đoạn văn — quy cách

Người học: người Việt mới học tiếng Nhật, trình độ N5. Mỗi bài (48 bài, `L1`…`L48`) hiện đã có 6 câu dịch
(`scripts/grammar/part-*.json` → `exercises`). Học viên phản ánh: học xong từ nhưng **không biết đặt câu hoàn chỉnh,
không biết viết đoạn văn**. Phần này bổ sung luyện tập từ câu ngắn → câu dài → đoạn văn.

## Đầu vào (đọc trước khi viết)
- Từ vựng từng bài: `src/data/lessons.json` (mảng `words` là id, theo thứ tự bài) + `src/data/n5.json` (id → kanji, kana, meaningVi).
- Lộ trình ngữ pháp: `scripts/grammar-plan.mjs` (mỗi bài 2 mẫu). Giải thích + bài tập đã có: `scripts/grammar/part-*.json`.
- Câu ví dụ & bài đọc đã có (văn phong, furigana): `scripts/content/part-*.json`.

**Quy tắc phạm vi (quan trọng nhất):** câu của bài `Ln` chỉ được dùng **từ vựng và mẫu ngữ pháp của các bài 1…n**.
Ví dụ: thể ます xuất hiện ở L9, quá khứ ました ở L13, て-form ở các bài sau — L1–L8 chỉ có câu danh từ/tính từ + です.
Được phép dùng thêm vài từ rất cơ bản chưa học (tên riêng như リン、田中, số đếm) nếu cần, nhưng hạn chế.

## Đầu ra: `scripts/practice/part-N.json`

```json
{
  "L13": {
    "sentences": [
      { "level": 1, "dir": "vj", "vi": "Hôm qua tôi đã học tiếng Nhật.", "jp": "{昨日|きのう}{日本語|にほんご}を{勉強|べんきょう}しました。",
        "acceptJp": ["私は昨日日本語を勉強しました", "昨日、日本語を勉強しました"], "hint": "きのう ＋ にほんご ＋ を ＋ べんきょうしました" },
      { "level": 2, "dir": "jv", "jp": "{月曜日|げつようび}から{金曜日|きんようび}まで{会社|かいしゃ}で{働|はたら}きました。",
        "vi": "Tôi đã làm việc ở công ty từ thứ hai đến thứ sáu.",
        "acceptVi": ["Từ thứ hai đến thứ sáu tôi làm việc ở công ty", "Tôi làm việc ở công ty từ thứ 2 đến thứ 6"] },
      { "level": 3, "dir": "vj", "vi": "…", "jp": "…", "acceptJp": [], "hint": "…" }
    ],
    "particles": [
      { "jp": "{毎朝|まいあさ}[に]{七時|しちじ}…", "...": "xem mục 2" }
    ],
    "composition": { "...": "xem mục 3" }
  }
}
```

### 1. `sentences` — 10 câu dịch mới mỗi bài, chia 3 mức
- **Mức 1 (4 câu):** câu ngắn (≤ 15 ký tự Nhật), dùng mẫu ngữ pháp + từ vựng **của chính bài này**.
- **Mức 2 (3 câu):** câu dài hơn: thêm thời gian / địa điểm / người cùng / cách thức / tần suất (ví dụ: *Hôm qua tôi ăn bánh mì **ở nhà ga** **với bạn***).
- **Mức 3 (3 câu):** câu **ghép mẫu ngữ pháp của bài này với mẫu của 1–2 bài trước** và dùng lại từ vựng các bài trước
  (ôn tập xen kẽ). Có thể là 2 vế nối bằng から／が／そして／でも, hoặc câu hỏi + câu trả lời ngắn trong 1 dòng.
  Với L1–L3 (ít kiến thức trước), mức 3 = câu dài nhất có thể trong phạm vi đã học.
- Mỗi bài **5 câu `jv` + 5 câu `vj`**, trộn đều trong từng mức. Không trùng câu đã có trong `scripts/grammar` / `scripts/content`.
- Quy tắc như `scripts/grammar/SPEC.md` mục 3: `jv` cần `acceptVi` (2–4 cách dịch khác); `vj` cần câu Việt rõ thì/khẳng định/phủ định,
  `acceptJp` = đáp án khác **về cấu trúc/từ ngữ** (bỏ わたしは, đổi chỗ trạng từ thời gian, thêm 、…), chữ thường không furigana,
  KHÔNG liệt kê bản toàn kana/kanji (app tự chấp nhận); `hint` = cấu trúc gợi ý dạng `A ＋ を ＋ B`.
- Câu tự nhiên, có ngữ cảnh đời sống (gia đình, trường học, mua sắm, du lịch…), một cách hiểu chính.

### 2. `particles` — 8 câu điền trợ từ mỗi bài
```json
{ "jp": "{私|わたし}[は]{毎朝|まいあさ}{七時|しちじ}[に]{起|お}きます。",
  "vi": "Tôi thức dậy lúc 7 giờ mỗi sáng.",
  "options": ["は", "に", "を", "で"],
  "explain": "は đánh dấu chủ đề (tôi); に đi sau giờ cụ thể (7 giờ). 毎朝 là thời gian không cụ thể nên không có に." }
```
- `jp`: câu hoàn chỉnh có furigana; mỗi chỗ trống viết `[trợ từ đúng]`. **1–2 chỗ trống** mỗi câu. Trợ từ đúng phải nằm trong `options`.
- `options`: 3–4 lựa chọn (dùng chung cho mọi chỗ trống của câu), gồm đáp án đúng + trợ từ dễ nhầm.
  Trợ từ hợp lệ: は が を に で へ と も の から まで や か ね よ より (có thể dùng cụm như には／では nếu cần).
- **Mỗi chỗ trống chỉ có MỘT đáp án đúng trong số `options`** — tránh câu mà は/が, に/へ, で/に đều chấp nhận được.
  Nếu hai trợ từ đều đúng, đừng đưa trợ từ kia vào `options`.
- Tập trung trợ từ của mẫu ngữ pháp bài này + các cặp người Việt hay nhầm (は/が, に/で, に/へ, を/が, の…). Bài đầu (L1–L4) có thể dùng は/も/の/か.
- `explain`: 1–2 câu tiếng Việt giải thích **vì sao** chọn trợ từ đó (và vì sao không phải trợ từ dễ nhầm).
- Câu khác với các câu trong `sentences` của bài.

### 3. `composition` — 1 đề viết đoạn văn ngắn mỗi bài
```json
{
  "topic": "Một ngày của tôi",
  "task": "Viết 4–6 câu kể về một ngày bình thường của bạn: mấy giờ dậy, làm gì, ở đâu, mấy giờ đi ngủ.",
  "minSentences": 4,
  "frame": [
    "Câu 1: Mấy giờ bạn thức dậy? (〜じに おきます)",
    "Câu 2–3: Buổi sáng / buổi chiều bạn làm gì, ở đâu? (〜で 〜を 〜ます)",
    "Câu 4: Mấy giờ bạn đi ngủ?"
  ],
  "checks": [
    { "label": "Nói giờ với 〜じ …に", "any": ["じに", "時に"] },
    { "label": "Dùng から〜まで", "all": ["から", "まで"] },
    { "label": "Kết câu lịch sự ます", "any": ["ます"] }
  ],
  "model": [
    { "jp": "{私|わたし}は{毎朝|まいあさ}{六時|ろくじ}に{起|お}きます。", "vi": "Mỗi sáng tôi thức dậy lúc 6 giờ." },
    { "jp": "…", "vi": "…" }
  ],
  "tips": ["Mỗi câu kết thúc bằng 。", "Không lặp lại わたしは ở mọi câu — người Nhật thường bỏ khi đã rõ."]
}
```
- Chủ đề gắn với từ vựng/ngữ pháp của bài, gần gũi (bản thân, gia đình, đồ vật trong phòng, món ăn yêu thích, cuối tuần, thời tiết quê tôi…).
- `task`: đề bài tiếng Việt, nói rõ cần viết gì, bao nhiêu câu. `minSentences`: 3 (L1–L8), 4 (L9–L24), 5 (L25–L48).
- `frame`: 3–5 dòng gợi ý dàn ý từng câu, có thể kèm mẫu câu gợi ý.
- `checks`: 2–4 tiêu chí **máy kiểm tra được bằng cách tìm chuỗi** trong bài viết của học viên (đã đổi romaji → hiragana):
  `any` = có ít nhất một chuỗi; `all` = có đủ mọi chuỗi. Chuỗi viết **kana** cho phần ngữ pháp (vì người học có thể gõ kana),
  và nếu là từ có kanji thì liệt kê cả kana lẫn kanji (`["時に", "じに"]`). Chọn tiêu chí đúng trọng tâm bài (mẫu ngữ pháp của bài).
  Không dùng tiêu chí mà bài mẫu `model` không thoả (script kiểm tra sẽ báo lỗi).
- `model`: đoạn văn mẫu `minSentences`…`minSentences+2` câu, **mỗi phần tử một câu**, có furigana, liền mạch thành một đoạn
  (có từ nối: そして、でも、それから… khi đã học). Đúng phạm vi bài.
- `tips`: 1–3 lưu ý ngắn khi viết (lỗi hay gặp).

## Furigana & văn phong
Như `scripts/grammar/SPEC.md` mục 4–5: mọi kanji trong `jp` (cả `sentences`, `particles`, `model`) viết `{漢字|かな}`,
cách đọc bằng hiragana, không bọc okurigana/trợ từ. Trong `particles`, chỗ trống `[…]` nằm **ngoài** cặp `{}`.
`hint`, `frame`, `checks`, `pattern` viết kana thường, không furigana. Thể lịch sự です／ます (trừ bài thể thông thường).
Nội dung tự viết. Đọc kỹ lại: sai trợ từ, sai chia động từ, furigana sai cách đọc (何 trước です = なん, 一日 = ついたち/いちにち tuỳ nghĩa,
二十歳 = はたち, 一人 = ひとり…).

## Kiểm tra
`node scripts/check-practice.mjs scripts/practice/part-N.json` — sửa đến khi **Không có lỗi**.
