import React, { useEffect, useMemo, useState } from 'react'
import { Trophy, RotateCcw, ArrowLeft, Zap } from 'lucide-react'
import { Mascot } from '@/components/mascot/Mascot'
import { Button } from '@/components/ui/Button'
import { Confetti } from '@/components/ui/Confetti'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useProgress } from '@/hooks/useProgress'
import { useBackLayer } from '@/hooks/useBackLayer'
import { VOCABULARY, buildDeck } from '@/services/vocabularyService'
import { LEVEL } from '@/services/course'
import { sfx } from '@/services/sound'
import { FISH_KING } from '@/services/achievements'
import { ROMAJI, ROWS, rowChars, inScript, type Script } from '@/features/kana/kanaData'
import { KANA_KEY, type KanaProgress } from '@/features/kana/KanaPage'
import { WordRow } from '@/features/study/shared'
import type { VocabularyItem } from '@/types'
import { BEST_KEY, GAMES, GAME_ART, bestText, gameMeta, gameXp, isBetter, type Bests, type GameId, type GameResult } from './games'
import { FishGame } from './FishGame'
import { RainGame } from './RainGame'
import { MemoryGame, PAIRS } from './MemoryGame'
import { TrueFalseGame } from './TrueFalseGame'
import './Games.css'

type SetId = 'learned' | 'hard' | 'starred' | 'random'
const KANA_STEPS = 4

/** Bộ chữ cho Mưa kana: các hàng đã học xong ở khoá Kana; chưa đủ thì dùng hàng あ・か */
function kanaPool(p: KanaProgress): { chars: string[]; label: string } {
  const learned = (s: Script) =>
    ROWS.flatMap((r, i) => ((p[s]?.[i] ?? 0) >= KANA_STEPS ? rowChars(r).map((c) => inScript(c, s)) : []))
  const h = learned('h')
  const k = learned('k')
  const chars = [...h, ...k]
  if (chars.length >= 5)
    return { chars, label: h.length && k.length ? 'Kana đã học' : h.length ? 'Hiragana đã học' : 'Katakana đã học' }
  return { chars: [...rowChars(ROWS[0]), ...rowChars(ROWS[1])], label: 'Hàng あ・か' }
}

interface Play {
  game: GameId
  words: VocabularyItem[]
  key: number
}

