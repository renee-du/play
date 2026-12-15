// "let's du this" in a connected cursive hand, and how a fluent writer's pen moves through it.
//
// The letterforms are hand-authored centrelines: each pen-down stroke is a run of control points
// (x-height units, y up, baseline 0) through which a centripetal Catmull-Rom spline is drawn,
// broken into segments at the cusps (the top of a t, the foot of an h) where the pen stops and
// reverses. The ductus is a fluent writer's, strictly left to right: l-e-t in one motion, the t
// crossed on the way out, the apostrophe a flick in passing, then the s; lift; d-u in one
// motion; lift; the t, whose bar sweeps on up into the loop of the h, then h-i in the same
// motion, the i dotted as the hand moves on, and the s.
//
// The motion follows the usual handwriting models. Along each segment the speed follows the
// two-thirds power law (v ~ radius^1/3: quick on the long straights, braking into the loops and
// turns), downstrokes a little quicker than upstrokes, rising out of a cusp faster than it falls
// into the next (the skew of a lognormal velocity profile), and nearly stopping at reversals.
// Moves through the air are lognormal ballistic hops that lift the nib a few pixels and land with
// a trace of overshoot. The whole phrase is scaled to a fluent ~3 s. A physiological tremor
// (8-12 Hz, a few thousandths of an x-height) rides on the nib, and the ink records it.

export type P = [number, number];
/** One pen-down stroke: its segments run cusp to cusp (each starts where the last ended). */
export interface Glyph { segs: P[][]; mark?: boolean }

const LET_S: Glyph[] = [
  // l-e-t, one motion: lead-in, the l's loop, the e's eye, up to the t's top, back down, out
  { segs: [
    [[-0.35, 0.15], [-0.05, 0.45], [0.3, 1.1], [0.5, 1.7], [0.48, 2.02], [0.32, 2.0], [0.22, 1.6], [0.2, 1.0], [0.2, 0.4], [0.26, 0.06], [0.45, -0.01], [0.68, 0.15],
      [0.95, 0.42], [1.12, 0.72], [1.02, 0.92], [0.84, 0.8], [0.76, 0.46], [0.82, 0.12], [1.0, -0.01], [1.25, 0.08], [1.45, 0.35], [1.62, 0.9], [1.72, 1.55]],
    [[1.72, 1.55], [1.66, 1.0], [1.62, 0.45], [1.64, 0.1], [1.78, -0.01], [1.94, 0.08], [2.02, 0.2]],
  ] },
  // the t's bar, struck left to right as the hand moves on
  { segs: [[[1.4, 1.0], [1.62, 1.03], [1.86, 1.06], [2.08, 1.1]]], mark: true },
  // the apostrophe, a quick downward flick
  { segs: [[[2.36, 1.98], [2.33, 1.82], [2.28, 1.64], [2.22, 1.52]]], mark: true },
  // the s
  { segs: [
    [[2.52, 0.05], [2.7, 0.45], [2.9, 0.95]],
    [[2.9, 0.95], [3.0, 0.72], [3.08, 0.45], [3.04, 0.15], [2.88, 0.0], [2.68, 0.04], [2.58, 0.2]],
  ] },
];
const DU: Glyph[] = [
  // d-u, one motion: the bowl (anticlockwise), up the stem, back down, into the u
  { segs: [
    [[4.22, 0.8], [4.04, 0.97], [3.82, 0.92], [3.66, 0.62], [3.66, 0.25], [3.8, 0.02], [4.02, 0.04], [4.18, 0.25], [4.28, 0.6], [4.36, 1.3], [4.42, 2.02]],
    [[4.42, 2.02], [4.36, 1.4], [4.3, 0.8], [4.28, 0.3], [4.34, 0.04], [4.5, 0.0], [4.66, 0.22], [4.8, 0.6], [4.88, 0.95]],
    [[4.88, 0.95], [4.84, 0.5], [4.86, 0.15], [5.0, 0.0], [5.18, 0.08], [5.34, 0.42], [5.44, 0.95]],
    [[5.44, 0.95], [5.4, 0.5], [5.42, 0.12], [5.55, 0.0], [5.72, 0.1], [5.85, 0.32]],
  ].map((s) => s.map(([x, y]) => [x + 0.3, y] as P)) },
];
const THIS: Glyph[] = [
  // the t's stem
  { segs: [
    [[6.35, 0.1], [6.6, 0.6], [6.82, 1.55]],
    [[6.82, 1.55], [6.76, 0.95], [6.72, 0.4], [6.75, 0.08], [6.88, -0.01], [7.0, 0.06]],
  ] },
  // its bar sweeps right and on up into the h's loop; down the h, over its hump, up and down the i
  { segs: [
    [[6.5, 0.99], [6.76, 1.02], [7.02, 1.06], [7.26, 1.16], [7.5, 1.42], [7.68, 1.8], [7.66, 2.06], [7.52, 2.06], [7.43, 1.82], [7.39, 1.3], [7.36, 0.6], [7.34, 0.0]],
    [[7.34, 0.0], [7.42, 0.45], [7.58, 0.82], [7.78, 0.95], [7.92, 0.8], [7.95, 0.45], [7.94, 0.12], [8.04, -0.01], [8.22, 0.12], [8.34, 0.45], [8.42, 0.95]],
    [[8.42, 0.95], [8.38, 0.5], [8.39, 0.12], [8.52, 0.0], [8.7, 0.1], [8.8, 0.3]],
  ] },
  // the i's dot, a tiny tick
  { segs: [[[8.47, 1.47], [8.48, 1.43], [8.485, 1.39]]], mark: true },
  // the s
  { segs: [
    [[8.84, 0.12], [9.02, 0.5], [9.2, 0.95]],
    [[9.2, 0.95], [9.3, 0.72], [9.38, 0.45], [9.34, 0.15], [9.18, 0.0], [8.98, 0.04], [8.88, 0.2]],
  ] },
].map((g) => ({ ...g, segs: g.segs.map((s) => s.map(([x, y]) => [x + 0.55, y] as P)) }));

