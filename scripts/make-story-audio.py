"""
あらすじ（オープニング）とチュートリアルの音声を作る。台本は src/data/story.json。

- ナレーション・主人公の声：Open JTalk（pyopenjtalk）と HTS Voice「Mei」（CC BY 3.0、名古屋工業大学）で読み上げ、
  声を低くして、低い声を重ね、残響を付けて「無駄に壮大」にする
- BGM：弦・合唱・金管・ティンパニ・シンバル風の音を合成（素材は使っていない）
- あらすじは BGM と声を1本にまとめる（字幕と画面の切り替えがずれないように、時刻表も書き出す）

  pip install pyopenjtalk numpy   （ffmpeg も必要）
  python3 scripts/make-story-audio.py

出力：assets/story/*.mp3、src/generated/storyTimeline.json
"""
import json
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = json.loads((ROOT / 'src' / 'data' / 'story.json').read_text(encoding='utf-8'))
OUT = ROOT / 'assets' / 'story'
TIMELINE = ROOT / 'src' / 'generated' / 'storyTimeline.json'
SR = 44100
rng = np.random.default_rng(1759)


# ------------------------------------------------------------------ 声

def resample(x: np.ndarray, sr_from: int, sr_to: int) -> np.ndarray:
    n = int(len(x) * sr_to / sr_from)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)


def tts(text: str, voice: str) -> np.ndarray:
    import pyopenjtalk

    if voice == 'hero':
        # 主人公：少し低め・速め・叫び気味
        x, sr = pyopenjtalk.tts(text, speed=1.12, half_tone=-2.0)
        x = resample(x / 32768.0, sr, SR)
        x = np.tanh(x * 2.2) * 0.9
        return reverb(x, 1.4, 0.22)
    # ナレーター：低い声に、さらに1オクターブ近く低い声を重ねる（映画の予告編ふう）
    a, sr = pyopenjtalk.tts(text, speed=1.18, half_tone=-5.0)
    b, _ = pyopenjtalk.tts(text, speed=1.18, half_tone=-13.0)
    n = max(len(a), len(b))
    a = np.pad(a, (0, n - len(a)))
    b = np.pad(b, (0, n - len(b)))
    x = resample((a * 0.85 + b * 0.45) / 32768.0, sr, SR)
    x = x / (np.abs(x).max() + 1e-9) * 0.9
    return reverb(x, 2.6, 0.3)


def speech_length(x: np.ndarray) -> float:
    """残響を除いた、声が出ている長さ（秒）。"""
    k = int(SR * 0.05)
    level = np.sqrt(np.convolve(x**2, np.ones(k) / k, mode='same'))
    loud = np.where(level > level.max() * 0.25)[0]
    return (loud[-1] if len(loud) else len(x)) / SR


def reverb(x: np.ndarray, seconds: float, wet: float) -> np.ndarray:
    n = int(SR * seconds)
    t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-t * 6.9 / seconds)
    ir = lowpass(ir, 0.25)
    ir[0] = 0
    ir /= np.sqrt((ir**2).sum())
    y = np.pad(fftconvolve(x, ir), (0, 1))[: len(x) + n]
    out = np.pad(x, (0, n)) * (1 - wet) + y * wet * 2.2
    return out


def fftconvolve(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    n = 1 << int(np.ceil(np.log2(len(a) + len(b))))
    return np.fft.irfft(np.fft.rfft(a, n) * np.fft.rfft(b, n), n)[: len(a) + len(b) - 1]


def lowpass(x: np.ndarray, k: float) -> np.ndarray:
    """1次のローパス（k が小さいほどこもる）。"""

    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += k * (v - acc)
        y[i] = acc
    return y


def lowpass_fast(x: np.ndarray, cutoff: float) -> np.ndarray:
    """周波数領域で切るローパス（長い音向け）。"""
    f = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1 / SR)
    f *= 1 / (1 + (freqs / cutoff) ** 4)
    return np.fft.irfft(f, len(x))


# ------------------------------------------------------------------ 楽器

NOTE = {'C': 0, 'C#': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'A': 9, 'Bb': 10, 'B': 11}


def hz(name: str) -> float:
    pitch, octave = name[:-1], int(name[-1])
    return 440.0 * 2 ** ((NOTE[pitch] + 12 * (octave + 1) - 69) / 12)


CHORDS = {
    'Dm': ['D3', 'A3', 'D4', 'F4', 'A4'],
    'Bb': ['Bb2', 'F3', 'Bb3', 'D4', 'F4'],
    'Gm': ['G2', 'D3', 'G3', 'Bb3', 'D4'],
    'A': ['A2', 'E3', 'A3', 'C#4', 'E4'],
    'C': ['C3', 'G3', 'C4', 'E4', 'G4'],
    'F': ['F2', 'C3', 'F3', 'A3', 'C4'],
    'D': ['D3', 'A3', 'D4', 'F#4', 'A4'],
}


