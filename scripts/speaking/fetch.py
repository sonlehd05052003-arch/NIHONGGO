"""Tải phụ đề tiếng Nhật (kèm mốc thời gian) của video kênh Nhật Ngữ 365 để làm bài Luyện nói.

Cần: pip install yt-dlp
Dùng:  python scripts/speaking/fetch.py <video_id> [<video_id> ...]
Ra:    scripts/speaking/raw/<id>.json  = { id, title, duration, chapters, track, lines: [{t, d, text}] }
       (t, d tính bằng giây; mỗi dòng là một sự kiện phụ đề đã bỏ dòng trống / [音楽])

File raw chỉ là nguyên liệu: bước soạn (chia hội thoại, vai, furigana, dịch) ghi ra src/data/speaking/<id>.json.
"""
import json
import pathlib
import re
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).parent
RAW = ROOT / 'raw'
RAW.mkdir(exist_ok=True)

END = re.compile(r'[。？?！!」』]$')


def events(path):
    data = json.loads(path.read_text(encoding='utf-8'))
    out = []
    for e in data.get('events', []):
        if not e.get('segs'):
            continue
        text = ''.join(s.get('utf8', '') for s in e['segs']).replace('\n', ' ').strip()
        if not text or re.fullmatch(r'\[[^\]]*\]', text):
            continue
        out.append({'t': round(e['tStartMs'] / 1000, 2), 'd': round(e.get('dDurationMs', 0) / 1000, 2), 'text': text})
    return out


def score(lines):
    """Tỉ lệ dòng kết thúc bằng dấu câu: phụ đề do kênh gõ thường > 0.85, phụ đề tự động cắt câu lung tung"""
    body = [l for l in lines if not re.fullmatch(r'\d+', l['text'])]
    return sum(1 for l in body if END.search(l['text'])) / max(1, len(body))


def fetch(vid):
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(
            [sys.executable, '-m', 'yt_dlp', '-q', '--no-warnings', '--skip-download', '--write-subs', '--write-auto-subs',
             '--sub-langs', 'ja,ja-orig', '--sub-format', 'json3', '--write-info-json',
             '-o', f'{tmp}/%(id)s.%(ext)s', '--', vid],
            check=True,
        )
        info = json.loads(pathlib.Path(tmp, f'{vid}.info.json').read_text(encoding='utf-8'))
        best = None
        for track in ('ja', 'ja-orig'):
            p = pathlib.Path(tmp, f'{vid}.{track}.json3')
            if p.exists():
                lines = events(p)
                if lines and (best is None or score(lines) > best[2]):
                    best = (track, lines, score(lines))
    if not best:
        print(f'{vid}: không có phụ đề tiếng Nhật')
        return
    out = {
        'id': vid,
        'title': info['title'],
        'duration': info['duration'],
        'chapters': [{'t': c['start_time'], 'title': c['title']} for c in info.get('chapters') or []],
        'track': best[0],
        'clean': round(best[2], 2),
        'lines': best[1],
    }
    (RAW / f'{vid}.json').write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'{vid}: {len(best[1])} dòng, phụ đề {best[0]}, độ sạch {best[2]:.2f} · {info["title"]}')


if __name__ == '__main__':
    for v in sys.argv[1:]:
        fetch(v)
