# Build transparent logo variants + SVG from assets/brand/teevko-logo-source.png
import numpy as np, potrace
from PIL import Image
src = Image.open('assets/brand/teevko-logo-source.png').convert('L')
a = np.array(src).astype(np.float32)
ink = a.min()
alpha = np.clip((255 - a) / (255 - ink), 0, 1)
ys, xs = np.where(alpha > 0.02)
pad = 8
y0, y1, x0, x1 = ys.min() - pad, ys.max() + pad + 1, xs.min() - pad, xs.max() + pad + 1
alpha = alpha[y0:y1, x0:x1]
h, w = alpha.shape
print('trimmed', w, h, 'ink', ink)
for name, rgb in [('dark', (0x22, 0x22, 0x22)), ('white', (255, 255, 255))]:
    out = np.zeros((h, w, 4), np.uint8)
    out[..., :3] = rgb
    out[..., 3] = (alpha * 255).round().astype(np.uint8)
    Image.fromarray(out, 'RGBA').save(f'public/brand/teevko-logo-{name}.png', optimize=True)
# vectorize
bm = potrace.Bitmap(alpha <= 0.5)  # potracer traces False pixels as foreground
path = bm.trace(turdsize=10, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.0, opticurve=True, opttolerance=0.2)
parts = []
for curve in path:
    s = curve.start_point
    d = [f'M{s.x:.2f},{s.y:.2f}']
    for seg in curve.segments:
        if seg.is_corner:
            d.append(f'L{seg.c.x:.2f},{seg.c.y:.2f}L{seg.end_point.x:.2f},{seg.end_point.y:.2f}')
        else:
            d.append(f'C{seg.c1.x:.2f},{seg.c1.y:.2f} {seg.c2.x:.2f},{seg.c2.y:.2f} {seg.end_point.x:.2f},{seg.end_point.y:.2f}')
    parts.append(''.join(d) + 'Z')
d = ''.join(parts)
for name, col in [('dark', '#222222'), ('white', '#ffffff')]:
    open(f'public/brand/teevko-logo-{name}.svg', 'w').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"><title>Teevko.</title>'
        f'<path fill="{col}" fill-rule="evenodd" d="{d}"/></svg>\n')
print('paths', len(parts))
