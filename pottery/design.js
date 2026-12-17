/* =============================================================================
   DESIGN — type a few words, get a hand-painted decoration for the pot.

   Any image model can be plugged in (Inkling 2 or anything else) through a
   tiny registry; until one is connected, or if a call fails, a built-in
   procedural painter draws the design in the same style.

     ClayDesign.register('my-model', { async generate(req) { ... return image } })
     ClayDesign.use('my-model')
     ClayDesign.http({ name: 'inkling-2', endpoint: '/api/design', ... })   // generic adapter
     window.CLAY_DESIGN_MODEL = { name, endpoint, ... }                      // same, before load

   A model receives { prompt, styledPrompt, negativePrompt, style, examples,
   width, height, seed, signal } and returns an image: a URL, a data URL, a
   Blob, an ImageBitmap, an <img> or a <canvas>. White / paper backgrounds are
   keyed out automatically. See README.md.
   ========================================================================== */

/* ---------- the art direction, written for people and for models ----------
   Drawn from the reference mugs: loose underglaze and wax-resist painting on
   thrown pots, softened and blurred by the glaze melting over it. */
export const STYLE = {
  name: 'soft hand-painted ceramic',
  prompt: [
    'hand-painted decoration for a thrown stoneware pot, in the manner of a studio potter painting underglaze and wax resist by brush',
    'one or two large, simple, abstract motifs, painted with a loaded soft brush in a few confident gestural strokes',
    'no outlines, no hard or crisp edges: every edge is soft, slightly blurred and irregular, as if the glaze melted and bled over it in the kiln',
    'flat fields of colour with uneven, mottled, watery interiors: pooling darker where the paint was thick, breaking lighter where it was thin',
    'dry-brush streaks and tapered brush marks, uneven line weight, imperfect and hand-made',
    'sometimes a narrow halo of bare toasted clay or cream around a shape, like wax resist',
    'muted ceramic oxide colours: cobalt blue, plum purple, copper red, iron rust, amber, moss and celadon green, turquoise, cream white, tenmoku brown',
    'flat front view of the decoration only, centred, on a plain pure white background, no pot, no shadow, no texture, no frame, no text',
  ].join('. ') + '.',
  negative: 'outline, line art, ink lines, vector, clean edges, sharp edges, cartoon, digital illustration, gradient mesh, glossy 3d render, photo of a mug, mockup, text, letters, watermark, signature, frame, border, photorealistic, highly detailed, symmetrical pattern, tiling wallpaper',
  /* example images of the style (rendered by the built-in painter); pass them
     to models that accept image references */
  examples: [
    'style/examples/hibiscus.png',
    'style/examples/swan.png',
    'style/examples/burst.png',
    'style/examples/star.png',
    'style/examples/horse.png',
    'style/examples/lily-vine.png',
  ],
};
export function styledPrompt(text) { return `${text.trim()}. ${STYLE.prompt}`; }

/* ---------- registry ---------- */
const models = new Map();
let active = null;
export const ClayDesign = {
  STYLE, styledPrompt,
  register(name, model) { models.set(name, model); return this; },
  use(name) { active = name && models.has(name) ? name : null; return this; },
  get active() { return active; },
  list() { return [...models.keys()]; },
  /* generic HTTP adapter: covers most hosted image APIs */
  http(cfg) {
    const name = cfg.name || 'http';
    this.register(name, { generate: req => httpGenerate(cfg, req) });
    return this.use(name);
  },
  /* main entry: returns { canvas, mode: 'panel' | 'wrap', source } */
  async generate(text, { width = 1024, height = 1024, seed, timeout = 45000 } = {}) {
    const s = seed ?? hashStr(text);
    if (active) {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeout);
      try {
        const req = { prompt: text, styledPrompt: styledPrompt(text), negativePrompt: STYLE.negative, style: STYLE, examples: STYLE.examples.map(absUrl), width, height, seed: s, signal: ctl.signal };
        const out = await models.get(active).generate(req);
        const canvas = keyWhite(await toCanvas(out));
        return { canvas, mode: 'panel', source: active };
      } catch (e) {
        console.warn(`[clay] design model "${active}" failed, painting it by hand instead:`, e);
      } finally { clearTimeout(timer); }
    }
    return { canvas: paint(text, { seed: s }), mode: 'wrap', source: 'procedural' };
  },
  paint: (text, o) => paint(text, o),
};
window.ClayDesign = ClayDesign;
if (window.CLAY_DESIGN_MODEL) { try { ClayDesign.http(window.CLAY_DESIGN_MODEL); } catch (e) { console.warn(e); } }

function absUrl(u) { try { return new URL(u, document.baseURI).href; } catch { return u; } }