def env(n: int, attack: float, release: float) -> np.ndarray:
    e = np.ones(n)
    a = min(n, int(SR * attack))
    r = min(n - a, int(SR * release))
    if a:
        e[:a] = np.linspace(0, 1, a)
    if r:
        e[n - r :] *= np.linspace(1, 0, r)
    return e


def saw(freq: float, n: int, detune: float = 0.0, harmonics: int = 14) -> np.ndarray:
    t = np.arange(n) / SR
    f = freq * (1 + detune)
    vib = 0.004 * np.sin(2 * np.pi * 5.2 * t + rng.random() * 6)
    phase = 2 * np.pi * f * (t + np.cumsum(vib) / SR)
    out = np.zeros(n)
    for k in range(1, harmonics + 1):
        if f * k > 9000:
            break
        out += np.sin(k * phase) / k
    return out


def strings(chord: str, n: int, gain: float = 0.12) -> np.ndarray:
    out = np.zeros(n)
    for note in CHORDS[chord]:
        f = hz(note)
        for d in (-0.004, 0.0, 0.005):
            out += saw(f, n, d, 10)
    return lowpass_fast(out, 2200) * env(n, 0.6, 0.8) * gain / len(CHORDS[chord])


def choir(chord: str, n: int, gain: float = 0.1) -> np.ndarray:
    """「アー」の合唱ふう：倍音の強さを母音っぽく。"""
    t = np.arange(n) / SR
    out = np.zeros(n)
    weights = [1.0, 0.6, 0.9, 0.35, 0.2, 0.12, 0.08]
    for note in CHORDS[chord][2:]:
        f = hz(note)
        for d in (-0.006, 0.0, 0.007):
            vib = 1 + 0.006 * np.sin(2 * np.pi * (4.8 + d * 100) * t)
            ph = 2 * np.pi * f * (1 + d) * np.cumsum(vib) / SR
            for k, w in enumerate(weights, 1):
                out += w * np.sin(k * ph) / k
    return out * env(n, 0.9, 1.0) * gain / 9


def brass(chord: str, n: int, gain: float = 0.16) -> np.ndarray:
    out = np.zeros(n)
    for note in CHORDS[chord][1:4]:
        out += saw(hz(note), n, 0.0, 18) + saw(hz(note), n, 0.003, 18)
    t = np.arange(n) / SR
    bright = lowpass_fast(out, 3800) * (0.55 + 0.45 * np.exp(-t * 3))
    return bright * env(n, 0.04, 0.5) * gain / 3


def timpani(n: int, freq: float = hz('D2'), gain: float = 0.5) -> np.ndarray:
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * freq * t * (1 + 0.15 * np.exp(-t * 18))) * np.exp(-t * 2.8)
    hit = lowpass(rng.standard_normal(n) * np.exp(-t * 60), 0.2)
    return (body + hit * 0.8) * gain


def cymbal(n: int, gain: float = 0.18) -> np.ndarray:
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = x - lowpass_fast(x, 4000)
    return x * np.exp(-t * 1.3) * gain


def roll(n: int, gain: float = 0.35) -> np.ndarray:
    """ティンパニのロール（だんだん大きく）。"""
    out = np.zeros(n)
    step = int(SR * 0.07)
    for i in range(0, n, step):
        k = i / n
        seg = timpani(min(n - i, int(SR * 0.4)), gain=gain * (0.15 + 0.85 * k**2))
        out[i : i + len(seg)] += seg
    return out


def add(dst: np.ndarray, src: np.ndarray, at: float) -> None:
    i = int(at * SR)
    if i >= len(dst):
        return
    m = min(len(src), len(dst) - i)
    dst[i : i + m] += src[:m]


# ------------------------------------------------------------------ あらすじ

