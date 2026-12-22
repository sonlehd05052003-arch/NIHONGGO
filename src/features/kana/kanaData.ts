// Bảng chữ cái Kana: 46 chữ cơ bản (Hiragana; Katakana suy ra theo mã Unicode +0x60),
// hình nhớ tiếng Việt, từ ví dụ, cặp dễ nhầm. Âm đục / âm ghép chỉ để tra cứu.

export type Script = 'h' | 'k'

export interface KanaRow {
  /** Tên hàng theo chữ đầu (Hiragana): あ か さ … */
  head: string
  /** 5 ô a i u e o; null là ô trống (hàng や わ ん) */
  cells: (string | null)[]
}

export const ROMAJI: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'wo', ん: 'n',
}

/** Cách gõ khác vẫn chấp nhận */
export const ROMAJI_ALT: Record<string, string[]> = {
  し: ['si'], ち: ['ti'], つ: ['tu'], ふ: ['hu'], を: ['o'], ん: ['nn'],
}

export const ROWS: KanaRow[] = [
  { head: 'あ', cells: ['あ', 'い', 'う', 'え', 'お'] },
  { head: 'か', cells: ['か', 'き', 'く', 'け', 'こ'] },
  { head: 'さ', cells: ['さ', 'し', 'す', 'せ', 'そ'] },
  { head: 'た', cells: ['た', 'ち', 'つ', 'て', 'と'] },
  { head: 'な', cells: ['な', 'に', 'ぬ', 'ね', 'の'] },
  { head: 'は', cells: ['は', 'ひ', 'ふ', 'へ', 'ほ'] },
  { head: 'ま', cells: ['ま', 'み', 'む', 'め', 'も'] },
  { head: 'や', cells: ['や', null, 'ゆ', null, 'よ'] },
  { head: 'ら', cells: ['ら', 'り', 'る', 'れ', 'ろ'] },
  { head: 'わ', cells: ['わ', null, null, null, 'を'] },
  { head: 'ん', cells: ['ん', null, null, null, null] },
]

export const rowChars = (row: KanaRow) => row.cells.filter((c): c is string => !!c)
export const ALL_HIRA = ROWS.flatMap(rowChars)

/** Hiragana → Katakana (cùng âm) */
export const toKata = (s: string) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
export const inScript = (h: string, script: Script) => (script === 'h' ? h : toKata(h))

export interface KanaInfo {
  tip: string
  /** Từ ví dụ: chữ (kana), nghĩa */
  ex: [string, string][]
}