async function httpGenerate(cfg, req) {
  const body = cfg.body ? cfg.body(req) : {
    prompt: req.styledPrompt, negative_prompt: req.negativePrompt, width: req.width, height: req.height, seed: req.seed,
    ...(cfg.sendExamples ? { reference_images: req.examples } : {}),
  };
  const headers = { 'Content-Type': 'application/json', ...(typeof cfg.headers === 'function' ? cfg.headers(req) : cfg.headers || {}) };
  const res = await fetch(cfg.endpoint, { method: cfg.method || 'POST', headers, body: JSON.stringify(body), signal: req.signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if ((res.headers.get('content-type') || '').startsWith('image/')) return await res.blob();
  const j = await res.json();
  const v = cfg.pick ? cfg.pick(j) : (j.image ?? j.url ?? j.output?.[0] ?? j.images?.[0]?.url ?? j.images?.[0] ?? j.data?.[0]?.url ?? (j.data?.[0]?.b64_json && 'data:image/png;base64,' + j.data[0].b64_json));
  if (!v) throw new Error('no image in response');
  return typeof v === 'string' && !/^(https?:|data:|blob:|\/|\.)/.test(v) ? 'data:image/png;base64,' + v : v;
}

async function toCanvas(x) {
  if (x instanceof HTMLCanvasElement) return x;
  let src = x;
  if (typeof x === 'string' || x instanceof Blob) {
    const url = typeof x === 'string' ? x : URL.createObjectURL(x);
    src = await new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => no(new Error('image failed to load')); im.src = url; });
  }
  const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0); return c;
}
/* white / paper background → transparent, keeping soft edges */
function keyWhite(c) {
  const g = c.getContext('2d', { willReadFrequently: true }), { width: w, height: h } = c, im = g.getImageData(0, 0, w, h), d = im.data;
  let br = 0, bg = 0, bb = 0, n = 0, hasAlpha = false;
  for (const [x, y] of [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3], [w >> 1, 2], [w >> 1, h - 3]]) { const o = (y * w + x) * 4; br += d[o]; bg += d[o + 1]; bb += d[o + 2]; n++; if (d[o + 3] < 250) hasAlpha = true; }
  if (hasAlpha) return c;
  br /= n; bg /= n; bb /= n;
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.hypot(d[i] - br, d[i + 1] - bg, d[i + 2] - bb);
    const a = Math.min(1, Math.max(0, (dist - 10) / 60));
    if (a < 1 && a > 0) for (let k = 0; k < 3; k++) { const bgc = [br, bg, bb][k]; d[i + k] = Math.min(255, Math.max(0, (d[i + k] - bgc * (1 - a)) / a)); }
    d[i + 3] = a * 255;
  }
  g.putImageData(im, 0, 0); return c;
}

/* =============================================================================
   THE BUILT-IN PAINTER
   Looks for a motif and colours in the words, then paints it like the
   reference mugs: big soft shapes with mottled watery interiors, a narrow
   halo of toasted clay, tapered dry-brush strokes, everything slightly blurred.
   Painted as a seamless band that wraps the pot (x = around, y = top → foot).
   ========================================================================== */