/** A sample along the written line: position (x-heights, y down), time, width factor 0..1. */
export interface InkPt { x: number; y: number; t: number; w: number }
/** A run of ink between cusps or lifts. */
export interface InkRun { pts: InkPt[]; startPool: number; endPool: number }
export interface Script {
  runs: InkRun[];
  /** The nib through time at 240 Hz: x, y (x-heights, y down) and lift 0..1. Starts hovering just
   *  above the first stroke; ends on the paper at the last one. */
  pen: { x: Float32Array; y: Float32Array; z: Float32Array; n: number; dt: number };
  /** The hand (the knuckles, roughly) at the same rate: it stays over a word while the fingers
   *  form it, and glides on to the next in a burst while the pen is in the air. */
  hand: { x: Float32Array; y: Float32Array };
  start: number;        // the first touchdown, s
  end: number;          // the last stroke lifts, s
  box: { x0: number; y0: number; x1: number; y1: number };
}

const SLANT = 0.24;                 // forward lean of the hand
const DS = 0.01;                    // ink sample spacing, x-heights
const HZ = 240;
const WRITE = 2.85;                 // s, first touchdown to last lift

/** Centripetal Catmull-Rom through `pts`, sampled every ~`step` along its length. */
function spline(pts: P[], step: number): P[] {
  const q = [pts[0], ...pts, pts[pts.length - 1]].map(([x, y]) => [x, y] as P);
  // extrapolate the end tangents instead of duplicating the end points
  q[0] = [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]];
  const m = pts.length;
  q[m + 1] = [2 * pts[m - 1][0] - pts[m - 2][0], 2 * pts[m - 1][1] - pts[m - 2][1]];
  const out: P[] = [];
  for (let i = 1; i < q.length - 2; i++) {
    const p0 = q[i - 1], p1 = q[i], p2 = q[i + 1], p3 = q[i + 2];
    const d = (a: P, b: P) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
    const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    const n = Math.max(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step) * 3);
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const t = t1 + ((t2 - t1) * k) / n;
      const L = (a: P, b: P, ta: number, tb: number): P => [
        ((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta), ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta)];
      const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
      const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
      out.push(L(B1, B2, t1, t2));
    }
  }
  return resample(out, step);
}

/** Even arc-length spacing (so speed is the only thing that sets the timing). */
export function resample(pts: P[], step: number): P[] {
  const out: P[] = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let t = step - carry;
    while (t <= d) { out.push([a[0] + ((b[0] - a[0]) * t) / d, a[1] + ((b[1] - a[1]) * t) / d]); t += step; }
    carry = d - (t - step);
  }
  const last = pts[pts.length - 1], o = out[out.length - 1];
  if (Math.hypot(o[0] - last[0], o[1] - last[1]) > step * 0.3) out.push(last); else out[out.length - 1] = last;
  return out;
}