const HIRA: Record<string, KanaInfo> = {
  あ: { tip: 'Dấu thập và một vòng xoáy lớn, như người há miệng kêu "A!".', ex: [['あめ', 'mưa'], ['あさ', 'buổi sáng']] },
  い: { tip: 'Hai nét đứng cạnh nhau như hai sợi lông mi: "i i".', ex: [['いぬ', 'con chó'], ['いす', 'cái ghế']] },
  う: { tip: 'Một chấm trên đầu, người cúi xuống ôm bụng kêu "u…".', ex: [['うみ', 'biển'], ['うた', 'bài hát']] },
  え: { tip: 'Chấm trên đầu, thân gấp khúc như người đang bước đi: "ê".', ex: [['え', 'bức tranh'], ['えき', 'nhà ga']] },
  お: { tip: 'Gần giống あ nhưng có thêm một chấm bên phải, kêu "Ô!" ngạc nhiên.', ex: [['おちゃ', 'trà'], ['おかね', 'tiền']] },
  か: { tip: 'Như chữ 力 (sức) kèm một dấu phẩy, hét "Ka!" lấy sức.', ex: [['かさ', 'cái ô'], ['かお', 'khuôn mặt']] },
  き: { tip: 'Chiếc chìa khoá (key) có hai răng ngang.', ex: [['き', 'cái cây'], ['きって', 'con tem']] },
  く: { tip: 'Mỏ chim cu há ra, kêu "cu cu".', ex: [['くち', 'cái miệng'], ['くつ', 'đôi giày']] },
  け: { tip: 'Một cột bên trái và cái kệ bên phải: "kệ".', ex: [['けさ', 'sáng nay'], ['いけ', 'cái ao']] },
  こ: { tip: 'Hai con cá koi bơi song song.', ex: [['ここ', 'chỗ này'], ['こえ', 'giọng nói']] },
  さ: { tip: 'Cây sào có móc, nét cuối cong sang trái. Lật ngược là thành ち.', ex: [['さかな', 'con cá'], ['さくら', 'hoa anh đào']] },
  し: { tip: 'Một lưỡi câu, kêu "suỵt" như "shi".', ex: [['しお', 'muối'], ['しろ', 'màu trắng']] },
  す: { tip: 'Sợi dây thắt một nút rồi buông xuống.', ex: [['すし', 'sushi'], ['いす', 'cái ghế']] },
  せ: { tip: 'Một nét ngang dài, nét móc bên phải và một nét gập: "xê" dịch.', ex: [['せんせい', 'giáo viên'], ['せかい', 'thế giới']] },
  そ: { tip: 'Đường zíc zắc như dòng sông uốn khúc: "sô".', ex: [['そら', 'bầu trời'], ['そと', 'bên ngoài']] },
  た: { tip: 'Ghép chữ t và chữ a lại: t + a = "ta".', ex: [['たまご', 'quả trứng'], ['たべもの', 'đồ ăn']] },
  ち: { tip: 'Giống số 5 viết ngược. Là hình lật của さ.', ex: [['ちず', 'bản đồ'], ['くち', 'cái miệng']] },
  つ: { tip: 'Một con sóng cuộn tròn: sóng thần "tsu"nami.', ex: [['つくえ', 'cái bàn'], ['くつ', 'đôi giày']] },
  て: { tip: 'Cánh tay duỗi ra, "te" là tay.', ex: [['て', 'bàn tay'], ['てがみ', 'lá thư']] },
  と: { tip: 'Cái gai đâm vào ngón chân (toe).', ex: [['とけい', 'đồng hồ'], ['ともだち', 'bạn bè']] },
  な: { tip: 'Dấu thập, một chấm và nút thắt bên dưới.', ex: [['なつ', 'mùa hè'], ['なまえ', 'tên']] },
  に: { tip: 'Cột bên trái và hai nét ngang: "ni" như số 2 (二).', ex: [['にく', 'thịt'], ['にわ', 'khu vườn']] },
  ぬ: { tip: 'Sợi mì rối có vòng nhỏ ở cuối. Không có vòng là め.', ex: [['いぬ', 'con chó'], ['ぬの', 'tấm vải']] },
  ね: { tip: 'Con mèo (neko) cong đuôi thành vòng. Khác れ (đá chân ra) và わ (cong tròn).', ex: [['ねこ', 'con mèo'], ['あね', 'chị gái']] },
  の: { tip: 'Biển cấm "No" tròn có gạch chéo.', ex: [['のみもの', 'đồ uống'], ['きのう', 'hôm qua']] },
  は: { tip: 'Cột bên trái và phần bên phải có vòng: cười "ha ha". Thêm nét ngang trên là ほ.', ex: [['はな', 'bông hoa'], ['はし', 'đôi đũa']] },
  ひ: { tip: 'Nụ cười cong lên: "hi hi".', ex: [['ひと', 'người'], ['ひる', 'buổi trưa']] },
  ふ: { tip: 'Núi Phú Sĩ (Fuji) với mây hai bên.', ex: [['ふね', 'con thuyền'], ['ふゆ', 'mùa đông']] },
  へ: { tip: 'Một đỉnh núi nhọn, đọc "hê".', ex: [['へや', 'căn phòng'], ['へた', 'kém, vụng']] },
  ほ: { tip: 'Giống は nhưng có thêm nét ngang trên cùng.', ex: [['ほん', 'quyển sách'], ['ほし', 'ngôi sao']] },
  ま: { tip: 'Hai nét ngang và vòng thắt bên dưới, như cột buồm: "ma".', ex: [['まど', 'cửa sổ'], ['まち', 'thị trấn']] },
  み: { tip: 'Như số 21 viết nghiêng: "mi".', ex: [['みず', 'nước'], ['みみ', 'cái tai']] },
  む: { tip: 'Con bò kêu "mù" với chiếc sừng nhỏ bên phải.', ex: [['むし', 'côn trùng'], ['むら', 'làng']] },
  め: { tip: 'Con mắt (me = mắt). Giống ぬ nhưng không có vòng cuối.', ex: [['め', 'con mắt'], ['あめ', 'mưa']] },
  も: { tip: 'Lưỡi câu có hai ngạnh, câu được thêm (more) cá.', ex: [['もも', 'quả đào'], ['もの', 'đồ vật']] },
  や: { tip: 'Con bò Tây Tạng (yak) có sừng nhô lên.', ex: [['やま', 'ngọn núi'], ['へや', 'căn phòng']] },
  ゆ: { tip: 'Con cá bơi trong suối nước nóng (yu = nước nóng).', ex: [['ゆき', 'tuyết'], ['ふゆ', 'mùa đông']] },
  よ: { tip: 'Người đang tập yoga, một chân co.', ex: [['よる', 'buổi tối'], ['よむ', 'đọc']] },
  ら: { tip: 'Giống ち nhưng nét trên là một chấm: người ngồi ăn "ra"-men.', ex: [['さくら', 'hoa anh đào'], ['そら', 'bầu trời']] },
  り: { tip: 'Hai dải ruy-băng thả xuống, nét phải dài hơn. Khác い ở chỗ nét phải kéo dài.', ex: [['りんご', 'quả táo'], ['とり', 'con chim']] },
  る: { tip: 'Có vòng thắt ở cuối. Không có vòng là ろ.', ex: [['はる', 'mùa xuân'], ['よる', 'buổi tối']] },
  れ: { tip: 'Chân đá ra ngoài. Khác ね (có vòng) và わ (cong tròn).', ex: [['れいぞうこ', 'tủ lạnh'], ['これ', 'cái này']] },
  ろ: { tip: 'Như る nhưng không có vòng: con đường (road) thẳng.', ex: [['ろく', 'số sáu'], ['しろ', 'màu trắng']] },
  わ: { tip: 'Nét phải cong tròn ôm vào. Khác れ (đá chân ra) và ね (có vòng).', ex: [['わたし', 'tôi'], ['にわ', 'khu vườn']] },
  を: { tip: 'Chỉ dùng làm trợ từ chỉ đối tượng, đọc như "ô".', ex: [['ほんをよむ', 'đọc sách'], ['みずをのむ', 'uống nước']] },
  ん: { tip: 'Giống chữ n viết tay, là âm duy nhất đứng một mình.', ex: [['ほん', 'quyển sách'], ['りんご', 'quả táo']] },
}

