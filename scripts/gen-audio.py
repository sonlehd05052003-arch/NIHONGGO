"""
Tạo file âm thanh cho chế độ "Ôn bằng tai" (nghe được cả khi khoá màn hình).

Giọng đọc: Microsoft Edge neural TTS qua thư viện edge-tts (miễn phí, không cần tài khoản).
  ja-JP-NanamiNeural (tiếng Nhật), vi-VN-HoaiMyNeural (tiếng Việt)

Cài:   pip install edge-tts          (cần thêm ffmpeg trong PATH để nén nhỏ file — không bắt buộc)
Chạy:  python scripts/gen-audio.py [tuỳ chọn]
  --course n5,n4    chỉ làm các khoá này (mặc định: mọi khoá trong src/data/courses)
  --only n5-1,n5-2  chỉ làm các từ này
  --limit 20        chỉ làm tối đa 20 từ (để thử)
  --force           tạo lại kể cả file đã có
  --jobs 6          số yêu cầu chạy song song

Mỗi từ có 6 đoạn, lưu ở public/audio/<id>.<loại>.mp3:
  w  = từ tiếng Nhật         ws = từ tiếng Nhật đọc chậm      m  = nghĩa tiếng Việt
  e  = câu ví dụ tiếng Nhật  es = câu ví dụ đọc chậm          ev = nghĩa câu ví dụ
Danh sách cho app: src/data/audio.json  { id: mã phiên bản } — mã đổi khi chữ hoặc giọng đọc đổi,
nên sửa nghĩa / câu ví dụ rồi chạy lại là script tự tạo lại đúng những từ đó.
Lỗi mạng giữa chừng: chạy lại lệnh cũ là làm tiếp các từ còn thiếu.
"""

import argparse
import asyncio
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COURSES_DIR = ROOT / "src" / "data" / "courses"
OUT_DIR = ROOT / "public" / "audio"
MANIFEST = ROOT / "src" / "data" / "audio.json"

VOICE_JA = "ja-JP-NanamiNeural"
VOICE_VI = "vi-VN-HoaiMyNeural"
SLOW = "-25%"
# Đổi số này để buộc tạo lại toàn bộ (ví dụ khi đổi cách nén)
FORMAT_VERSION = 1


def ruby_plain(s: str) -> str:
    """{漢字|かな} → 漢字 (giọng neural đọc câu có kanji tự nhiên hơn đọc toàn kana)"""
    return re.sub(r"\{([^|{}]+)\|[^{}]+\}", r"\1", s)


def vi_speech(s: str) -> str:
    """Giống viSpeech trong ListenMode.tsx: bỏ ghi chú trong ngoặc, ";" "/" → dấu phẩy"""
    s = re.sub(r"\([^)]*\)", "", s)
    s = re.sub(r"\s*[;/]\s*", ", ", s)
    return re.sub(r"\s+", " ", s).strip()


def clips_for(word: dict, example: dict | None) -> dict[str, tuple[str, str, str]]:
    """loại → (chữ, giọng, tốc độ)"""
    kana = word["kana"].split("、")[0]
    out = {
        "w": (kana, VOICE_JA, "+0%"),
        "ws": (kana, VOICE_JA, SLOW),
        "m": (vi_speech(word["meaningVi"]), VOICE_VI, "+0%"),
    }
    if example:
        jp = ruby_plain(example["jp"])
        out["e"] = (jp, VOICE_JA, "+0%")
        out["es"] = (jp, VOICE_JA, SLOW)
        out["ev"] = (example["vi"], VOICE_VI, "+0%")
    return out


def version_of(clips: dict) -> str:
    raw = json.dumps([FORMAT_VERSION, sorted(clips.items())], ensure_ascii=False)
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()[:8]


HAS_FFMPEG = shutil.which("ffmpeg") is not None


def compress(src: Path, dst: Path) -> None:
    """Mono 24 kHz 40 kbps, cắt bớt khoảng lặng hai đầu. Không có ffmpeg thì giữ nguyên file."""
    if not HAS_FFMPEG:
        src.replace(dst)
        return
    trim = "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(src), "-af", trim, "-ac", "1", "-ar", "24000", "-b:a", "40k", str(dst)],
        check=True,
    )
    src.unlink()


