import numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd
src = np.asarray(Image.open('ref/tv.webp').convert('RGB')).astype(np.float32)
X0, Y0, X1, Y1 = 130, 95, 1330, 1095            # crop: the set and its shadow, aspect 1.2
edit = np.asarray(Image.open('ref/tv-edit.png').convert('RGB')).astype(np.float32)
crop = edit[Y0:Y1, X0:X1]
edges = np.concatenate([crop[0], crop[-1], crop[:, 0], crop[:, -1]])
print('edge min/max', edges.min(), edges.max())
S = 2
up = cv2.resize(crop, None, fx=S, fy=S, interpolation=cv2.INTER_LANCZOS4)
blur = cv2.GaussianBlur(up, (0, 0), 1.1)
up = np.clip(up + (up - blur) * 0.55, 0, 255)
Image.fromarray(up.astype(np.uint8)).save('../public/tv/set.webp', quality=90, method=6)

L = src.mean(2)
lab, _ = nd.label(L > 22)
g = nd.binary_fill_holes(lab == lab[500, 700])
ys, xs = np.nonzero(g)
gx0, gx1, gy0, gy1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
print('glass', gx0, gy0, gx1, gy1)
# glass mask over its bbox, at 2x, eroded a hair and feathered
gm = g[gy0:gy1, gx0:gx1].astype(np.float32)
gm = cv2.resize(gm, None, fx=S, fy=S, interpolation=cv2.INTER_LINEAR)
gm = cv2.erode(gm, np.ones((3, 3), np.uint8), iterations=1)
gm = cv2.GaussianBlur(gm, (0, 0), 1.6)

# The glare alone: the glass minus its own smooth face (a low-order fit outside the window),
# for laying back over the picture.
gl = src[gy0:gy1, gx0:gx1]
Lg = gl.mean(2)
gmask = g[gy0:gy1, gx0:gx1]
h, w = Lg.shape
yy, xx = np.mgrid[0:h, 0:w]
u, v = xx / w * 2 - 1, yy / h * 2 - 1
win = (u < -0.2) & (v < -0.1)                     # the window sits up to the left
fit = gmask & ~win
A = np.stack([np.ones_like(u), u, v, u*u, u*v, v*v, u**3, v**3, u*u*v, u*v*v], -1)
coef, *_ = np.linalg.lstsq(A[fit], Lg[fit], rcond=None)
base = A @ coef
refl = np.clip(Lg - base - 2, 0, 255) * gmask
refl = cv2.GaussianBlur(refl.astype(np.float32), (0, 0), 0.8)
print('refl max', refl.max())
rgb = np.clip(refl[..., None] * np.array([0.96, 1.0, 1.0]) * 1.6, 0, 255)
rgb = cv2.resize(rgb, None, fx=S, fy=S, interpolation=cv2.INTER_LINEAR)
Image.fromarray(rgb.astype(np.uint8)).save('../public/tv/glare.webp', quality=92)

print('crop', X1 - X0, Y1 - Y0, 'glass in crop', gx0 - X0, gy0 - Y0, gx1 - X0, gy1 - Y0)

# The bezel over the picture: the set, with its glass cut out (feathered), so whatever is under
# the glass shows only through it.
# a smooth outline: blur the traced glass into a field, scale the field (not the outline) up,
# and cut it a little inside the photo's own edge with a ~1.5 px anti-aliased ramp
# The tube's outline, fitted: a superellipse (|x/a|^n + |y/b|^n = 1) fitted to the traced glass,
# so the cut is perfectly smooth instead of following the photo's slightly wobbly edge.
ys, xs = np.nonzero(g)
cx0, cy0 = (xs.min() + xs.max() + 1) / 2, (ys.min() + ys.max() + 1) / 2
a0, b0 = (xs.max() + 1 - xs.min()) / 2, (ys.max() + 1 - ys.min()) / 2
sub = g[::2, ::2]
yy2, xx2 = np.mgrid[0:g.shape[0]:2, 0:g.shape[1]:2]
best = None
for n in np.arange(3.0, 8.01, 0.25):
    for da in (-3, -1.5, 0, 1.5):
        for db in (-3, -1.5, 0, 1.5):
            for dcy in (-1, 0, 1):
                f = np.abs((xx2 - cx0) / (a0 + da)) ** n + np.abs((yy2 - cy0 - dcy) / (b0 + db)) ** n
                err = np.count_nonzero((f <= 1) != sub)
                if best is None or err < best[0]: best = (err, n, a0 + da, b0 + db, cy0 + dcy)