const KATA: Record<string, KanaInfo> = {
  あ: { tip: 'Như lưỡi rìu (axe) có cán: "a".', ex: [['アイス', 'kem'], ['アニメ', 'phim hoạt hình']] },
  い: { tip: 'Người đứng nghiêng, giống bộ 亻.', ex: [['イギリス', 'nước Anh'], ['インク', 'mực']] },
  う: { tip: 'Như う nhưng có mái nhà phía trên.', ex: [['ウイルス', 'vi-rút'], ['ウール', 'len']] },
  え: { tip: 'Thanh dầm chữ I nằm ngang: "ê".', ex: [['エアコン', 'điều hoà'], ['エレベーター', 'thang máy']] },
  お: { tip: 'Dấu thập có nét chéo, như お viết gọn.', ex: [['オレンジ', 'quả cam'], ['オーケー', 'OK']] },
  か: { tip: 'Như か bỏ dấu phẩy.', ex: [['カメラ', 'máy ảnh'], ['カレー', 'cà ri']] },
  き: { tip: 'Như き bỏ nét cong dưới, còn hai nét ngang và một nét dọc.', ex: [['キロ', 'ki-lô'], ['キス', 'nụ hôn']] },
  く: { tip: 'Mỏ chim cu có mái. Thêm nét ngang là ケ, thêm nét giữa là タ.', ex: [['クラス', 'lớp học'], ['クッキー', 'bánh quy']] },
  け: { tip: 'Như chữ K nghiêng. Dễ nhầm với ク.', ex: [['ケーキ', 'bánh ngọt'], ['ケース', 'cái hộp']] },
  こ: { tip: 'Hai cạnh của chiếc hộp vuông. Dễ nhầm với ユ (nét dưới dài hơn).', ex: [['コーヒー', 'cà phê'], ['コップ', 'cái cốc']] },
  さ: { tip: 'Như さ viết thẳng nét, có hai chân.', ex: [['サッカー', 'bóng đá'], ['サラダ', 'sa-lát']] },
  し: { tip: 'Hai chấm nằm gần ngang, nét dài hất lên từ dưới. Khác ツ (chấm đứng, nét từ trên xuống).', ex: [['シャツ', 'áo sơ mi'], ['シーツ', 'ga trải giường']] },
  す: { tip: 'Người chạy sải chân. Khác ヌ có thêm nét chéo ở giữa.', ex: [['スープ', 'súp'], ['バス', 'xe buýt']] },
  せ: { tip: 'Như せ viết gọn, nét móc bên phải.', ex: [['セーター', 'áo len'], ['セット', 'bộ, suất']] },
  そ: { tip: 'Chấm gần đứng, nét dài vẩy từ trên xuống. Khác ン (nét dài hất lên).', ex: [['ソファ', 'ghế sô-pha'], ['ソース', 'nước sốt']] },
  た: { tip: 'Như ク có thêm một nét ở giữa.', ex: [['タクシー', 'taxi'], ['タオル', 'khăn tắm']] },
  ち: { tip: 'Giống chữ 千 (nghìn). Khác テ (hai nét ngang song song).', ex: [['チーズ', 'phô mai'], ['チケット', 'vé']] },
  つ: { tip: 'Ba nét đều đi từ trên xuống. Khác シ.', ex: [['ツアー', 'chuyến du lịch'], ['シャツ', 'áo sơ mi']] },
  て: { tip: 'Cột ăng-ten TV: hai nét ngang và chân cong.', ex: [['テレビ', 'ti vi'], ['テスト', 'bài kiểm tra']] },
  と: { tip: 'Như と bỏ nét cong dưới, còn cột và một chấm.', ex: [['トマト', 'cà chua'], ['トイレ', 'nhà vệ sinh']] },
  な: { tip: 'Dấu thập lệch sang trái.', ex: [['ナイフ', 'con dao'], ['バナナ', 'quả chuối']] },
  に: { tip: 'Hai gạch ngang, như に bỏ cột trái.', ex: [['テニス', 'quần vợt'], ['ニュース', 'tin tức']] },
  ぬ: { tip: 'Đôi đũa gắp sợi mì. Như ス có thêm nét chéo.', ex: [['カヌー', 'xuồng'], ['ヌードル', 'mì sợi']] },
  ね: { tip: 'Giống bộ 礻 (thị): chấm trên, nét gập và chân.', ex: [['ネクタイ', 'cà vạt'], ['ネット', 'mạng internet']] },
  の: { tip: 'Chỉ một nét phẩy: "No!".', ex: [['ノート', 'quyển vở'], ['ピアノ', 'đàn piano']] },
  は: { tip: 'Hai nét toả ra như tiếng cười "ha".', ex: [['ハンバーガー', 'bánh hamburger'], ['ハム', 'giăm bông']] },
  ひ: { tip: 'Như ひ bẻ góc: một nét ngang và nét gập.', ex: [['コーヒー', 'cà phê'], ['ヒント', 'gợi ý']] },
  ふ: { tip: 'Như ふ mất hết các chấm, chỉ còn nét gập. Khác ワ (có nét dọc bên trái).', ex: [['フランス', 'nước Pháp'], ['フォーク', 'cái nĩa']] },
  へ: { tip: 'Giống hệt へ, chỉ hơi thẳng hơn.', ex: [['ヘリコプター', 'trực thăng'], ['ヘア', 'tóc']] },
  ほ: { tip: 'Như phần bên phải của ほ: dấu thập có hai chấm.', ex: [['ホテル', 'khách sạn'], ['ホーム', 'sân ga']] },
  ま: { tip: 'Nét gập có chấm ở dưới, như mũi tên chỉ xuống. Dễ nhầm với ア.', ex: [['マンガ', 'truyện tranh'], ['マスク', 'khẩu trang']] },
  み: { tip: 'Ba nét chéo nằm song song: "mi".', ex: [['ミルク', 'sữa'], ['ミス', 'lỗi']] },
  む: { tip: 'Cánh tay gập khuỷu: "mu".', ex: [['ゲーム', 'trò chơi'], ['ハム', 'giăm bông']] },
  め: { tip: 'Dấu X đánh dấu. Khác ノ (chỉ một nét).', ex: [['メール', 'thư điện tử'], ['メニュー', 'thực đơn']] },
  も: { tip: 'Như も bỏ nét móc trên, còn hai ngang và một dọc.', ex: [['メモ', 'ghi chú'], ['モデル', 'người mẫu']] },
  や: { tip: 'Như や viết gọn, còn hai nét.', ex: [['タイヤ', 'lốp xe'], ['ダイヤ', 'kim cương']] },
  ゆ: { tip: 'Nét gập và một nét ngang dài ở đáy. Khác コ.', ex: [['ユニフォーム', 'đồng phục'], ['ユーモア', 'hài hước']] },
  よ: { tip: 'Ba nét ngang khép bên phải: "yo".', ex: [['ヨーグルト', 'sữa chua'], ['ヨット', 'thuyền buồm']] },
  ら: { tip: 'Như ら có mái phẳng phía trên.', ex: [['ラジオ', 'radio'], ['カメラ', 'máy ảnh']] },
  り: { tip: 'Giống り: hai nét dọc, nét phải dài.', ex: [['リモコン', 'điều khiển'], ['リボン', 'ruy-băng']] },
  る: { tip: 'Hai chân, chân phải hất lên: "ru".', ex: [['ルール', 'luật lệ'], ['ホテル', 'khách sạn']] },
  れ: { tip: 'Giống chữ L: "re".', ex: [['レストラン', 'nhà hàng'], ['トイレ', 'nhà vệ sinh']] },
  ろ: { tip: 'Ô vuông như chữ 口 (miệng).', ex: [['ロボット', 'người máy'], ['キロ', 'ki-lô']] },
  わ: { tip: 'Như ウ nhưng không có chấm trên. Khác フ (không có nét trái).', ex: [['ワイン', 'rượu vang'], ['ワイシャツ', 'áo sơ mi trắng']] },
  を: { tip: 'Rất hiếm gặp, như フ thêm một nét ngang.', ex: [] },
  ん: { tip: 'Chấm nằm, nét dài hất lên từ dưới. Khác ソ.', ex: [['パン', 'bánh mì'], ['ペン', 'cây bút']] },
}

