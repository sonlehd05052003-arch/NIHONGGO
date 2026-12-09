// Danh mục khoá học. Thêm khoá mới:
//   1. Tạo thư mục src/data/courses/<id>/ gồm vocab.json, lessons.json, content.json, jlpt.json, kanji.json
//      (build bằng COURSE=<id> node scripts/build-content.mjs …)
//   2. Thêm một mục vào COURSES bên dưới (status 'soon' nếu mới chỉ muốn hiện thẻ "Đang soạn").
// Tiến độ từ vựng / chữ Hán dùng chung cho mọi khoá (id từ là duy nhất, chữ Hán theo ký tự);
// tiến độ bài kiểm tra / thi thử tách theo khoá nhờ scopePrefix.

export type CourseGroupId = 'jlpt' | 'topic'

export interface CourseGroup {
  id: CourseGroupId
  title: string
  sub: string
}

export const COURSE_GROUPS: CourseGroup[] = [
  { id: 'jlpt', title: 'Luyện thi JLPT', sub: 'Lộ trình theo cấp độ, có bài kiểm tra chương và đề thi thử' },
  { id: 'topic', title: 'Chuyên đề', sub: 'Khoá ngắn tập trung một kỹ năng' },
]

/** Ảnh trong public/images/courses/<tên>.webp */
export type PhotoKey =
  | 'fuji'
  | 'gion'
  | 'shibuya'
  | 'inari'
  | 'torii-kanji'
  | 'yukata'
  | 'bamboo'
  | 'ramen'
  | 'school'
  | 'clock'
  | 'kinkakuji'

export const photoUrl = (key: PhotoKey) => `${import.meta.env.BASE_URL}images/courses/${key}.webp`

/** Vị trí cắt ảnh khi hiện dải hẹp (để không mất chủ thể) */
const PHOTO_POS: Partial<Record<PhotoKey, string>> = {
  yukata: 'center 82%',
  clock: '35% 36%',
  'torii-kanji': 'center 30%',
  school: 'center 55%',
  ramen: 'center 50%',
}
export const photoStyle = (key: PhotoKey) => ({
  backgroundImage: `url(${photoUrl(key)})`,
  ...(PHOTO_POS[key] ? { backgroundPosition: PHOTO_POS[key] } : {}),
})

export const PHOTO_PLACES: Record<PhotoKey, string> = {
  fuji: 'Núi Phú Sĩ',
  gion: 'Gion, Kyoto',
  shibuya: 'Shibuya, Tokyo',
  inari: 'Fushimi Inari, Kyoto',
  'torii-kanji': 'Fushimi Inari, Kyoto',
  yukata: 'Kiyomizu-dera, Kyoto',
  bamboo: 'Arashiyama, Kyoto',
  ramen: 'Ramen',
  school: 'Lớp học tiểu học',
  clock: 'Ginza, Tokyo',
  kinkakuji: 'Kinkaku-ji, Kyoto',
}

/** Ảnh Wikimedia Commons: tác giả · giấy phép (bắt buộc ghi khi dùng CC BY / CC BY-SA) */
export const PHOTO_CREDITS =
  'Ảnh: Wikimedia Commons · Basile Morin (CC BY-SA 4.0), Stjepko Krehula (CC BY 4.0), lumoplank (CC0), ' +
  'David Kernan (CC BY 4.0), MichaelMaggs (CC BY-SA 2.5), Andy Li (CC0), Douglas P. Perkins (CC BY 3.0), ' +
  'Guilhem Vellut (CC BY 2.0).'

export interface CourseDef {
  id: string
  group: CourseGroupId
  /** Nhãn ngắn trên huy hiệu: N5, N4… */
  badge: string
  name: string
  desc: string
  /** open: đủ bài · growing: đang bổ sung · soon: chưa mở (chỉ hiện thẻ) */
  status: 'open' | 'growing' | 'soon'
  photo: PhotoKey
  /** Chữ Nhật trên ảnh bìa */
  glyph: string
  /** Tiền tố khoá tiến độ bài kiểm tra / thi thử. N5 để trống để giữ dữ liệu cũ (u1, mock). */
  scopePrefix: string
  /** Thời gian 3 phần thi thử (phút) và điểm đỗ (thang 180) */
  mockMinutes: [number, number, number]
  passMark: number
  /** Ảnh dải đầu từng chương (theo tên chương); chương không có thì lấy lần lượt từ ảnh mặc định */
  unitPhotos?: Record<string, PhotoKey>
}

export const COURSES: CourseDef[] = [
  {
    id: 'n5',
    group: 'jlpt',
    badge: 'N5',
    name: 'JLPT N5 · Nhập môn',
    desc: 'Từ vựng, chữ Hán, ngữ pháp và bài đọc cơ bản theo chủ đề quen thuộc.',
    status: 'open',
    photo: 'fuji',
    glyph: '日本語',
    scopePrefix: '',
    mockMinutes: [20, 40, 30],
    passMark: 80,
    unitPhotos: {
      'Khởi đầu': 'inari',
      'Con người': 'yukata',
      'Số & thời gian': 'clock',
      'Ăn uống': 'ramen',
      'Nhà cửa': 'gion',
      'Trường học': 'school',
      'Thành phố': 'shibuya',
      'Thiên nhiên': 'fuji',
      'Sở thích': 'bamboo',
      'Động từ': 'kinkakuji',
      'Tính từ': 'torii-kanji',
    },
  },
  {
    id: 'n4',
    group: 'jlpt',
    badge: 'N4',
    name: 'JLPT N4 · Sơ cấp 2',
    desc: 'Gia đình, công việc, đi lại, cảm xúc… với kính ngữ, bị động, sai khiến và các mẫu câu sơ cấp 2.',
    status: 'open',
    photo: 'gion',
    glyph: '毎日',
    scopePrefix: 'n4:',
    mockMinutes: [25, 55, 35],
    passMark: 90,
    unitPhotos: {
      'Cuộc sống hằng ngày': 'bamboo',
      'Gia đình & con người': 'yukata',
      'Công việc': 'shibuya',
      'Ăn uống & mua sắm': 'ramen',
      'Đi lại & du lịch': 'clock',
      'Thiên nhiên & lễ hội': 'fuji',
      'Cảm xúc & học tập': 'school',
      'Sự cố & việc nhà': 'gion',
    },
  },
  {
    id: 'n3',
    group: 'jlpt',
    badge: 'N3',
    name: 'JLPT N3 · Trung cấp',
    desc: 'Cầu nối từ sơ cấp lên trung cấp: đọc hiểu đoạn dài, nghe hội thoại tự nhiên.',
    status: 'soon',
    photo: 'shibuya',
    glyph: '中級',
    scopePrefix: 'n3:',
    mockMinutes: [30, 70, 40],
    passMark: 95,
  },
]

export const DEFAULT_COURSE_ID = 'n5'

export const courseById = (id: string) => COURSES.find((c) => c.id === id)

/** Khoá học được (đã có dữ liệu) */
export const isPlayable = (c: CourseDef) => c.status !== 'soon'

const UNIT_PHOTO_POOL: PhotoKey[] = ['bamboo', 'gion', 'inari', 'fuji', 'kinkakuji', 'yukata', 'shibuya']

export const unitPhoto = (course: CourseDef, unit: string, index: number): PhotoKey =>
  course.unitPhotos?.[unit] ?? UNIT_PHOTO_POOL[index % UNIT_PHOTO_POOL.length]
