// Lộ trình bài học khoá N4: [chương, tên bài, [từ khoá]] — từ khoá = kanji (hoặc kana nếu không có kanji).
// Từ đã có trong src/data/courses/n4/vocab.json giữ nguyên id; từ mới lấy từ scripts/n4/riki-vocab.json.
// Chạy: node scripts/n4/build-vocab.mjs
export const LESSONS = [
  ['Cuộc sống hằng ngày', 'Sở thích & điều mình giỏi', '趣味 興味 集める 釣り 踊る 小説 漫画 美術 運動 水泳 得意 苦手 特に'],
  ['Cuộc sống hằng ngày', 'Thói quen mỗi ngày', '習慣 生活 起こす 寝坊 準備 片付ける 忘れ物 遅れる 間に合う 急ぐ 通う 必ず 遅刻'],
  ['Cuộc sống hằng ngày', 'Kế hoạch & dự định', '予定 計画 留学 将来 決める 予約 出発 試験 受ける 続ける やめる 引っ越す 都合'],
  ['Cuộc sống hằng ngày', 'Sức khoẻ & lời khuyên', '具合 熱 注射 怪我 治る 入院 退院 無理 気をつける 必要 規則 守る 太る'],

  ['Gia đình & con người', 'Gia đình', '親 母親 父親 夫 ご主人 妻 息子 娘 伯父 伯母 孫 産まれる 亡くなる 離婚する'],
  ['Gia đình & con người', 'Cơ thể', '体 顔 髪 ひげ 首 喉 腕 指 胸 腰 お尻 背中 骨'],
  ['Gia đình & con người', 'Ngoại hình & sức khoẻ', '咳 風邪を引く 気分が悪い 眠い 痩せる ダイエットする 化粧する 着替える 似合う 似る 頭がいい 気持ちがいい'],
  ['Gia đình & con người', 'Tính cách', '先輩 後輩 男性 女性 優しい 厳しい 真面目な 親切な 意地悪な けちな 熱心な 丁寧な 失礼な もてる'],

  ['Công việc', 'Nghề nghiệp', '社長 部長 課長 同僚 歯医者 警察 店員 駅員 会社員 銀行員 運転手 歌手 務める'],
  ['Công việc', 'Đi xin việc', 'アルバイト 面接 履歴書 書類 給料 緊張する 合格する 落ちる 頑張る 諦める 決まる 紹介する 挨拶する'],
  ['Công việc', 'Ở văn phòng', '出張 会議 出席する 連絡する 確認する 相談する 説明する 案内する 知らせる 伝える 届ける メモする 送る'],
  ['Công việc', 'Thương mại & thế giới', '貿易 輸入する 輸出する 生産する 競争する 運ぶ 国民 市民 世界 アジア ヨーロッパ 北アメリカ 南アメリカ'],

  ['Ăn uống & mua sắm', 'Bữa ăn', '朝食 昼食 夕食 和食 洋食 米 鶏肉 玉ねぎ 人参 茄子 スープ サラダ サンドイッチ ケーキ'],
  ['Ăn uống & mua sắm', 'Nấu ăn & gọi món', 'お湯 沸かす 沸く 焼く 噛む 苦い 硬い 柔らかい 注文する 払う 足りる 残る 十分な 無駄な'],
  ['Ăn uống & mua sắm', 'Quần áo & phụ kiện', '和服 スーツ ドレス 下着 マフラー 手袋 ブーツ スニーカー ハイヒール サンダル 指輪 アクセサリー 銀色'],
  ['Ăn uống & mua sắm', 'Mua sắm & chọn đồ', '選ぶ 比べる 探す 見つける 見つかる 包む 珍しい 特別な 有名な すごい 素晴らしい 美しい 貧乏な 楽な'],

  ['Đi lại & du lịch', 'Phương tiện', '乗り物 船 新幹線 普通 急行 特急 救急車 消防車 乗り換える 運転する 込む 交通渋滞'],
  ['Đi lại & du lịch', 'Trên đường phố', '信号 道路 交通 工事中 安全な 危険な 進む 向かう 戻る 寄る 道に迷う ぶつかる 滑る'],
  ['Đi lại & du lịch', 'Đưa đón & du lịch', '迎えに行く 迎えに来る 連れて行く 泊まる 北東 北西 南東 南西 景色 用意する お世話になる 楽しむ 写す'],

  ['Thiên nhiên & lễ hội', 'Thiên nhiên & thời tiết', '空気 湖 林 森 光 音 太陽 雲 季節 天気予報 梅雨 深い 浅い'],
  ['Thiên nhiên & lễ hội', 'Cây cối & con vật', '子犬 子猫 小鳥 咲く 植える 育てる 世話をする 聞こえる 見える 動く 逃げる 捕まえる 怖い'],
  ['Thiên nhiên & lễ hội', 'Lễ hội & sự kiện', '展覧会 コンサート 結婚式 運動会 お祭り 花火大会 クリスマス 飾る 誘う 感動する 描く 編む'],
  ['Thiên nhiên & lễ hội', 'Thể thao & giải trí', 'ゲーム アニメ テニス サッカー バスケットボール ゴルフ 野球 卓球 勝つ 負ける 蹴る 打つ'],

  ['Cảm xúc & học tập', 'Vui buồn', '嬉しい 悲しい 寂しい 幸せな 残念な 羨ましい 恥ずかしい 泣く 笑う 落ち込む がっかりする 驚く 安心する'],
  ['Cảm xúc & học tập', 'Cư xử & quan hệ', '心配する 我慢する 遠慮する 尊敬する 褒める 叱る 怒る 謝る 嘘をつく 信じる 付き合う 虐める ひどい'],
  ['Cảm xúc & học tập', 'Học tập & nghiên cứu', '入学する 卒業する 復習する 研究する 調べる 考える 訳す 間違える 正しい 複雑な 失敗する 慣れる 役に立つ'],

  ['Sự cố & việc nhà', 'Sự cố', '壊す 壊れる 落とす 汚す 汚れる 盗む 殴る なくなる 倒れる 助ける 助かる 騒ぐ 変な めちゃくちゃな'],
  ['Sự cố & việc nhà', 'Việc nhà & đồ đạc', '置く 掛ける 押す 触る 拾う 捨てる 直す 磨く 下ろす 建てる 手伝う くれる 踏む 気がつく'],
  ['Sự cố & việc nhà', 'Thay đổi & thời điểm', '変わる 変える 捕まる 駄目な きっと やっと さっき もうすぐ たいてい ほとんど'],
].map(([unit, title, keys]) => [unit, title, keys.split(' ')])

/** Từ trên riki không đưa vào khoá (đã có dạng khác trong khoá) */
export const UNUSED = ['気を付ける', '心配な', '釣る']