export const PAINT_W = 1024, PAINT_H = 384;
function hashStr(s) { let h = 2166136261; for (const ch of s.toLowerCase()) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ceramic pigments: [main, deep (pools), light (breaks)] */
const PIG = {
  cobalt: ['#3b5a9a', '#24386e', '#8fa6d2'], blue: ['#4f74ad', '#2c4a80', '#a9bfe0'], sky: ['#8fb3d6', '#5f86b4', '#d3e2ef'],
  plum: ['#6c4a86', '#43295e', '#b39ac8'], lilac: ['#9a85b8', '#6b5590', '#d6cbe5'],
  copper: ['#a8323a', '#6e1720', '#d98a80'], rose: ['#c77b86', '#93495a', '#ecc3c3'],
  rust: ['#b0602f', '#7a3a18', '#dba27a'], amber: ['#cf9a3c', '#9a6418', '#ecd08e'],
  moss: ['#7d8a3a', '#56611f', '#b8c27a'], celadon: ['#9bbca3', '#6c947a', '#d1e2d1'], turquoise: ['#5fa7a8', '#357a7f', '#a8d6cf'],
  cream: ['#efe6d2', '#cdbf9f', '#fbf7ee'], tenmoku: ['#3a2518', '#1e120b', '#7a5236'],
};
const COLOR_WORDS = [
  [/\b(cobalt|navy|indigo)\b/, 'cobalt'], [/\bblue\b/, 'blue'], [/\b(sky|pale blue|baby blue|light blue)\b/, 'sky'],
  [/\b(purple|plum|violet|aubergine)\b/, 'plum'], [/\b(lilac|lavender|mauve)\b/, 'lilac'],
  [/\b(red|crimson|scarlet|cherry|copper)\b/, 'copper'], [/\b(pink|rose|blush|peach)\b/, 'rose'],
  [/\b(orange|rust|terracotta|brown)\b/, 'rust'], [/\b(yellow|gold|golden|amber|honey|mustard)\b/, 'amber'],
  [/\b(green|olive|moss|forest)\b/, 'moss'], [/\b(mint|sage|celadon|jade)\b/, 'celadon'], [/\b(teal|turquoise|aqua|cyan)\b/, 'turquoise'],
  [/\b(white|cream|ivory|snow|pearl)\b/, 'cream'], [/\b(black|dark|night|tenmoku|ink)\b/, 'tenmoku'],
];
const MOTIFS = [
  [/\b(swan|goose|duck)\b/, 'swan', ['cream', 'sky']], [/\b(bird|sparrow|robin|crane|heron|dove|owl)\b/, 'bird', ['cobalt', 'rust']],
  [/\b(horse|pony|deer|dog|cat|fox|animal|rabbit|bunny)\b/, 'horse', ['rust', 'copper', 'sky']],
  [/\b(fish|koi|whale|carp)\b/, 'fish', ['rust', 'cobalt']],
  [/\b(lily|lilies|tulip|bluebell|vine|tendril|art nouveau)\b/, 'lily', ['cream', 'plum']],
  [/\b(daisy|sunflower|burst|petal|petals|dandelion|firework)\b/, 'burst', ['turquoise', 'tenmoku']],
  [/\b(flower|flowers|hibiscus|blossom|bloom|floral|poppy|rose|roses|garden|spring)\b/, 'hibiscus', ['plum', 'copper']],
  [/\b(leaf|leaves|fern|plant|branch|tree|forest|botanical)\b/, 'leaf', ['moss', 'amber']],
  [/\b(star|stars)\b/, 'star', ['copper', 'sky']], [/\b(moon|sun|planet|night)\b/, 'moon', ['cream', 'cobalt']],
  [/\b(heart|love)\b/, 'heart', ['copper', 'rose']],
  [/\b(wave|waves|ocean|sea|water|river|lake)\b/, 'wave', ['cobalt', 'sky']],
  [/\b(mountain|mountains|hill|hills|landscape|field|meadow)\b/, 'landscape', ['sky', 'moss']],
  [/\b(spiral|swirl|snail|shell)\b/, 'spiral', ['tenmoku', 'amber']],
  [/\b(cloud|clouds|rain|storm)\b/, 'cloud', ['sky', 'cream']],
];

export function paint(text = '', { seed = hashStr(text), width = PAINT_W, height = PAINT_H } = {}) {
  const t = ' ' + text.toLowerCase() + ' ', r = rng(seed);
  const found = MOTIFS.filter(([re]) => re.test(t));
  const motifs = found.length ? found.slice(0, 2) : [[null, 'abstract', ['plum', 'amber']]];
  const named = COLOR_WORDS.filter(([re]) => re.test(t)).map(([, k]) => k);
  const c = document.createElement('canvas'); c.width = width; c.height = height;
  const g = c.getContext('2d');
  const S = height / 384;                     // design unit
  const els = [];
  const count = motifs.length > 1 ? 2 : motifs[0][1] === 'landscape' || motifs[0][1] === 'wave' ? 1 : 2 + (r() < .4 ? 1 : 0);
  for (let k = 0; k < count; k++) {
    const [, kind, defPal] = motifs[k % motifs.length];
    const pal = [named[k % Math.max(1, named.length)] || defPal[0], named[(k + 1) % Math.max(1, named.length)] && named.length > 1 ? named[(k + 1) % named.length] : defPal[1]].map(p => PIG[p]);
    const x = (k + .5 + (r() - .5) * .3) / count * width, y = height * (.48 + (r() - .5) * .12);
    const size = height * (.36 + r() * .1) * (count > 2 ? .9 : 1);
    els.push({ kind, x, y, size, pal, seed: (r() * 1e9) | 0, rot: (r() - .5) * .5, flip: r() < .5 ? -1 : 1 });
  }
  // little sprigs between the motifs, like a potter filling the gaps
  if (!['landscape', 'wave', 'swan', 'horse', 'star', 'moon'].includes(motifs[0][1])) for (let k = 0; k < count; k += 2) {
    const x = (k + 1) / count * width + (r() - .5) * 40, y = height * (.3 + r() * .45);
    els.push({ kind: 'sprig', x, y, size: height * (.12 + r() * .07), pal: els[k].pal, seed: (r() * 1e9) | 0, rot: (r() - .5) * 1.2, flip: 1 });
  }
  // draw: every element three times so the band wraps seamlessly
  const passes = ['halo', 'body', 'detail'];
  for (const pass of passes) for (const e of els) for (const dx of [-width, 0, width]) {
    if (e.x + dx < -e.size * 2 || e.x + dx > width + e.size * 2) continue;
    g.save(); g.translate(e.x + dx, e.y); g.rotate(e.rot); g.scale(e.flip, 1);
    PAINTERS[e.kind]?.(g, pass, e, rng(e.seed + passes.indexOf(pass) * 7919), S);
    g.restore();
  }
  soften(g, width, height, Math.max(1, Math.round(1.6 * S)));
  return c;
}

/* ---------- brush primitives ---------- */
const HALO = 'rgba(214,160,104,.95)';      // bare toasted clay showing at a wax-resist edge
function wobblyPath(g, pts, r, amp, closed = true) {
  // a closed blob through points, each nudged so no edge is ever clean
  g.beginPath();
  const n = pts.length, P = pts.map(([x, y]) => [x + (r() - .5) * amp, y + (r() - .5) * amp]);
  for (let i = 0; i <= n; i++) {
    const a = P[(i + n - 1) % n], b = P[i % n], c = P[(i + 1) % n];
    const m1 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m2 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
    if (i === 0) g.moveTo(m1[0], m1[1]);
    g.quadraticCurveTo(b[0], b[1], m2[0], m2[1]);
  }
  if (closed) g.closePath();
}
function blob(g, pass, r, pts, pal, { halo = 7, amp = 6, pool = true } = {}) {
  if (Array.isArray(pal[0])) pal = pal[0];
  if (pass === 'halo') {
    if (!halo) return;
    g.save(); g.strokeStyle = HALO; g.lineJoin = 'round'; g.lineWidth = halo * 2; wobblyPath(g, pts, r, amp * 1.3); g.stroke(); g.fillStyle = HALO; g.fill(); g.restore(); return;
  }
  if (pass !== 'body') return;
  g.save(); wobblyPath(g, pts, r, amp); g.fillStyle = pal[0]; g.fill(); g.clip();
  // mottled, watery interior: pools of the deep tone, breaks of the light tone
  let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9; for (const [x, y] of pts) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
  const w = maxx - minx, h = maxy - miny, n = 26 + ((w * h) / 400 | 0);
  for (let i = 0; i < Math.min(n, 140); i++) {
    const x = minx + r() * w, y = miny + r() * h, rad = (6 + r() * 26) * Math.max(.5, Math.sqrt(w * h) / 140);
    const deep = r() < (pool ? .5 : .3), col = deep ? pal[1] : pal[2];
    const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, hexA(col, deep ? .35 : .3)); gr.addColorStop(1, hexA(col, 0));
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // paint thinning toward the edge breaks lighter, then pools just inside it
  g.lineJoin = 'round'; g.strokeStyle = hexA(pal[1], .22); g.lineWidth = 9; wobblyPath(g, pts, r, amp * .6); g.stroke();
  g.strokeStyle = hexA(pal[2], .28); g.lineWidth = 3; wobblyPath(g, pts, r, amp * .8); g.stroke();
  g.restore();
}
/* a tapered brush stroke with dry-brush streaks along a curve */
function stroke(g, r, pts, w0, col, { taper = 1, dry = .5, alpha = .9 } = {}) {
  const curve = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], [x2, y2] = pts[Math.min(i + 2, pts.length - 1)];
    for (let s = 0; s < 1; s += .05) { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, ax = (x0 + x1) / 2, ay = (y0 + y1) / 2; const u = 1 - s; curve.push([u * u * ax + 2 * u * s * x1 + s * s * mx, u * u * ay + 2 * u * s * y1 + s * s * my]); }
  }
  const n = curve.length, hairs = 9;
  for (let hI = 0; hI < hairs; hI++) {
    const off = (hI / (hairs - 1) - .5), skip = r() < dry * .35 ? r() * .6 + .3 : 2;
    g.strokeStyle = hexA(col, alpha * (.45 + r() * .4)); g.lineCap = 'round';
    for (let i = 1; i < n; i++) {
      const k = i / (n - 1);
      if (k > skip && k < skip + .12 + r() * .1) continue;        // dry-brush gap
      const wv = w0 * (taper ? Math.sin(Math.PI * Math.min(1, k * 1.15 + .05)) ** .6 * (1 - .3 * k) + .15 : 1);
      const [x0, y0] = curve[i - 1], [x1, y1] = curve[i]; const nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1;
      g.lineWidth = Math.max(.8, wv / hairs * 2.2);
      g.beginPath(); g.moveTo(x0 + nx / l * off * wv, y0 + ny / l * off * wv); g.lineTo(x1 + nx / l * off * wv, y1 + ny / l * off * wv); g.stroke();
    }
  }
}
/* a broad watery wash: overlapping soft dabs along a band */
function wash(g, r, x0, x1, y, h, col, alpha = .3) {
  for (let x = x0; x < x1; x += h * .35) {
    const yy = y + (r() - .5) * h * .5, rx = h * (.7 + r() * .6), ry = h * (.35 + r() * .25);
    const gr = g.createRadialGradient(x, yy, 0, x, yy, rx); gr.addColorStop(0, hexA(col, alpha)); gr.addColorStop(.7, hexA(col, alpha * .5)); gr.addColorStop(1, hexA(col, 0));
    g.save(); g.translate(x, yy); g.scale(1, ry / rx); g.translate(-x, -yy); g.fillStyle = gr; g.fillRect(x - rx, yy - rx, rx * 2, rx * 2); g.restore();
  }
}
function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
const polar = (n, fn) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, rr = fn(a, i); return [Math.cos(a) * rr, Math.sin(a) * rr]; });
/* separable box blur on the whole band (wrapping in x) */
function soften(g, w, h, rad) {
  const im = g.getImageData(0, 0, w, h), d = im.data, tmp = new Float32Array(d.length);
  // premultiply so colour doesn't bleed toward black at edges
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; tmp[i] = d[i] * a; tmp[i + 1] = d[i + 1] * a; tmp[i + 2] = d[i + 2] * a; tmp[i + 3] = d[i + 3]; }
  const pass = (src, horiz) => {
    const out = new Float32Array(src.length), L = horiz ? w : h, M = horiz ? h : w, k = 1 / (2 * rad + 1);
    for (let m = 0; m < M; m++) for (let ch = 0; ch < 4; ch++) {
      let s = 0; const idx = q => horiz ? ((m * w + ((q % w) + w) % w) * 4 + ch) : ((Math.min(h - 1, Math.max(0, q)) * w + m) * 4 + ch);
      for (let q = -rad; q <= rad; q++) s += src[idx(q)];
      for (let l = 0; l < L; l++) { out[idx(l)] = s * k; s += src[idx(l + rad + 1)] - src[idx(l - rad)]; }
    }
    return out;
  };
  let a = pass(tmp, true); a = pass(a, false); a = pass(a, true); a = pass(a, false);
  for (let i = 0; i < d.length; i += 4) { const al = a[i + 3]; d[i + 3] = al; const inv = al > .5 ? 255 / al : 0; d[i] = a[i] * inv; d[i + 1] = a[i + 1] * inv; d[i + 2] = a[i + 2] * inv; }
  g.putImageData(im, 0, 0);
}

