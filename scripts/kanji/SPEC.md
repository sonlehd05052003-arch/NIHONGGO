# Quy cách dữ liệu chữ Hán (`scripts/kanji/hv-*.json`)

Mỗi file `hv-N.json` ứng với danh sách `work-N.json` (cùng N). Đây là một object, khoá là chữ Hán, có đủ mọi chữ trong
danh sách và không thừa chữ nào:

```json
{
  "家": {
    "hv": "GIA",
    "vi": "nhà, gia đình",
    "tip": "Mái nhà 宀 che con lợn 豕 — ngày xưa nuôi lợn trong nhà, có lợn mới thành nhà.",
    "ex": [{ "jp": "{家|いえ}", "vi": "nhà" }, { "jp": "{家族|かぞく}", "vi": "gia đình" }]
  },
  "嫌": { "hv": "HIỀM", "vi": "ghét" }
}
```

## Trường

- **hv** (bắt buộc): âm Hán Việt, VIẾT HOA, có dấu. Chữ có hai âm thông dụng với nghĩa khác nhau thì ghi cả hai,
  ngăn bởi ", " (vd. 楽 `LẠC, NHẠC`; 行 `HÀNH, HÀNG`). Chữ quốc tự Nhật (vd. 畑, 込) không có âm Hán Việt chuẩn thì ghi
  âm quen dùng trong sách học tiếng Nhật ở Việt Nam (畑 `ĐIỀN`), hoặc `—` nếu thật sự không có.
- **vi** (bắt buộc): nghĩa tiếng Việt ngắn gọn, chữ thường, tối đa ~30 ký tự, có thể nhiều nghĩa ngăn bởi ", ".
  Ưu tiên nghĩa khớp với các từ trong `words` của danh sách.
- **tip** (chỉ chữ có `"n5": true`, bắt buộc với các chữ đó): mẹo nhớ tự viết, tối đa ~140 ký tự — tả hình dạng / các
  bộ phận ghép thành chữ, hoặc một câu chuyện ngắn dễ nhớ. Tự nghĩ ra, **không chép** từ sách, website hay ứng dụng khác.
  Có thể nhắc bộ thủ kèm chữ Hán trong ngoặc, vd. "bộ nhân 亻".
- **ex** (chỉ chữ N5, tuỳ chọn; **bắt buộc với 円 và 高**): 1–3 từ thông dụng cấp N5 chứa chữ đó, ưu tiên từ KHÔNG có trong
  `words` (để người học biết thêm). `jp` viết furigana dạng `{漢字|かな}` (furigana phải đúng cách đọc trong từ đó; okurigana
  để ngoài ngoặc, vd. `{高|たか}い`), `vi` là nghĩa.

## Lưu ý

- Chỉ dùng kiến thức của bạn; không tải hay chép nội dung từ nguồn ngoài.
- Âm Hán Việt phải chính xác (vd. 気 KHÍ, 話 THOẠI, 書 THƯ, 聞 VĂN, 車 XA, 何 HÀ, 誰 THÙY). Nếu không chắc, kiểm tra lại
  bằng thành phần hình thanh của chữ thay vì đoán.
- File là JSON hợp lệ (UTF-8, không dấu phẩy thừa).
- Kiểm tra: `node scripts/kanji/check-kanji.mjs` (báo thiếu chữ, thiếu trường, furigana sai định dạng).

## Cách viết dấu (thống nhất)

- Dấu kiểu cũ ở vần mở OA / OE / UY: **HỎA, HỌA, THỦY, THÙY, TỌA** (vần có phụ âm cuối giữ nguyên: HOÀNG, ĐOẠN, TOÁT).
- **y** thay i sau K / L / M / T khi i đứng một mình làm vần: **KỶ, LÝ, MỸ, TỶ, TỴ** (các trường hợp khác dùng i: CHỈ, SĨ, VỊ).

Âm Hán Việt đã đối chiếu với từ điển Hán Việt kèm CC-CEDICT (cột Hán Việt của tiện ích Hanviet / alienngator/zhongwen,
CC BY-SA 4.0): cả 403 chữ đều có âm nằm trong danh sách âm của từ điển.
