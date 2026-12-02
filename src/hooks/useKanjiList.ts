import { useEffect, useState } from 'react'
import { loadKanji, type KanjiItem } from '@/services/kanji'

/** Toàn bộ chữ Hán (tải lười); null khi đang tải */
export function useKanjiList(): KanjiItem[] | null {
  const [all, setAll] = useState<KanjiItem[] | null>(null)
  useEffect(() => {
    let alive = true
    loadKanji().then((v) => alive && setAll(v))
    return () => {
      alive = false
    }
  }, [])
  return all
}
