"""リアクション演出の背景に出す集中線（assets/art/Effects/Impact/impact_burst.png）を作る。 pip install cairocffi"""
import math
from pathlib import Path

import cairocffi as cairo

S = 512
out = Path(__file__).resolve().parent.parent / 'assets' / 'art' / 'Effects' / 'Impact' / 'impact_burst.png'
surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S)
c = cairo.Context(surf)
cx = cy = S / 2
n = 36
for i in range(n):
    a0 = (i / n) * 2 * math.pi
    a1 = a0 + (2 * math.pi / n) * (0.42 if i % 2 else 0.28)
    r_in = S * (0.16 if i % 3 else 0.22)
    c.move_to(cx + math.cos(a0) * r_in, cy + math.sin(a0) * r_in)
    c.line_to(cx + math.cos(a0) * S, cy + math.sin(a0) * S)
    c.line_to(cx + math.cos(a1) * S, cy + math.sin(a1) * S)
    c.close_path()
grad = cairo.RadialGradient(cx, cy, S * 0.1, cx, cy, S * 0.5)
grad.add_color_stop_rgba(0, 1, 1, 1, 0.0)
grad.add_color_stop_rgba(0.35, 1, 0.95, 0.55, 0.95)
grad.add_color_stop_rgba(1, 1, 0.6, 0.2, 0.0)
c.set_source(grad)
c.fill()
out.parent.mkdir(parents=True, exist_ok=True)
surf.write_to_png(str(out))
print(out)