def make_story() -> list:
    clips = [tts(s.get('tts', s['text']), s['voice']) for s in SCRIPT['story']]
    lead = 0.4
    starts, t = [], lead
    for s, c in zip(SCRIPT['story'], clips):
        starts.append(t)
        # 残響のしっぽは次の台詞に重ねる（声そのものが終わったところから hold 秒あけて次へ）
        t += max(1.2, speech_length(c)) + s.get('hold', 0.3)
    total = t + 0.3
    n = int(total * SR)
    voice = np.zeros(n)
    for st, c in zip(starts, clips):
        add(voice, c, st)

    music = np.zeros(n)
    plan = {
        'shout': ['Dm'],
        'company': ['Dm', 'Bb'],
        'hero': ['Gm', 'F'],
        'resolve': ['D'],
        'tower': ['Bb', 'C'],
        'enemies': ['Gm', 'A'],
        'goal': ['D'],
    }
    ends = starts[1:] + [total]
    for s, st, en in zip(SCRIPT['story'], starts, ends):
        chords = plan[s['id']]
        seg = (en - st) / len(chords)
        for i, ch in enumerate(chords):
            at = st + i * seg
            m = int((seg + 0.9) * SR)
            add(music, strings(ch, m), at)
            add(music, choir(ch, m, 0.13 if s['id'] in ('goal', 'resolve') else 0.08), at)
        # 場面の変わり目ごとに、金管とティンパニで「ドーン」
        if s['id'] in ('shout', 'company', 'resolve', 'tower', 'goal'):
            add(music, brass(chords[0], int(SR * 1.6), 0.22 if s['id'] in ('shout', 'goal') else 0.14), st)
            add(music, timpani(int(SR * 2.5), hz('D2') if chords[0] in ('Dm', 'D') else hz('A1') * 1.19), st)
        if s['id'] in ('shout', 'goal'):
            add(music, cymbal(int(SR * 3.5)), st)
        if s['id'] == 'enemies':
            # 最後に向けてティンパニのロール
            add(music, roll(int((en - st) * SR)), st)
        if s['id'] == 'goal':
            for k in range(3):
                add(music, brass('D', int(SR * 0.5), 0.2), st + 0.9 + k * 0.32)
            add(music, brass('D', int(SR * (en - st - 1.9)), 0.24), st + 1.9)
    music = reverb(music, 2.4, 0.35)[:n]

    # 声が出ている間だけ音楽を少し下げる
    level = np.abs(voice)
    k = int(SR * 0.25)
    duck = np.convolve(level, np.ones(k) / k, mode='same')
    duck = 1 - 0.45 * np.clip(duck * 12, 0, 1)
    mix = music * duck * 0.9 + voice * 0.95
    fade = int(SR * 1.2)
    mix[-fade:] *= np.linspace(1, 0, fade)
    write_mp3(mix, OUT / 'story.mp3')

    return [
        {'id': s['id'], 'text': s['text'], 'voice': s['voice'], 'start': round(st, 2), 'end': round(en, 2)}
        for s, st, en in zip(SCRIPT['story'], starts, ends)
    ], round(total, 2)


# ------------------------------------------------------------------ チュートリアル

def make_tutorial() -> list:
    # BGM：落ち着いた壮大さ（くり返し再生する）
    bar = 5.0
    prog = ['Dm', 'Bb', 'Gm', 'A']
    loop = bar * len(prog)
    n = int((loop + 3) * SR)
    music = np.zeros(n)
    for i, ch in enumerate(prog):
        m = int((bar + 1.2) * SR)
        add(music, strings(ch, m, 0.1), i * bar)
        add(music, choir(ch, m, 0.07), i * bar)
        add(music, timpani(int(SR * 2), hz('D2') if ch == 'Dm' else hz('A1') * 1.19, 0.22), i * bar)
    music = reverb(music, 2.4, 0.35)
    # 終わりの残響を頭に重ねて、つなぎ目が分からないようにする
    L = int(loop * SR)
    out = music[:L].copy()
    tail = music[L : L + int(3 * SR)]
    out[: len(tail)] += tail
    write_mp3(out * 0.8, OUT / 'tutorial_bgm.mp3')

    pages = []
    for p in SCRIPT['tutorial']:
        c = tts(p.get('tts', p['text']), p['voice'])
        write_mp3(c * 0.95, OUT / f"tutorial_{p['id']}.mp3")
        pages.append({'id': p['id'], 'text': p['text'], 'duration': round(len(c) / SR, 2)})
    return pages


def write_mp3(x: np.ndarray, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    peak = np.abs(x).max()
    if peak > 0.98:
        x = x / peak * 0.98
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        tmp = f.name
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', str(SR), '-codec:a', 'libmp3lame', '-b:a', '96k', str(path)], check=True)
    Path(tmp).unlink()
    print(f'{path.relative_to(ROOT)}  {len(x) / SR:.1f}s')


def main() -> None:
    story, total = make_story()
    tutorial = make_tutorial()
    TIMELINE.parent.mkdir(parents=True, exist_ok=True)
    TIMELINE.write_text(
        json.dumps({'_comment': 'scripts/make-story-audio.py が作るファイル。手で書き換えないでください。', 'storyDuration': total, 'story': story, 'tutorial': tutorial}, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )
    print(f'あらすじ {total:.1f} 秒')


if __name__ == '__main__':
    main()