export const minJerk = (u: number) => u * u * u * (10 - 15 * u + 6 * u * u);
const erf = (x: number) => {
  const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
  return s * (1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a));
};
/** Progress 0..1 of a lognormal (ballistic) move at u = t/T: a quick rise, a longer settle. */
export const lognormal = (u: number, sigma = 0.32) => {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  // the bell is centred so the move is ~99.7% complete at u = 1
  const mu = -2.75 * sigma - 0.06, x = u * 1.06;
  const F = (v: number) => 0.5 * (1 + erf((Math.log(v) - mu) / (sigma * Math.SQRT2)));
  return Math.min(1, F(x) / F(1.06));
};

interface Laid { g: Glyph; segs: P[][]; word: number }

/** Lays out the phrase (one line, or "let's du" over "this") and plans the pen's performance
 *  from hovering over the first stroke to lifting from the last. `seed` varies the hand. */
export function writeScript(twoLines: boolean, seed = 1): Script {
  // ── place the words: slant, a drifting baseline, a little size variation ──
  const rnd = mulberry(seed);
  const words = [LET_S, DU, THIS];
  const lines = twoLines ? [[0, 1], [2]] : [[0, 1, 2]];
  const laid: Laid[] = [];
  const anchors: P[] = [];
  const drift = rnd() * 6;
  lines.forEach((ws, li) => {
    // each line centred on x = 0
    const all = ws.flatMap((w) => words[w].flatMap((g) => g.segs.flat()));
    const x0 = Math.min(...all.map((p) => p[0] + p[1] * SLANT)), x1 = Math.max(...all.map((p) => p[0] + p[1] * SLANT));
    const cx = (x0 + x1) / 2, oy = li * 2.9;
    for (const w of ws) {
      const wx = words[w].flatMap((g) => g.segs.flat().map((p) => p[0] + p[1] * SLANT));
      anchors[w] = [(Math.min(...wx) + Math.max(...wx)) / 2 - cx, oy - 0.5];
      for (const g of words[w]) {
        // each stroke a touch larger or smaller, about its own middle
        const flat = g.segs.flat();
        const gx = flat.reduce((a, p) => a + p[0], 0) / flat.length;
        const sc = g.mark ? 1 : 1 + (rnd() - 0.5) * 0.07;
        laid.push({ word: w, g, segs: g.segs.map((seg) => spline(seg.map(([x0, y0]) => {
          const x = gx + (x0 - gx) * sc, y = y0 * sc;
          const X = x - cx + y * SLANT;
          const Y = -(y + 0.05 * Math.sin(x * 0.5 + drift) + 0.018 * Math.sin(x * 1.6 + drift * 2)) + oy;
          return [X, Y] as P;
        }), DS)) });
      }
    }
  });

  // the writing's pace: find the speed gain that fits the phrase into WRITE seconds
  let lo = 2, hi = 40, best = perform(laid, anchors, 10, seed);
  for (let i = 0; i < 14; i++) {
    const gmid = (lo + hi) / 2, s = perform(laid, anchors, gmid, seed);
    if (s.end - s.start > WRITE) lo = gmid; else hi = gmid;
    best = s;
  }
  return best;
}