export const kanaInfo = (h: string, script: Script): KanaInfo => (script === 'h' ? HIRA : KATA)[h] ?? { tip: '', ex: [] }

/** Nhóm chữ dễ nhầm (theo Hiragana gốc) */
const CONFUSE: Record<Script, string[][]> = {
  h: [
    ['さ', 'ち', 'き'],
    ['ぬ', 'め'],
    ['ね', 'れ', 'わ'],
    ['る', 'ろ'],
    ['は', 'ほ', 'け'],
    ['い', 'り'],
    ['ら', 'ち'],
    ['あ', 'お'],
    ['く', 'へ'],
    ['こ', 'に'],
    ['し', 'つ'],
  ],
  k: [
    ['し', 'つ'],
    ['そ', 'ん'],
    ['く', 'け', 'た'],
    ['う', 'わ', 'ふ'],
    ['こ', 'ゆ', 'ろ'],
    ['ぬ', 'す'],
    ['ち', 'て'],
    ['あ', 'ま'],
    ['の', 'め'],
    ['ら', 'を'],
  ],
}

export const confusables = (h: string, script: Script) => [
  ...new Set(CONFUSE[script].filter((g) => g.includes(h)).flatMap((g) => g.filter((x) => x !== h))),
]

/** Cặp dễ nhầm nổi bật trong một hàng (để Tama nhắc) */
export const rowConfusion = (row: KanaRow, script: Script): [string, string] | null => {
  for (const c of rowChars(row)) {
    const other = confusables(c, script)[0]
    if (other) return [c, other]
  }
  return null
}