_, n_, A_, B_, CY_ = best
print('superellipse n=%.2f a=%.1f b=%.1f err=%d' % (n_, A_, B_, best[0]))
print('RIM', round(cx0 - X0, 2), round(CY_ - Y0, 2), round(A_, 2), round(B_, 2), n_)
yy, xx = np.mgrid[0:(Y1 - Y0) * S, 0:(X1 - X0) * S].astype(np.float32)
X = (xx + 0.5) / S + X0 - cx0; Y = (yy + 0.5) / S + Y0 - CY_
r = (np.abs(X / A_) ** n_ + np.abs(Y / B_) ** n_) ** (1 / n_)
dist = (1 - r) * min(A_, B_) * S            # ~ px (at 2x) inside the outline
field = np.clip(dist / 6.0 + 0.5, 0, 1)    # used below for the black band (0.5 at the outline)
INSET = -1.5 * S                            # cut just outside the outline: the rim layer covers the seam
gfull = np.clip((dist - INSET) / 1.6 + 0.5, 0, 1)
# Rebuild the band of the bezel just outside the outline: the photo's own glass edge wobbles a
# few px off the fitted shape, which would show as ragged dark bits next to the smooth rim. Each
# pixel in the band takes the slope's colour from just beyond the band, along the outline's
# normal, darkening smoothly into the rim; the band's outer part blends back into the photo.
BAND = 14.0 * S
gy_, gx_ = np.gradient(dist)
gl = np.sqrt(gx_ ** 2 + gy_ ** 2) + 1e-6
nx, ny = -gx_ / gl, -gy_ / gl                 # outward
inband = (dist < 0.5 * S) & (dist > -BAND)
step = np.where(inband, BAND + dist + 1.5 * S, 0)
mapx = (xx + nx * step).astype(np.float32); mapy = (yy + ny * step).astype(np.float32)
far = cv2.remap(up.astype(np.float32), mapx, mapy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
t = np.clip(-dist / BAND, 0, 1)
shade = 0.18 + 0.82 * (t * t * (3 - 2 * t))
synth = far * shade[..., None]
back = np.clip((t - 0.72) / 0.28, 0, 1); back = back * back * (3 - 2 * back)
w = np.where(inband, 1 - back, 0)[..., None]
up = up * (1 - w) + synth * w

# the band just inside the cut is the tube's black mask, not the photo's grey glass
alpha = (1 - np.clip(gfull, 0, 1)) * 255
rgba = np.dstack([up, alpha]).astype(np.uint8)
Image.fromarray(rgba, 'RGBA').save('../public/tv/bezel.webp', quality=90, method=6)

# Where the picture's light falls: the recess round the glass, fading out from the (fitted, smooth)
# outline, starting softly just outside it. At 1x (it's soft light).
dist1 = cv2.resize(dist, (X1 - X0, Y1 - Y0), interpolation=cv2.INTER_AREA) / S    # photo px
out = np.clip(-dist1, 0, None)
ring = np.exp(-out / 34.0) * np.clip((out - 2.0) / 6.0, 0, 1) * (L[Y0:Y1, X0:X1] < 240)
rr = (np.clip(ring, 0, 1) * 255).astype(np.uint8)
Image.fromarray(np.dstack([np.full_like(rr, 255)] * 3 + [rr]), 'RGBA').save('../public/tv/spill-mask.png', optimize=True)