/* ---------- motifs (drawn around 0,0 at e.size) ---------- */
const PAINTERS = {
  hibiscus(g, pass, e, r, S) {
    const R = e.size * .95, petals = 5, ph = r() * 6;
    const pts = polar(40, a => R * (.55 + .45 * Math.pow(Math.abs(Math.cos((a + ph) * petals / 2)), .7)) * (.9 + r() * .2));
    blob(g, pass, r, pts, e.pal, { halo: 7, amp: 10 });
    if (pass === 'detail') {
      for (let i = 0; i < 7; i++) { const a = r() * 6.28, l = R * (.25 + r() * .25); stroke(g, r, [[0, 0], [Math.cos(a) * l * .5, Math.sin(a) * l * .5 - 4], [Math.cos(a) * l, Math.sin(a) * l]], 6 * S, '#e3b77a', { dry: .2 }); }
      stroke(g, r, [[0, 0], [R * .3, -R * .25], [R * .55, -R * .55]], 10 * S, e.pal[1] === PIG.copper[1] ? PIG.copper[0] : PIG.copper[0], { dry: .4 });
      g.fillStyle = hexA('#e8c07e', .9); g.beginPath(); g.arc(0, 0, R * .1, 0, 6.28); g.fill();
    }
  },
  burst(g, pass, e, r, S) {
    const R = e.size;
    if (pass === 'halo') { blob(g, 'halo', r, polar(24, () => R * (1.05 + r() * .06)), e.pal, { halo: 6, amp: 18 }); return; }
    if (pass === 'body') { blob(g, 'body', r, polar(24, () => R * (1 + r() * .06)), e.pal, { halo: 0, amp: 18 }); return; }
    const dark = PIG.tenmoku[0], n = 14 + (r() * 6 | 0);
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.28 + r() * .1, l0 = R * .16, l1 = R * (.7 + r() * .2);
      stroke(g, r, [[Math.cos(a) * l0, Math.sin(a) * l0], [Math.cos(a) * (l0 + l1) / 2, Math.sin(a) * (l0 + l1) / 2], [Math.cos(a) * l1, Math.sin(a) * l1]], 3 * S, dark, { taper: 1, dry: .3, alpha: .7 });
      g.fillStyle = hexA(dark, .85); g.beginPath(); g.ellipse(Math.cos(a) * l1, Math.sin(a) * l1, R * .045, R * .085, a + Math.PI / 2, 0, 6.28); g.fill();
    }
    g.fillStyle = hexA('#3d4a2a', .9); g.beginPath(); g.arc(0, 0, R * .11, 0, 6.28); g.fill();
  },
  star(g, pass, e, r, S) {
    const R = e.size, pts = [], n = r() < .5 ? 5 : 6;
    for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * 6.28 - Math.PI / 2, rr = i % 2 ? R * .42 : R; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
    if (pass === 'halo') {   // the star sits on a soft wash, like the celadon cup
      g.fillStyle = hexA(e.pal[1][2] || '#c9d8e6', .35); g.beginPath(); g.ellipse(0, R * .1, R * 1.7, R * 1.1, 0, 0, 6.28); g.fill();
      return;
    }
    blob(g, pass, r, pts, e.pal, { halo: 0, amp: 8 });
  },
  swan(g, pass, e, r, S) {
    const R = e.size, white = e.pal[0], sh = e.pal[1];
    const body = [[-R * .75, R * .15], [-R * .3, R * .5], [R * .5, R * .5], [R * 1.05, R * .1], [R * .75, -R * .1], [R * .35, -R * .05], [R * .05, -R * .25], [-R * .45, -R * .05]];
    if (pass === 'halo') { wash(g, r, -R * 1.6, R * 1.6, R * .65, R * .35, sh[0], .25); return; }
    if (pass === 'body') {
      blob(g, pass, r, body, white, { halo: 0, amp: 12, pool: false });
      stroke(g, r, [[-R * .5, R * .1], [-R * .62, -R * .35], [-R * .55, -R * .8], [-R * .28, -R * .82], [-R * .3, -R * .55]], 34 * S, white[0], { dry: .05, taper: 0, alpha: 1 });
      return;
    }
    stroke(g, r, [[-R * .05, R * .05], [R * .3, R * .15], [R * .7, R * .1]], 26 * S, sh[0], { dry: .8, alpha: .45 });
    stroke(g, r, [[-R * .7, R * .3], [-R * .1, R * .55], [R * .7, R * .45]], 9 * S, sh[1], { dry: .5, alpha: .4 });
    stroke(g, r, [[-R * .66, -R * .1], [-R * .72, -R * .45], [-R * .56, -R * .86]], 6 * S, sh[1], { dry: .5, alpha: .45 });
    g.fillStyle = hexA(PIG.rust[0], .75); g.beginPath(); g.ellipse(-R * .16, -R * .72, R * .1, R * .04, .35, 0, 6.28); g.fill();
  },
  bird(g, pass, e, r, S) {
    const R = e.size * .8;
    const body = [[-R, R * .1], [-R * .3, R * .45], [R * .5, R * .3], [R * .9, -R * .1], [R * .5, -R * .4], [-R * .2, -R * .3]];
    blob(g, pass, r, body, e.pal, { halo: 6, amp: 8 });
    if (pass === 'detail') {
      stroke(g, r, [[-R * .2, -R * .1], [R * .2, -R * .7], [R * .9, -R * 1.1]], 22 * S, e.pal[1][0], { dry: .5 });
      stroke(g, r, [[-R * .9, R * .1], [-R * 1.4, R * .2], [-R * 1.7, R * .05]], 12 * S, e.pal[0][1], { dry: .6 });
      g.fillStyle = hexA('#2a1a10', .8); g.beginPath(); g.arc(R * .55, -R * .15, R * .05, 0, 6.28); g.fill();
    }
  },
  horse(g, pass, e, r, S) {
    const R = e.size * .95, P = e.pal, cream = PIG.cream;
    if (pass === 'halo') { wash(g, r, -R * 2, R * 2, R * .8, R * .32, (P[2] || PIG.sky)[0], .3); wash(g, r, -R * 1.8, R * 1.8, R * 1.0, R * .25, PIG.moss[2], .25); return; }
    if (pass === 'body') {
      blob(g, 'body', r, [[-R * .85, -R * .05], [-R * .3, -R * .3], [R * .45, -R * .28], [R * .75, R * .05], [R * .3, R * .35], [-R * .6, R * .3]], cream, { halo: 0, amp: 14, pool: false });
      blob(g, 'body', r, [[R * .35, -R * .25], [R * .75, -R * .75], [R * 1.05, -R * .78], [R * 1.25, -R * .55], [R * .95, -R * .45], [R * .7, -R * .05]], cream, { halo: 0, amp: 10, pool: false });
      for (const [lx, d] of [[-.6, -.15], [-.4, .1], [.3, -.1], [.5, .2]]) stroke(g, r, [[R * lx, R * .2], [R * (lx + d * .5), R * .5], [R * (lx + d), R * .78]], 16 * S, cream[1], { dry: .3, alpha: .9 });
      return;
    }
    stroke(g, r, [[R * .45, -R * .35], [R * .7, -R * .8], [R * .98, -R * .85]], 20 * S, P[0][1], { dry: .6, alpha: .85 });  // mane
    stroke(g, r, [[-R * .8, -R * .05], [-R * 1.1, R * .1], [-R * 1.25, R * .4]], 16 * S, P[0][1], { dry: .6, alpha: .8 });  // tail
    stroke(g, r, [[-R * .55, -R * .22], [-R * .1, -R * .32], [R * .35, -R * .25]], 22 * S, P[0][0], { dry: .7, alpha: .6 });
    g.fillStyle = hexA(P[1][0], .85); g.beginPath(); g.ellipse(-R * .1, R * .02, R * .17, R * .12, .2, 0, 6.28); g.fill();
  },
  fish(g, pass, e, r, S) {
    const R = e.size * .85;
    const pts = [[-R, 0], [-R * .3, -R * .45], [R * .5, -R * .3], [R * .75, -R * .55], [R * 1.05, -R * .45], [R * .85, 0], [R * 1.05, R * .45], [R * .75, R * .55], [R * .5, R * .3], [-R * .3, R * .45]];
    blob(g, pass, r, pts, e.pal, { halo: 6, amp: 8 });
    if (pass === 'detail') {
      for (let i = 0; i < 4; i++) stroke(g, r, [[-R * .3 + i * R * .25, -R * .3], [-R * .2 + i * R * .25, 0], [-R * .3 + i * R * .25, R * .3]], 5 * S, e.pal[1][1], { dry: .5, alpha: .5 });
      g.fillStyle = hexA('#2a1a10', .85); g.beginPath(); g.arc(-R * .7, -R * .08, R * .06, 0, 6.28); g.fill();
    }
  },
  lily(g, pass, e, r, S) {
    const R = e.size, col = e.pal[0];
    if (pass === 'halo') return;
    if (pass === 'body') {    // long looping tendrils, art-nouveau
      stroke(g, r, [[-R * 1.1, R * .3], [-R * .6, -R * .45], [R * .1, -R * .5], [R * .2, -R * .05], [-R * .2, -R * .05], [-R * .05, -R * .3], [R * .6, -R * .7], [R * 1.1, -R * .4]], 13 * S, col[0], { dry: .15, alpha: .95 });
      stroke(g, r, [[-R * .9, R * .1], [-R * .3, R * .1], [R * .1, R * .35], [R * .5, R * .45]], 10 * S, col[0], { dry: .2, alpha: .95 });
      stroke(g, r, [[-R * .4, -R * .4], [-R * .6, -R * .8], [-R * .35, -R * .95]], 8 * S, col[0], { dry: .2, alpha: .9 });
      return;
    }
    for (const [fx, fy, rot, sc] of [[-R * .55, R * .55, .7, 1], [R * .55, R * .5, -.8, 1.1], [R * 1.05, -R * .3, -1.8, .7]]) {
      g.save(); g.translate(fx, fy); g.rotate(rot); g.scale(sc, sc);
      const bell = [[0, -R * .12], [-R * .22, 0], [-R * .38, R * .32], [-R * .16, R * .2], [-R * .06, R * .45], [R * .06, R * .22], [R * .2, R * .42], [R * .2, R * .15], [R * .35, R * .3], [R * .22, 0]];
      g.fillStyle = hexA(col[0], .95); wobblyPath(g, bell, r, 5); g.fill();
      g.strokeStyle = hexA(col[1], .5); g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(-R * .05, R * .3); g.moveTo(R * .05, 0); g.lineTo(R * .12, R * .28); g.stroke();
      g.restore();
    }
  },
  leaf(g, pass, e, r, S) {
    const R = e.size;
    const leafPts = (L, W) => [[0, 0], [L * .3, -W], [L * .7, -W * .8], [L, 0], [L * .7, W * .8], [L * .3, W]];
    for (let i = 0; i < 4; i++) {
      const a = -1.9 + i * .75 + (r() - .5) * .3, L = R * (.7 + r() * .3);
      g.save(); g.rotate(a); blob(g, pass, r, leafPts(L, L * .22), e.pal, { halo: 5, amp: 5 });
      if (pass === 'detail') stroke(g, r, [[L * .05, 0], [L * .5, 0], [L * .9, 0]], 3 * S, e.pal[0][1], { dry: .5, alpha: .6 });
      g.restore();
    }
    if (pass === 'detail') stroke(g, r, [[0, R * .6], [0, R * .2], [R * .05, 0]], 9 * S, e.pal[1][1], { dry: .4 });
  },
  moon(g, pass, e, r, S) {
    const R = e.size * .65;
    if (pass === 'halo') { g.fillStyle = hexA(e.pal[1][0], .45); g.beginPath(); g.arc(0, 0, R * 1.6, 0, 6.28); g.fill(); return; }
    blob(g, pass, r, polar(26, () => R * (1 + (r() - .5) * .05)), e.pal, { halo: 0, amp: 8, pool: false });
    if (pass === 'detail') for (let i = 0; i < 9; i++) { const a = r() * 6.28; stroke(g, r, [[Math.cos(a) * R * 1.2, Math.sin(a) * R * 1.2], [Math.cos(a) * R * 1.5, Math.sin(a) * R * 1.5]], 5 * S, e.pal[0][2], { alpha: .6 }); }
  },
  heart(g, pass, e, r, S) {
    const R = e.size * .8, pts = [];
    for (let i = 0; i < 30; i++) { const t = i / 30 * 6.28; pts.push([R * .06 * 16 * Math.sin(t) ** 3, -R * .06 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]); }
    blob(g, pass, r, pts, e.pal, { halo: 7, amp: 10 });
  },
  wave(g, pass, e, r, S) {
    const W = e.size * 6, R = e.size;
    if (pass === 'halo') for (let i = 0; i < 3; i++) wash(g, r, -W, W, R * (.3 + i * .25), R * .25, e.pal[1][0], .28);
    if (pass === 'detail') for (let k = -2; k <= 2; k++) {
      const x = k * R * 1.4;
      stroke(g, r, [[x - R * .6, R * .2], [x - R * .2, -R * .5], [x + R * .3, -R * .55], [x + R * .4, -R * .2], [x + R * .15, -R * .1]], 16 * S, e.pal[0][0], { dry: .4 });
      stroke(g, r, [[x - R * .7, R * .45], [x, R * .25], [x + R * .7, R * .45]], 8 * S, e.pal[0][2], { dry: .5, alpha: .7 });
    }
  },
  landscape(g, pass, e, r, S) {
    const W = e.size * 6, R = e.size;
    if (pass === 'halo') { for (let i = 0; i < 3; i++) wash(g, r, -W, W, -R * .8 + i * R * .25, R * .3, e.pal[0][2], .3); return; }
    if (pass === 'body') for (let k = -2; k <= 2; k++) {
      const x = k * R * 1.3 + (r() - .5) * R * .4, h = R * (.6 + r() * .5);
      blob(g, 'body', r, [[x - R * .9, R * .5], [x - R * .2, R * .5 - h], [x + R * .1, R * .45 - h], [x + R * .9, R * .5]], [PIG.cobalt[0], PIG.cobalt[1], PIG.sky[0]], { halo: 0, amp: 10 });
    }
    if (pass === 'detail') wash(g, r, -W, W, R * .7, R * .3, e.pal[1][0], .5);
  },
  spiral(g, pass, e, r, S) {
    if (pass !== 'detail') return;
    const R = e.size, pts = [];
    for (let i = 0; i < 26; i++) { const a = i * .55, rr = R * .06 + i / 26 * R; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
    stroke(g, r, pts, 14 * S, e.pal[0][0], { dry: .4 });
  },
  cloud(g, pass, e, r, S) {
    const R = e.size;
    for (let i = 0; i < 4; i++) { g.save(); g.translate((i - 1.5) * R * .45, (i % 2) * R * .12); blob(g, pass, r, polar(16, () => R * (.4 + r() * .08)), e.pal, { halo: 4, amp: 8, pool: false }); g.restore(); }
    if (pass === 'detail') for (let i = 0; i < 6; i++) stroke(g, r, [[(i - 2.5) * R * .3, R * .5], [(i - 2.6) * R * .3, R * .9]], 4 * S, e.pal[1][0], { alpha: .6 });
  },
  abstract(g, pass, e, r, S) {
    const R = e.size;
    for (let i = 0; i < 2; i++) { g.save(); g.translate((r() - .5) * R * .8, (r() - .5) * R * .5); blob(g, pass, r, polar(14, () => R * (.35 + r() * .25)), i ? [e.pal[1][0], e.pal[1][1], e.pal[1][2]] : e.pal[0], { halo: 6, amp: 14 }); g.restore(); }
    if (pass === 'detail') for (let i = 0; i < 3; i++) { const y = (r() - .5) * R; stroke(g, r, [[-R, y], [0, y - R * .3 * (r() - .5)], [R, y + (r() - .5) * R * .4]], 10 * S, e.pal[0][1], { dry: .7, alpha: .7 }); }
  },
  sprig(g, pass, e, r, S) {
    if (pass !== 'detail') return;
    const R = e.size, col = e.pal[1] || e.pal[0];
    stroke(g, r, [[0, R], [R * .1, 0], [0, -R]], 6 * S, col[1], { dry: .5, alpha: .7 });
    for (let i = 0; i < 3; i++) { const y = R * (.5 - i * .5), s = i % 2 ? 1 : -1; stroke(g, r, [[R * .05, y], [R * .35 * s, y - R * .2], [R * .5 * s, y - R * .45]], 8 * S, col[0], { dry: .4, alpha: .75 }); }
  },
};