/** Tab Trò chơi trong Tự luyện: chọn bộ từ, chọn trò, kỷ lục */
export const GamesView: React.FC<{ tabs: React.ReactNode }> = ({ tabs }) => {
  const { progress, addXp } = useProgress()
  const [setId, setSetId] = useLocalStorage<SetId>('nihongo_game_set', 'learned')
  const [bests, setBests] = useLocalStorage<Bests>(BEST_KEY, {})
  const [kanaProg] = useLocalStorage<KanaProgress>(KANA_KEY, { h: [], k: [] })
  const [play, setPlay] = useState<Play | null>(null)
  const [result, setResult] = useState<(GameResult & { xp: number; record: boolean; prev?: number }) | null>(null)

  const close = () => {
    setPlay(null)
    setResult(null)
  }
  useBackLayer(!!play || !!result, close, 4)
  // Mỗi lần vào ván / màn kết quả: cuộn lên đầu
  const screen = play ? `p${play.key}` : result ? 'r' : 'lobby'
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [screen])

  const sets = useMemo(() => {
    const learned = buildDeck([], 'learned', progress)
    return [
      { id: 'learned' as const, label: 'Từ đã học', words: learned },
      { id: 'hard' as const, label: 'Từ hay sai', words: buildDeck([], 'hard', progress) },
      { id: 'starred' as const, label: 'Đã gắn sao', words: buildDeck([], 'starred', progress) },
      { id: 'random' as const, label: `Ngẫu nhiên ${LEVEL}`, words: VOCABULARY },
    ]
  }, [progress])
  const cur = sets.find((s) => s.id === setId) ?? sets[3]
  // Bộ đang chọn chưa có đủ từ cho trò nào thì dùng ngẫu nhiên
  useEffect(() => {
    if (cur.words.length < 4 && setId !== 'random') setSetId('random')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const kana = useMemo(() => kanaPool(kanaProg), [kanaProg])

  const start = (game: GameId) => {
    setResult(null)
    setPlay({ game, words: cur.words, key: Date.now() })
  }

  const end = (r: Omit<GameResult, 'game'>) => {
    if (!play) return
    const game = play.game
    const xp = gameXp(game, r.score, PAIRS)
    if (xp > 0) addXp(xp)
    const prev = bests[game]
    const scored = game === 'cards' || r.score > 0
    const record = scored && isBetter(game, r.score, prev)
    if (record) setBests((b) => ({ ...b, [game]: r.score }))
    setResult({ ...r, game, xp, record, prev })
    setPlay(null)
  }

  if (play) {
    const common = { words: play.words, onEnd: end, onExit: close }
    return (
      <div className="gm-stage">
        {play.game === 'fish' && <FishGame key={play.key} {...common} />}
        {play.game === 'rain' && <RainGame key={play.key} chars={kana.chars} label={kana.label} onEnd={end} onExit={close} />}
        {play.game === 'cards' && <MemoryGame key={play.key} {...common} />}
        {play.game === 'tf' && <TrueFalseGame key={play.key} {...common} />}
      </div>
    )
  }

  if (result) return <ResultCard r={result} onAgain={() => start(result.game)} onBack={close} />

  return (
    <>
      <header className="ss-head gm-head">
        <span>Tự luyện · Trò chơi</span>
        <h1>Chơi mà học</h1>
      </header>
      {tabs}
      <div className="ss-layout">
        <div className="ss-main">
          <section className="ss-card">
            <h2 className="ss-step">Chơi với bộ từ nào?</h2>
            <div className="chip-group gm-sets">
              {sets.map((s) => (
                <button
                  key={s.id}
                  className={`chip ${cur.id === s.id ? 'active' : ''}`}
                  onClick={() => setSetId(s.id)}
                  disabled={s.words.length < 4}
                  title={s.words.length < 4 ? 'Chưa đủ 4 từ' : undefined}
                >
                  {s.label} · {s.words.length}
                </button>
              ))}
            </div>
            <span className="gm-kana-note">
              Mưa kana dùng chữ của khoá Kana: <b lang="ja">{kana.label}</b> · {kana.chars.length} chữ
            </span>
          </section>

          <div className="gm-grid">
            {GAMES.map((g) => {
              const need = g.minWords
              const enough = g.id === 'rain' || cur.words.length >= need
              return (
                <article key={g.id} className="gm-card-game" style={{ '--gbg': g.bg, '--gfg': g.fg } as React.CSSProperties}>
                  <div className="gm-art" onClick={() => enough && start(g.id)} aria-hidden="true" dangerouslySetInnerHTML={{ __html: GAME_ART[g.id] }} />
                  <div className="gm-card-body">
                    <b>{g.title}</b>
                    <span>{g.desc}</span>
                    <div className="gm-card-foot">
                      <span className="gm-best">
                        <Trophy size={15} /> Kỷ lục: {bestText(g.id, bests[g.id])}
                      </span>
                      <button className="gm-go" onClick={() => start(g.id)} disabled={!enough}>
                        Chơi
                      </button>
                    </div>
                    {!enough && <span className="gm-need">Cần ít nhất {need} từ, hãy chọn bộ khác</span>}
                  </div>
                </article>
              )
            })}
          </div>
        </div>

        <aside className="ss-side">
          <section className="ss-card ss-start">
            <Mascot mood="hello" size={130} />
            <p className="ss-bubble">
              Mỗi ván chỉ 1–2 phút. Từ nào bạn trả lời sai sẽ được đưa vào <b>Ôn tập</b> giúp bạn.
            </p>
          </section>
          <section className="ss-card gm-records">
            <h2>Kỷ lục của bạn</h2>
            {GAMES.map((g) => (
              <div key={g.id} className="gm-rec">
                <i style={{ background: g.fg }} />
                <span>{g.title}</span>
                <b>{bestText(g.id, bests[g.id])}</b>
              </div>
            ))}
            <span className="gm-rec-note">Chỉ so với chính bạn, không có bảng xếp hạng.</span>
          </section>
        </aside>
      </div>
    </>
  )
}

/** Tama câu cá: báo mở huy hiệu "Vua câu cá", hoặc còn bao nhiêu con cá nữa */
const FishKing: React.FC<{ score: number; prev?: number }> = ({ score, prev = 0 }) => {
  if (prev >= FISH_KING) return null
  if (score >= FISH_KING)
    return (
      <div className="gm-badge-unlock" role="status">
        <span className="gm-badge-icon" aria-hidden="true">
          🐟
        </span>
        <span>
          <small>Mở huy hiệu mới</small>
          <b>Vua câu cá</b>
          <span>Đạt {FISH_KING} con cá trong Tama câu cá. Xem ở trang Thành tích.</span>
        </span>
      </div>
    )
  const best = Math.max(prev, score)
  return (
    <div className="gm-badge-next">
      <span className="gm-badge-icon locked" aria-hidden="true">
        🐟
      </span>
      <span>
        Còn <b>{FISH_KING - best} con cá</b> nữa là mở huy hiệu <b>Vua câu cá</b>
        <span className="gm-badge-bar">
          <i style={{ width: `${(best / FISH_KING) * 100}%` }} />
        </span>
      </span>
    </div>
  )
}

const ResultCard: React.FC<{
  r: GameResult & { xp: number; record: boolean; prev?: number }
  onAgain: () => void
  onBack: () => void
}> = ({ r, onAgain, onBack }) => {
  const g = gameMeta(r.game)
  useEffect(() => {
    if (r.record) sfx.complete()
  }, [r.record])
  const scoreLabel = r.game === 'cards' ? 'lượt' : g.unit
  return (
    <div className="gm-result" style={{ '--gbg': g.bg, '--gfg': g.fg } as React.CSSProperties}>
      {r.record && <Confetti />}
      <Mascot mood={r.record ? 'happy' : r.score > 0 ? 'hello' : 'oops'} size={140} />
      <span className="gm-result-game">{g.title}</span>
      <div className="gm-result-score">
        <b>{r.score}</b> {scoreLabel}
      </div>
      {r.note && <span className="gm-result-note">{r.note}</span>}
      <div className="gm-result-tags">
        {r.record ? (
          <span className="gm-tag gold">
            <Trophy size={15} /> Kỷ lục mới!{r.prev !== undefined && <> (trước: {bestText(r.game, r.prev)})</>}
          </span>
        ) : (
          r.prev !== undefined && (
            <span className="gm-tag">
              <Trophy size={15} /> Kỷ lục: {bestText(r.game, r.prev)}
            </span>
          )
        )}
        {r.xp > 0 && (
          <span className="gm-tag xp">
            <Zap size={15} /> +{r.xp} XP
          </span>
        )}
      </div>
      {r.game === 'fish' && <FishKing score={r.score} prev={r.prev} />}
      <div className="gm-result-actions">
        <Button variant="primary" icon={<RotateCcw size={16} />} onClick={onAgain}>
          Chơi lại
        </Button>
        <Button variant="outline" icon={<ArrowLeft size={16} />} onClick={onBack}>
          Chọn trò khác
        </Button>
      </div>
      {r.wrong.length > 0 && (
        <div className="gm-result-list">
          <h3>Đã đưa vào Ôn tập · {r.wrong.length} từ</h3>
          {r.wrong.map((w) => (
            <WordRow key={w.id} word={w} />
          ))}
        </div>
      )}
      {r.missed && r.missed.length > 0 && (
        <div className="gm-result-list">
          <h3>Chữ để rơi · ôn lại nhé</h3>
          <div className="gm-missed">
            {r.missed.map((c) => (
              <span key={c}>
                <b lang="ja">{c}</b>
                {ROMAJI[c.replace(/[ァ-ヶ]/g, (k) => String.fromCharCode(k.charCodeAt(0) - 0x60))]}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