/** The performance at speed gain `G` (x-heights/s at unit radius of curvature). */
function perform(laid: Laid[], anchors: P[], G: number, seed: number): Script {
  const rnd = mulberry(seed * 31 + 5);
  const runs: InkRun[] = [];
  const PX: number[] = [], PY: number[] = [], PZ: number[] = [];
  const dtS = 1 / HZ;
  const at = (k: number) => k * dtS;
  // fill the track up to time `t1` with a function of absolute time
  const fill = (t1: number, f: (tt: number) => [number, number, number]) => {
    while (at(PX.length) <= t1) { const [x, y, z] = f(at(PX.length)); PX.push(x); PY.push(y); PZ.push(z); }
  };
  // physiological tremor: a few thousandths of an x-height at 8-12 Hz, written into the ink too
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const tremor = (tt: number): P => [
    0.0026 * Math.sin(tt * 2 * Math.PI * 8.3 + ph[0]) + 0.0016 * Math.sin(tt * 2 * Math.PI * 11.7 + ph[1]),
    0.0024 * Math.sin(tt * 2 * Math.PI * 9.1 + ph[2]) + 0.0014 * Math.sin(tt * 2 * Math.PI * 12.9 + ph[3]),
  ];

  let t = 0;
  // hovering just above and to the right of the first stroke, the nib comes down onto it
  const first = laid[0].segs[0][0];
  let cur: P = first;
  {
    const from: P = [first[0] + 0.35, first[1] - 0.25], T = 0.2;
    fill(T, (tt) => { const e = minJerk(tt / T); return [from[0] + (first[0] - from[0]) * e, from[1] + (first[1] - from[1]) * e, 1 - e]; });
    t = T;
  }
  const start = t;

  // a ballistic hop through the air: lognormal in time, a few px up, a trace of overshoot
  const hop = (to: P, between: boolean) => {
    const from = cur, d = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const T = between ? 0.13 + 0.06 * Math.sqrt(d) : 0.065 + 0.05 * Math.sqrt(d);
    const t0 = t, peak = between ? 1 : 0.6;
    const ux = (to[0] - from[0]) / (d || 1), uy = (to[1] - from[1]) / (d || 1);
    const over = Math.min(0.04, d * 0.012);
    fill(t0 + T, (tt) => {
      const u = Math.min(1, (tt - t0) / T);
      const e = lognormal(u);
      const o = over * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.55) / 0.45)));
      // up quickly after the lift, down to the paper right as the move settles
      const z = peak * Math.sin(Math.PI * Math.min(1, u * 1.1)) ** 0.6;
      return [from[0] + (to[0] - from[0]) * e + ux * o, from[1] + (to[1] - from[1]) * e + uy * o, Math.max(0, z)];
    });
    t = t0 + T;
    cur = to;
  };

  const moves: { t0: number; t1: number; word: number }[] = [];   // the hops into each new word
  laid.forEach(({ g, segs, word }, gi) => {
    if (gi > 0) {
      const newWord = word !== laid[gi - 1].word, h0 = t;
      hop(segs[0][0], newWord);
      if (newWord) moves.push({ t0: h0, t1: t, word });
    }
    // the nib settles onto the paper
    t += g.mark ? 0.008 : 0.016;
    fill(t, () => [cur[0], cur[1], 0]);
    let pool = 0.55 + 0.45 * rnd();
    segs.forEach((s, si) => {
      const n = s.length;
      const last = si === segs.length - 1;
      // ── the speed along this segment ──
      // curvature (smoothed), and the direction of travel
      const k = new Float64Array(n), down = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const a = s[Math.max(0, i - 3)], b = s[i], c = s[Math.min(n - 1, i + 3)];
        const ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ac = Math.hypot(c[0] - a[0], c[1] - a[1]);
        const cross = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
        k[i] = ab * bc * ac > 1e-9 ? (2 * cross) / (ab * bc * ac) : 0;
        // y is down: a downstroke runs along (-SLANT, 1)
        const dl = ac || 1;
        down[i] = ((c[0] - a[0]) * -SLANT + (c[1] - a[1])) / dl / Math.hypot(SLANT, 1);
      }
      for (let pass = 0; pass < 4; pass++) {
        const c = Float64Array.from(k);
        for (let i = 1; i < n - 1; i++) k[i] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4;
      }
      const v = new Float64Array(n);
      const vc = G * 1.35;
      for (let i = 0; i < n; i++) {
        const R = 1 / Math.max(k[i], 0.08);
        let vi = G * Math.pow(Math.min(R, 6), 1 / 3) * (1 + 0.28 * Math.max(0, down[i]) - 0.08 * Math.max(0, -down[i]));
        vi = vc * (1 - Math.exp(-vi / vc));                 // soft ceiling: no flat-topped plateaus
        v[i] = vi * (g.mark ? 0.9 : 1);
      }
      // nearly stopped at each end (a cusp, a touchdown, a lift); rising out of it faster than
      // braking into the next (the lognormal's skew), both jerk-limited by the smoothing below
      const vEnd = G * 0.03;
      v[0] = vEnd; v[n - 1] = last ? G * 0.12 : vEnd;
      const AU = G * G * 9, AD = G * G * 5.5;
      for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * AU * DS));
      for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * AD * DS));
      for (let pass = 0; pass < 6; pass++) {
        const c = Float64Array.from(v);
        for (let i = 2; i < n - 2; i++) v[i] = (c[i - 2] + 2 * c[i - 1] + 3 * c[i] + 2 * c[i + 1] + c[i + 2]) / 9;
        v[1] = (c[0] + c[1] + c[2]) / 3; v[n - 2] = (c[n - 3] + c[n - 2] + c[n - 1]) / 3;
      }
      // ── times, the tremor, widths, the pen track ──
      const T: number[] = [t];
      for (let i = 1; i < n; i++) T.push(T[i - 1] + DS / Math.max(G * 0.02, (v[i] + v[i - 1]) / 2));
      const S = s.map(([x, y], i): P => { const q = tremor(T[i]); return [x + q[0], y + q[1]]; });
      const w = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const a = S[Math.max(0, i - 2)], b = S[Math.min(n - 1, i + 2)];
        const dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const dn = ((b[0] - a[0]) * -SLANT + (b[1] - a[1])) / dl / Math.hypot(SLANT, 1);
        // a flexible fountain nib: pressing on the downstrokes spreads its tines; the upstrokes
        // and the joins are hairlines. A little width from the nib's own edge on the diagonals.
        const press = Math.min(1, Math.max(0, (dn + 0.05) / 0.85)) ** 1.3;
        const dir = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
        const edge = Math.abs(Math.sin(dir - 0.7));
        // pressure builds as the nib lands and eases as it leaves the paper
        const into = T[i] - T[0], outOf = T[n - 1] - T[i];
        const startP = si === 0 ? 0.5 + 0.5 * Math.min(1, into / 0.05) : 1;
        const endP = last ? 0.35 + 0.65 * Math.min(1, outOf / 0.06) : 1;
        // slow strokes get a touch more ink, the fastest a touch less
        const slow = Math.exp(-v[i] / (G * 0.5));
        w[i] = (0.16 + 0.12 * edge + 0.72 * press * startP * endP) * (0.95 + 0.12 * slow) * (g.mark ? 0.9 : 1);
      }
      for (let pass = 0; pass < 3; pass++) {
        const c = Float64Array.from(w);
        for (let i = 1; i < n - 1; i++) w[i] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4;
      }
      runs.push({ pts: S.map(([x, y], i) => ({ x, y, t: T[i], w: w[i] })), startPool: si === 0 ? pool : 0.4, endPool: last ? 0.45 : 0.4 });
      let j = 0;
      fill(T[n - 1], (tt) => {
        while (j < n - 2 && T[j + 1] < tt) j++;
        const u = Math.max(0, Math.min(1, (tt - T[j]) / Math.max(1e-6, T[j + 1] - T[j])));
        return [S[j][0] + (S[j + 1][0] - S[j][0]) * u, S[j][1] + (S[j + 1][1] - S[j][1]) * u, 0];
      });
      t = T[n - 1];
      cur = S[n - 1];
      pool = 0;
      // at a cusp the pen all but stops before it turns back
      if (!last) { t += 0.022; fill(t, () => [cur[0], cur[1], 0]); }
    });
    // ease off the paper
    t += 0.006;
    fill(t, () => [cur[0], cur[1], 0]);
  });
  const end = t;

  // ── the hand: over each word while the fingers form it, gliding on while the pen's in the air ──
  const HX: number[] = [], HY: number[] = [];
  const a0 = anchors[laid[0].word];
  for (let k2 = 0; k2 < PX.length; k2++) {
    const tt = k2 * dtS;
    let hx = a0[0], hy = a0[1];
    let prev: P = a0;
    for (const m of moves) {
      const a = anchors[m.word];
      // the glide starts a touch before the pen lifts and finishes just after it lands
      const g0 = m.t0 - 0.08, g1 = m.t1 + 0.16;
      if (tt >= g1) { hx = a[0]; hy = a[1]; prev = a; continue; }
      if (tt > g0) { const e = minJerk((tt - g0) / (g1 - g0)); hx = prev[0] + (a[0] - prev[0]) * e; hy = prev[1] + (a[1] - prev[1]) * e; }
      break;
    }
    HX.push(hx); HY.push(hy);
  }
  // and it gives a little with the fingers (smoothed: the wrist doesn't jitter)
  let lx = PX[0], ly = PY[0];
  for (let k2 = 0; k2 < PX.length; k2++) {
    lx += (PX[k2] - lx) * (1 - Math.exp(-dtS / 0.3));
    ly += (PY[k2] - ly) * (1 - Math.exp(-dtS / 0.3));
    HX[k2] += (lx - HX[k2]) * 0.2;
    HY[k2] += (ly - HY[k2]) * 0.1;
  }

  const xs = runs.flatMap((r) => r.pts.map((p) => p.x)), ys = runs.flatMap((r) => r.pts.map((p) => p.y));
  return {
    runs,
    pen: { x: Float32Array.from(PX), y: Float32Array.from(PY), z: Float32Array.from(PZ), n: PX.length, dt: dtS },
    hand: { x: Float32Array.from(HX), y: Float32Array.from(HY) },
    start, end,
    box: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) },
  };
}

export function mulberry(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