async def synth(text: str, voice: str, rate: str, dst: Path) -> None:
    import edge_tts

    tmp = dst.with_suffix(".raw.mp3")
    for attempt in range(4):
        try:
            await edge_tts.Communicate(text, voice, rate=rate).save(str(tmp))
            if tmp.stat().st_size < 500:
                raise RuntimeError("file rỗng")
            await asyncio.to_thread(compress, tmp, dst)
            return
        except Exception as e:  # noqa: BLE001 — mạng chập chờn: thử lại
            if attempt == 3:
                raise RuntimeError(f"{dst.name}: {e}") from e
            await asyncio.sleep(2 * (attempt + 1))


async def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--course")
    ap.add_argument("--only")
    ap.add_argument("--limit", type=int)
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--jobs", type=int, default=6)
    args = ap.parse_args()

    try:
        import edge_tts  # noqa: F401
    except ImportError:
        sys.exit("Thiếu thư viện edge-tts. Cài bằng:  pip install edge-tts")
    if not HAS_FFMPEG:
        print("! Không thấy ffmpeg: file sẽ không được nén (nặng hơn khoảng 1,5 lần).")

    courses = args.course.split(",") if args.course else sorted(p.name for p in COURSES_DIR.iterdir() if (p / "vocab.json").exists())
    only = set(args.only.split(",")) if args.only else None
    manifest: dict[str, str] = json.loads(MANIFEST.read_text("utf-8")) if MANIFEST.exists() else {}
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    todo: list[tuple[str, dict, str]] = []
    for c in courses:
        vocab = json.loads((COURSES_DIR / c / "vocab.json").read_text("utf-8"))
        content_file = COURSES_DIR / c / "content.json"
        examples = json.loads(content_file.read_text("utf-8")).get("examples", {}) if content_file.exists() else {}
        for w in vocab:
            if only and w["id"] not in only:
                continue
            clips = clips_for(w, examples.get(w["id"]))
            ver = version_of(clips)
            files_ok = all((OUT_DIR / f"{w['id']}.{k}.mp3").exists() for k in clips)
            if not args.force and manifest.get(w["id"]) == ver and files_ok:
                continue
            todo.append((w["id"], clips, ver))
    if args.limit:
        todo = todo[: args.limit]
    print(f"Cần tạo âm thanh cho {len(todo)} từ ({sum(len(c) for _, c, _ in todo)} đoạn).")

    sem = asyncio.Semaphore(args.jobs)
    done = 0
    failed: list[str] = []

    async def one(wid: str, clips: dict, ver: str) -> None:
        nonlocal done
        async with sem:
            try:
                for kind, (text, voice, rate) in clips.items():
                    await synth(text, voice, rate, OUT_DIR / f"{wid}.{kind}.mp3")
                manifest[wid] = ver
            except Exception as e:  # noqa: BLE001
                failed.append(f"{wid}: {e}")
                manifest.pop(wid, None)
            done += 1
            if done % 20 == 0 or done == len(todo):
                print(f"  {done}/{len(todo)}")
                # Lưu dần để dừng giữa chừng không mất phần đã làm
                MANIFEST.write_text(json.dumps(dict(sorted(manifest.items())), ensure_ascii=False, indent=0) + "\n", "utf-8")

    await asyncio.gather(*(one(*t) for t in todo))
    MANIFEST.write_text(json.dumps(dict(sorted(manifest.items())), ensure_ascii=False, indent=0) + "\n", "utf-8")
    if failed:
        print(f"Lỗi {len(failed)} từ (chạy lại để thử tiếp):")
        for f in failed[:20]:
            print("  ", f)
    size = sum(p.stat().st_size for p in OUT_DIR.glob("*.mp3")) / 1e6
    print(f"Xong. {len(manifest)} từ có âm thanh, tổng {size:.1f} MB ở public/audio/")


if __name__ == "__main__":
    asyncio.run(main())
