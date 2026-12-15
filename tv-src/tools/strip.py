import numpy as np, cv2
from PIL import Image
rng = np.random.default_rng(7)
src = np.asarray(Image.open('ref/tv.webp').convert('RGB')).astype(np.float32)
out = src.copy()
y0, y1 = 878, 968
# clean plastic either side of the buttons: rebuild the strip's middle from patches of it
clean = [src[y0:y1, 450:503], src[y0:y1, 910:960]]
x0, x1 = 460, 952
W = x1 - x0
fill = np.zeros((y1 - y0, W, 3), np.float32); wsum = np.zeros((y1 - y0, W, 1), np.float32)
x = -10
while x < W:
    c = clean[rng.integers(2)]
    pw = 40
    sx = rng.integers(0, c.shape[1] - pw)
    patch = c[:, sx:sx + pw]
    if rng.random() < 0.5: patch = patch[:, ::-1]
    ramp = np.minimum(np.minimum(np.arange(pw) + 1, pw - np.arange(pw)) / 12.0, 1.0)[None, :, None]
    a, b = max(x, 0), min(x + pw, W)
    fill[:, a:b] += patch[:, a - x:b - x] * ramp[:, a - x:b - x]
    wsum[:, a:b] += ramp[:, a - x:b - x]
    x += 28
fill /= np.maximum(wsum, 1e-3)
# match the strip's brightness drift (left to right) from the original's clean ends
lm, rm = src[y0:y1, 450:503].mean((1,)), src[y0:y1, 910:960].mean((1,))
t = np.linspace(0, 1, W)[None, :, None]
target = lm[:, None] * (1 - t) + rm[:, None] * t
fill = fill - cv2.blur(fill, (31, 1)) + target
# feather the rebuilt band into the original at its edges
m = np.ones((y1 - y0, W), np.float32)
m = cv2.GaussianBlur(np.pad(m, ((0, 0), (0, 0)))[...], (0, 0), 1)
ex = np.minimum(np.minimum(np.arange(W), W - 1 - np.arange(W)) / 10.0, 1)[None, :]
ey = np.minimum(np.minimum(np.arange(y1 - y0), y1 - y0 - 1 - np.arange(y1 - y0)) / 6.0, 1)[:, None]
m = (ex * ey)[..., None]
out[y0:y1, x0:x1] = src[y0:y1, x0:x1] * (1 - m) + fill * m

# the cluster, rebuilt: CH - and CH + close up round the CH label (its middle button gone), then
# CH, MENU and POWER move left together so they sit centred between the grilles
dx = -78.9
# (source centre x, y, radius, own shift)
els = [(661.7, 915, 22, 15), (741, 915, 22, -15), (799.3, 915, 22, 0), (883.3, 915, 34, 0)]
labels = [(662, 945, 7, 9, 15), (741, 945, 7, 9, -15), (799, 945, 26, 9, 0), (883, 945, 31, 9, 0), (702, 945, 13, 9, 0)]
yy, xx = np.mgrid[0:src.shape[0], 0:src.shape[1]]
for items, kind in ((els, 'b'), (labels, 'l')):
    for it in items:
        if kind == 'b':
            cx, cy, r, own = it
            rx = r * (1.45 if r > 30 else 1.0)
            d = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / (r * 0.95)) ** 2)
            mask = np.clip((1.0 - d) / 0.25, 0, 1)
        else:
            cx, cy, hw, hh, own = it
            d = np.maximum(np.abs(xx - cx) / (hw + 6), np.abs(yy - cy) / (hh + 5))
            mask = np.clip((1.0 - d) / 0.3, 0, 1)
        M = np.float32([[1, 0, dx + own], [0, 1, 0]])
        moved = cv2.warpAffine(src, M, (src.shape[1], src.shape[0]), borderMode=cv2.BORDER_REPLICATE)
        mm = cv2.warpAffine(mask.astype(np.float32), M, (src.shape[1], src.shape[0]))[..., None]
        out = out * (1 - mm) + moved * mm
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save('ref/tv-edit.png')
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).crop((400, 850, 1000, 990)).resize((1800, 420)).save('ref/strip2.png')
print('button x (crop):', [round(c + dx + o - 130, 1) for c, _, _, o in els])
