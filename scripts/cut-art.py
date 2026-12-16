"""
リアクション素材セット（art-source/teiji_taisha_reaction_set.png）から、各素材を個別の PNG に切り出す。
原本は変更しない。人物は背景を除去して透過 PNG にする（rembg を使用）。

  pip install "rembg[cpu]" pillow numpy
  python3 scripts/cut-art.py

座標は素材セットの画像（1536×1024）に合わせたもの。素材セットを差し替えたら座標を直す。
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'art-source' / 'teiji_taisha_reaction_set.png'
OUT = ROOT / 'assets' / 'art'

# 人物（左, 上, 右, 下）。model：背景除去のモデル（服と背景の色が近いものは人物専用モデルの方がよく切れる）
PEOPLE = {
    'Characters/Boss/boss_angry': (343, 57, 526, 358),
    'Characters/Boss/boss_shocked': (530, 57, 712, 358),
    'Characters/Boss/boss_smile': (712, 50, 906, 358),
    'Characters/Boss/boss_crying': (906, 47, 1135, 358),
    'Characters/President/president_stern': (1141, 63, 1331, 358),
    'Characters/President/president_shout': (1335, 56, 1530, 358),
    'Characters/DepartmentManager/manager_paper_attack': (16, 421, 204, 698, 'u2net_human_seg'),
    'Characters/DepartmentManager/manager_shout': (208, 414, 403, 698),
    'Characters/Coworker/coworker_betrayal': (412, 422, 598, 698),
    'Characters/Coworker/coworker_gasp': (603, 416, 782, 698),
    'Characters/Client/client_phone_attack': (787, 420, 962, 698),
    'Characters/Client/client_phone_smile': (968, 424, 1132, 698),
    'Characters/ExhaustedBoss/exhausted_boss_crying': (1142, 419, 1333, 698, 'u2net_human_seg'),
    'Characters/ExhaustedBoss/exhausted_boss_despair': (1338, 422, 1532, 698),
    'Characters/Extra/executive_thinking': (13, 762, 190, 1009),
    'Characters/Extra/hr_thumbs_up': (194, 760, 388, 1009),
    'Characters/Extra/headband_salesman': (394, 762, 585, 1009),
    'Characters/Extra/chicken_costume': (589, 755, 760, 1009),
}
# 白い背景の上の小物（白を透過にする）
ITEMS = {
    'UI/Items/alarm_clock': (1136, 780, 1278, 984),
    'UI/Items/overtime_papers': (1278, 780, 1404, 984),
    'UI/Stamps/no_leave_stamp': (1404, 780, 1533, 984),
}
# 背景（透過しない）
BACKGROUNDS = {
    'Effects/Background/building_sky': (770, 767, 942, 1007),
    'Effects/Background/office_papers': (954, 767, 1124, 1007),
}


def trim(im: Image.Image, pad: int = 2) -> Image.Image:
    a = np.asarray(im.getchannel('A'))
    ys, xs = np.where(a > 16)
    if len(xs) == 0:
        return im
    return im.crop((max(0, xs.min() - pad), max(0, ys.min() - pad), min(im.width, xs.max() + pad + 1), min(im.height, ys.max() + pad + 1)))


def fade_bottom(im: Image.Image, ratio: float = 0.14) -> Image.Image:
    """素材の下端（タイルで切れている胸元）を、なめらかに透明にする。"""
    a = np.asarray(im.getchannel('A')).astype(np.float32)
    h = a.shape[0]
    n = max(1, int(h * ratio))
    ramp = np.linspace(1.0, 0.0, n, dtype=np.float32)
    a[h - n :, :] *= ramp[:, None]
    out = im.copy()
    out.putalpha(Image.fromarray(a.astype(np.uint8)))
    return out


def white_to_alpha(im: Image.Image) -> Image.Image:
    """外側からつながっている白だけを透過にする（中の白い紙は残す）。"""
    from collections import deque

    rgb = np.asarray(im.convert('RGB')).astype(int)
    h, w, _ = rgb.shape
    white = rgb.min(axis=2) > 232
    seen = np.zeros((h, w), bool)
    q = deque([(y, x) for y in range(h) for x in (0, w - 1)] + [(y, x) for x in range(w) for y in (0, h - 1)])
    while q:
        y, x = q.popleft()
        if y < 0 or x < 0 or y >= h or x >= w or seen[y, x] or not white[y, x]:
            continue
        seen[y, x] = True
        q.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    alpha = np.where(seen, 0, 255).astype(np.uint8)
    out = im.convert('RGBA')
    out.putalpha(Image.fromarray(alpha))
    return out


def main() -> None:
    from rembg import new_session, remove

    src = Image.open(SRC).convert('RGB')
    sessions: dict[str, object] = {}
    for name, box in PEOPLE.items():
        model = box[4] if len(box) > 4 else 'isnet-general-use'
        sessions.setdefault(model, new_session(model))
        cut = remove(src.crop(box[:4]), session=sessions[model], post_process_mask=True)
        save(fade_bottom(trim(cut)), name)
    for name, box in ITEMS.items():
        save(trim(white_to_alpha(src.crop(box))), name)
    for name, box in BACKGROUNDS.items():
        save(src.crop(box), name)


def save(im: Image.Image, name: str) -> None:
    path = OUT / f'{name}.png'
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path)
    print(f'{path.relative_to(ROOT)}  {im.width}x{im.height}')


if __name__ == '__main__':
    main()