/** Âm đục, bán đục, âm ghép: bảng tham khảo */
export const EXTRA_GROUPS: { title: string; note: string; rows: [string, string][][] }[] = [
  {
    title: 'Âm đục',
    note: 'Thêm hai chấm ゛ vào góc phải: k→g, s→z, t→d, h→b',
    rows: [
      [['が', 'ga'], ['ぎ', 'gi'], ['ぐ', 'gu'], ['げ', 'ge'], ['ご', 'go']],
      [['ざ', 'za'], ['じ', 'ji'], ['ず', 'zu'], ['ぜ', 'ze'], ['ぞ', 'zo']],
      [['だ', 'da'], ['ぢ', 'ji'], ['づ', 'zu'], ['で', 'de'], ['ど', 'do']],
      [['ば', 'ba'], ['び', 'bi'], ['ぶ', 'bu'], ['べ', 'be'], ['ぼ', 'bo']],
    ],
  },
  {
    title: 'Âm bán đục',
    note: 'Thêm vòng tròn nhỏ ゜ vào hàng は: h→p',
    rows: [[['ぱ', 'pa'], ['ぴ', 'pi'], ['ぷ', 'pu'], ['ぺ', 'pe'], ['ぽ', 'po']]],
  },
  {
    title: 'Âm ghép',
    note: 'Chữ cột i + ゃ ゅ ょ viết nhỏ, đọc liền thành một âm',
    rows: [
      [['きゃ', 'kya'], ['きゅ', 'kyu'], ['きょ', 'kyo']],
      [['しゃ', 'sha'], ['しゅ', 'shu'], ['しょ', 'sho']],
      [['ちゃ', 'cha'], ['ちゅ', 'chu'], ['ちょ', 'cho']],
      [['にゃ', 'nya'], ['にゅ', 'nyu'], ['にょ', 'nyo']],
      [['ひゃ', 'hya'], ['ひゅ', 'hyu'], ['ひょ', 'hyo']],
      [['みゃ', 'mya'], ['みゅ', 'myu'], ['みょ', 'myo']],
      [['りゃ', 'rya'], ['りゅ', 'ryu'], ['りょ', 'ryo']],
      [['ぎゃ', 'gya'], ['ぎゅ', 'gyu'], ['ぎょ', 'gyo']],
      [['じゃ', 'ja'], ['じゅ', 'ju'], ['じょ', 'jo']],
      [['びゃ', 'bya'], ['びゅ', 'byu'], ['びょ', 'byo']],
      [['ぴゃ', 'pya'], ['ぴゅ', 'pyu'], ['ぴょ', 'pyo']],
    ],
  },
  {
    title: 'Âm ngắt & trường âm',
    note: 'っ nhỏ: ngắt một nhịp, gấp đôi phụ âm sau. Katakana kéo dài âm bằng ー',
    rows: [[['きって', 'kitte'], ['がっこう', 'gakkō'], ['おかあさん', 'okāsan'], ['コーヒー', 'kōhī']]],
  },
]
