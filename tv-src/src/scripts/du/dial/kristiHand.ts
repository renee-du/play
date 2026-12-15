// How a person writes "let's du this" in Kristi's hand (/du/8), written down as data.
//
// Each word is a list of strokes in the order the pen makes them. A stroke is pen-down from its
// first point to its last: the pen never rises inside one. Between strokes the pen lifts, and it
// lifts only where a hand would: between words, for the t-cross (right after the t, before the
// next letter), the apostrophe (a down-tick as the pen passes, before the s) and the i's dot (a
// quick flick right after the i). Where Kristi's letters join, one stroke runs on from one
// letter into the next; a `join` part is the connecting line, inked where the font leaves a gap.
//
// Points are centreline waypoints traced over Kristi's glyphs: em units from the word's origin
// (where fillText puts it), y up from the baseline. fontScript.ts splines them, pulls them onto
// the glyph's actual centreline, times them with handMotion() below, and reveals the font's own
// pixels as the nib passes.
import { resample, mulberry, minJerk, type P } from './cursive';

export type StrokeKind = 'write' | 'cross' | 'tick' | 'dot';
export interface HandPart { letter: string; pts: P[]; join?: boolean }
export interface HandStroke { kind: StrokeKind; parts: HandPart[] }

/** The t, as Kristi draws it: up the left side of its wedge, a turn at the top, down the stem and
 *  round into the tail; and its cross, left to right. In "this"'s coordinates (shifted for let's). */
const T_STEM: P[] = [
  [0.095, 0.2], [0.115, 0.26], [0.14, 0.33], [0.175, 0.4], [0.215, 0.47], [0.25, 0.53], [0.268, 0.562], [0.288, 0.565],
  [0.288, 0.54], [0.262, 0.5], [0.228, 0.45], [0.195, 0.39], [0.165, 0.33], [0.137, 0.27], [0.11, 0.2], [0.082, 0.12],
  [0.058, 0.04], [0.042, -0.04], [0.045, -0.11], [0.08, -0.168], [0.14, -0.193], [0.2, -0.183], [0.25, -0.148], [0.285, -0.105], [0.3, -0.085],
];
const T_CROSS: P[] = [[-0.042, 0.345], [0.05, 0.349], [0.15, 0.353], [0.25, 0.357], [0.33, 0.36], [0.372, 0.36]];
/** The s: up its lead-in, round the little loop at the top, down the back and into the hook. */
const S_BODY: P[] = [
  [0.0, 0.065], [0.035, 0.12], [0.072, 0.19], [0.103, 0.25], [0.127, 0.3], [0.133, 0.35], [0.137, 0.384], [0.162, 0.396],
  [0.188, 0.386], [0.199, 0.35], [0.192, 0.31], [0.172, 0.29], [0.152, 0.29], [0.143, 0.25], [0.144, 0.17], [0.144, 0.1],
  [0.137, 0.03], [0.117, -0.01], [0.087, -0.025], [0.052, -0.015], [0.042, 0.015], [0.047, 0.035],
];
const at = (pts: P[], dx: number): P[] => pts.map(([x, y]) => [x + dx, y]);
const T_LETS = 0.472, S_LETS = 0.948, S_THIS = 0.771;   // the glyphs' origins in their words

export const KRISTI_HAND: Record<string, HandStroke[]> = {
  'let’s': [
    { kind: 'write', parts: [
      // l: up the hairline on the right, over the top, the thick downstroke on the left, round into the tail
      { letter: 'l', pts: [[0.118, 0.235], [0.16, 0.3], [0.197, 0.355], [0.228, 0.405], [0.255, 0.455], [0.275, 0.5], [0.284, 0.535], [0.27, 0.556], [0.245, 0.552], [0.222, 0.52], [0.198, 0.465], [0.172, 0.4], [0.14, 0.32], [0.108, 0.23], [0.075, 0.13], [0.045, 0.03], [0.033, -0.06], [0.045, -0.13], [0.085, -0.18], [0.145, -0.196], [0.205, -0.175], [0.25, -0.135], [0.285, -0.095]] },
    ] },
    // the l's tail stops short of the e (Renee: it shouldn't touch); the pen lifts and starts the e
    { kind: 'write', parts: [
      // e: up the eye, a small loop over the top, down the back and out along the baseline
      { letter: 'e', pts: [[0.305, 0.175], [0.345, 0.22], [0.39, 0.275], [0.422, 0.325], [0.428, 0.368], [0.408, 0.392], [0.38, 0.385], [0.352, 0.36], [0.325, 0.31], [0.3, 0.24], [0.28, 0.165], [0.268, 0.09], [0.272, 0.025], [0.295, -0.007], [0.33, -0.014], [0.38, 0.0], [0.44, 0.05], [0.5, 0.11], [0.548, 0.17]] },
      // e → t: the exit stroke is the t's upstroke
      { letter: 't', pts: at(T_STEM, T_LETS) },
    ] },
    { kind: 'cross', parts: [{ letter: 't-cross', pts: at(T_CROSS, T_LETS) }] },
    { kind: 'tick', parts: [{ letter: '’', pts: [[0.862, 0.497], [0.85, 0.45], [0.828, 0.405], [0.8, 0.37], [0.788, 0.36]] }] },
    { kind: 'write', parts: [{ letter: 's', pts: at(S_BODY, S_LETS - 0.008) }] },
  ],
  du: [
    { kind: 'write', parts: [
      // d: the bowl first, anticlockwise from its top, then up the stem, round the top, and down it
      { letter: 'd', pts: [[0.268, 0.365], [0.225, 0.352], [0.172, 0.305], [0.12, 0.238], [0.07, 0.162], [0.03, 0.092], [0.004, 0.035], [0.008, 0.002], [0.038, -0.004], [0.082, 0.026], [0.13, 0.075], [0.18, 0.13], [0.225, 0.19], [0.262, 0.24], [0.292, 0.285], [0.315, 0.352], [0.35, 0.43], [0.39, 0.52], [0.435, 0.608], [0.478, 0.678], [0.505, 0.728], [0.527, 0.744], [0.542, 0.725], [0.528, 0.69], [0.48, 0.64], [0.44, 0.59], [0.402, 0.52], [0.365, 0.45], [0.335, 0.39], [0.305, 0.32], [0.283, 0.25], [0.262, 0.19], [0.247, 0.135], [0.232, 0.08], [0.22, 0.025], [0.214, -0.04], [0.222, -0.088], [0.237, -0.104], [0.253, -0.09]] },
      // d → u: on from the d's foot up to the u
      { letter: 'd→u', join: true, pts: [[0.253, -0.09], [0.285, -0.055], [0.318, -0.01], [0.338, 0.03]] },
      // u: up its first stem and straight back down, up the second, down it and out
      { letter: 'u', pts: [[0.338, 0.03], [0.358, 0.1], [0.382, 0.2], [0.408, 0.3], [0.435, 0.375], [0.452, 0.4], [0.448, 0.37], [0.425, 0.3], [0.398, 0.2], [0.372, 0.1], [0.353, 0.035], [0.35, 0.002], [0.37, -0.003], [0.395, 0.03], [0.432, 0.1], [0.47, 0.18], [0.508, 0.26], [0.542, 0.33], [0.568, 0.378], [0.585, 0.394], [0.58, 0.36], [0.562, 0.3], [0.538, 0.22], [0.517, 0.14], [0.506, 0.07], [0.506, 0.022], [0.522, 0.0], [0.552, 0.006], [0.592, 0.042], [0.632, 0.1], [0.664, 0.158], [0.684, 0.205]] },
    ] },
  ],
  this: [
    { kind: 'write', parts: [{ letter: 't', pts: T_STEM }] },
    { kind: 'cross', parts: [{ letter: 't-cross', pts: T_CROSS }] },
    { kind: 'write', parts: [
      // h: down the ascender, back up out of its foot into the arch, down the leg and out
      { letter: 'h', pts: [[0.51, 0.612], [0.475, 0.55], [0.44, 0.47], [0.405, 0.38], [0.37, 0.29], [0.335, 0.19], [0.3, 0.09], [0.272, 0.02], [0.262, 0.0], [0.29, 0.04], [0.32, 0.1], [0.36, 0.185], [0.408, 0.26], [0.448, 0.325], [0.474, 0.352], [0.493, 0.352], [0.487, 0.31], [0.47, 0.25], [0.448, 0.18], [0.432, 0.1], [0.427, 0.04], [0.437, 0.0], [0.462, -0.01], [0.5, 0.01], [0.548, 0.062], [0.588, 0.138], [0.62, 0.21]] },
      // i: the h's exit is the i's upstroke; down the stem, out towards the s
      { letter: 'i', pts: [[0.62, 0.21], [0.642, 0.275], [0.664, 0.333], [0.68, 0.37], [0.687, 0.378], [0.676, 0.35], [0.655, 0.28], [0.63, 0.2], [0.61, 0.12], [0.6, 0.05], [0.604, 0.002], [0.625, -0.018], [0.66, -0.014], [0.7, 0.012], [0.75, 0.06], [0.786, 0.11], [0.802, 0.135]] },
    ] },
    // the dot as the pen passes, then back down onto the s's lead-in (the i's exit has inked its start)
    { kind: 'dot', parts: [{ letter: 'i-dot', pts: [[0.7, 0.468], [0.733, 0.52], [0.764, 0.568]] }] },
    { kind: 'write', parts: [{ letter: 's', pts: at(S_BODY.slice(1), S_THIS - 0.008) }] },
  ],
};

/** Kristi's l curls its tail right into the e; the word is drawn with the rest of it set this far
 *  (em) to the right of the l so they don't touch, and the strokes after the l move with it. */
export const L_GAP = 0.07;
KRISTI_HAND['let’s'].slice(1).forEach((st) => st.parts.forEach((pt) => { pt.pts = at(pt.pts, L_GAP); }));

// ── the motion ──────────────────────────────────────────────────────────────────
// The sigma-lognormal model of handwriting: a stroke is a chain of submovements, split where the
// pen slows (cusps, the tops and bottoms of loops, tight turns); each moves the nib along its
// stretch of path with a lognormal speed bump (a quick rise, a longer tail), and neighbouring
// bumps overlap, a lot round a fluid loop top and hardly at all at a cusp, where the pen all but
// stops. Downstrokes are quicker than upstrokes; every letter and submovement gets a little
// seeded variation; the hand speeds up through a word and eases off at its end.

const erf = (x: number) => {
  const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a));
};
/** A lognormal bump over u in [0, 1]: its cumulative share (0..1) and its density. */
const SIG = 0.25, MU = -2.5 * SIG, LO = Math.exp(MU - 2.5 * SIG);
const lnF = (u: number) => 0.5 * (1 + erf((Math.log(LO + u * (1 - LO)) - MU) / (SIG * Math.SQRT2)));
const F0 = lnF(0), F1 = lnF(1);
const bump = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : (lnF(u) - F0) / (F1 - F0));

export interface Sub { s0: number; s1: number; dur: number; overlap: number; pause: number }
export interface Timing {
  /** time (s, from the stroke's touchdown) at each sample */
  T: number[];
  subs: Sub[];
}

/** Splits an evenly sampled stroke (spacing `ds`) into submovements and times it. `gain` scales
 *  every duration; `rnd` gives the per-submovement variation; `pace` (from the word) speeds it. */
export function strokeTiming(pts: P[], ds: number, xh: number, rnd: () => number, pace: (i: number) => number, quick = false): Timing {
  const n = pts.length;
  // turning (radians per x-height) and the direction change over a short window
  const turn = new Float64Array(n), cusp = new Float64Array(n);
  const w = Math.max(2, Math.round(0.035 * xh / ds));
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - w)], b = pts[i], c = pts[Math.min(n - 1, i + w)];
    const d1x = b[0] - a[0], d1y = b[1] - a[1], d2x = c[0] - b[0], d2y = c[1] - b[1];
    const l1 = Math.hypot(d1x, d1y), l2 = Math.hypot(d2x, d2y);
    if (l1 < 1e-9 || l2 < 1e-9) continue;
    const cos = (d1x * d2x + d1y * d2y) / (l1 * l2);
    const ang = Math.acos(Math.max(-1, Math.min(1, cos)));
    turn[i] = ang;
    cusp[i] = cos;
  }
  // split points: peaks of turning (a loop's top, a cusp), at least a little way apart
  const minGap = Math.round(0.1 * xh / ds);
  const cand: number[] = [];
  for (let i = w; i < n - w; i++) {
    if (turn[i] < 0.6) continue;
    let peak = true;
    for (let k = -w; k <= w; k++) if (turn[i + k] > turn[i] || (turn[i + k] === turn[i] && k < 0)) { peak = false; break; }
    if (peak) cand.push(i);
  }
  // on long gentle runs, a split at the extremes in y too (the tops and bottoms of curves)
  for (let i = w; i < n - w; i++) {
    const dy0 = pts[i][1] - pts[i - w][1], dy1 = pts[i + w][1] - pts[i][1];
    if (dy0 * dy1 < 0 && turn[i] > 0.35) cand.push(i);
  }
  cand.sort((a, b) => a - b);
  const cuts = [0];
  for (const i of cand) if (i - cuts[cuts.length - 1] >= minGap && n - 1 - i >= minGap) cuts.push(i);
  cuts.push(n - 1);

  const subs: Sub[] = [];
  for (let k = 0; k < cuts.length - 1; k++) {
    const i0 = cuts[k], i1 = cuts[k + 1];
    const L = (i1 - i0) * ds / xh;                         // x-heights
    // the pulse: a down-stroke is the accent, confident and quick; an up-stroke or a turn is the
    // release, slower and lighter (y grows down here)
    const dy = (pts[i1][1] - pts[i0][1]) / Math.max(1e-6, (i1 - i0) * ds);
    const dir = dy > 0.3 ? 0.8 : dy < -0.3 ? 1.22 : 1.1;
    // isochrony: a submovement's time grows much slower than its length (~4-6 strokes a second)
    let dur = (0.035 + 0.085 * Math.pow(L, 0.8)) * dir * pace(i0) * (0.86 + 0.28 * rnd());
    if (quick) dur *= 0.7;
    // into the next: at a sharp cusp the pen brakes right down, sometimes stopping a beat; at a
    // turn the bumps barely touch; round a loop top they flow into each other
    const c = k < cuts.length - 2 ? cusp[i1] : 1;
    const overlap = c < -0.3 ? 0.1 : c < 0.3 ? 0.2 : 0.36;
    const pause = c < -0.3 && !quick && rnd() < 0.5 ? 0.025 + 0.04 * rnd() : 0;
    subs.push({ s0: i0, s1: i1, dur, overlap: overlap * (0.8 + 0.4 * rnd()), pause });
  }
  // the bumps' start times
  const t0: number[] = [];
  let t = 0;
  subs.forEach((s, k) => { t0.push(t); t += k < subs.length - 1 ? s.dur * (1 - s.overlap) + s.pause : s.dur; });
  const total = Math.max(...subs.map((s, k) => t0[k] + s.dur));
  // progress along the path at time tt: the sum of each bump's share of its own stretch
  const progress = (tt: number) => {
    let s = 0;
    subs.forEach((sb, k) => { s += (sb.s1 - sb.s0) * bump((tt - t0[k]) / sb.dur); });
    return s;
  };
  // invert: the time each sample is reached, interpolated between fine steps
  const T = new Array<number>(n).fill(total);
  const steps = Math.max(400, Math.ceil(total * 4000));
  let j = 1, pt = 0, ps = 0;
  for (let q = 1; q <= steps && j < n; q++) {
    const tt = (q / steps) * total, s = progress(tt);
    while (j < n && j <= s) { T[j] = pt + ((tt - pt) * (j - ps)) / Math.max(1e-9, s - ps); j++; }
    pt = tt; ps = s;
  }
  T[0] = 0;
  for (let i = 1; i < n; i++) if (T[i] <= T[i - 1]) T[i] = T[i - 1] + 1e-4;
  return { T, subs };
}

// ── putting it on the page ──────────────────────────────────────────────────────

/** A word as fontScript lays it out: its text, where fillText put it (px), and its hand anchor. */
export interface HandWord { text: string; x: number; base: number; anchor: P }
/** fontScript's raster: font coverage (0..255, written into for joins), its stroke mask and
 *  distance transform (px), and its size. */
export interface HandRaster { A: Uint8Array; M: Uint8Array; dt: Float32Array; W: number; H: number }
export interface HandTimed { pts: P[]; T: number[]; retrace: boolean[]; word: number; mark: boolean }
export interface HandPerformance {
  timed: HandTimed[];
  pen: { x: Float32Array; y: Float32Array; z: Float32Array; n: number; dt: number };
  hand: { x: Float32Array; y: Float32Array };
  start: number; end: number;
}

const HZ = 240;
const LIFT_K = 0.75;           // lifts and pauses, scaled with the shorter write
const TOTAL = 3.8;            // s, first touchdown to last lift
const DS = 0.012;             // timing sample spacing, x-heights

/** Centripetal Catmull-Rom through the waypoints, sampled about every `step`. */
function spline(w: P[], step: number): P[] {
  if (w.length < 2) return w.slice();
  const out: P[] = [w[0]];
  const ext: P[] = [[2 * w[0][0] - w[1][0], 2 * w[0][1] - w[1][1]], ...w, [2 * w[w.length - 1][0] - w[w.length - 2][0], 2 * w[w.length - 1][1] - w[w.length - 2][1]]];
  const tj = (a: P, b: P) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  for (let i = 1; i < ext.length - 2; i++) {
    const p0 = ext[i - 1], p1 = ext[i], p2 = ext[i + 1], p3 = ext[i + 2];
    const t1 = tj(p0, p1), t2 = t1 + tj(p1, p2), t3 = t2 + tj(p2, p3);
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 1; k <= n; k++) {
      const t = t1 + ((t2 - t1) * k) / n;
      const L = (a: P, b: P, ta: number, tb: number): P => [((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta), ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta)];
      const A1 = L(p0, p1, 0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
      const B1 = L(A1, A2, 0, t2), B2 = L(A2, A3, t1, t3);
      out.push(L(B1, B2, t1, t2));
    }
  }
  return out;
}

/** The authored strokes for the phrase, on the raster (px, y down): splined, pulled onto the
 *  glyphs' centrelines, and with the joins inked where the font leaves a gap. Null if a word
 *  has no authored hand. */
export function handStrokes(words: HandWord[], size: number, R: HandRaster) {
  const { A, M, dt, W, H } = R;
  const dtAt = (x: number, y: number) => {
    const ix = Math.floor(x - 0.5), iy = Math.floor(y - 0.5), fx = x - 0.5 - ix, fy = y - 0.5 - iy;
    if (ix < 0 || iy < 0 || ix >= W - 1 || iy >= H - 1) return 0;
    const i = iy * W + ix;
    return (dt[i] * (1 - fx) + dt[i + 1] * fx) * (1 - fy) + (dt[i + W] * (1 - fx) + dt[i + W + 1] * fx) * fy;
  };
  const out: { pts: P[]; kind: StrokeKind; word: number; letter: number[] }[] = [];
  let letterNo = 0;
  for (let wi = 0; wi < words.length; wi++) {
    const w = words[wi], strokes = KRISTI_HAND[w.text];
    if (!strokes) return null;
    for (const st of strokes) {
      // waypoints -> px, each remembering its part (for joins) and letter
      const wp: P[] = [], wJoin: boolean[] = [], wLetter: number[] = [];
      for (const part of st.parts) {
        const ln = letterNo++;
        part.pts.forEach(([x, y], k) => {
          if (k === 0 && wp.length) { wJoin[wJoin.length - 1] ||= !!part.join; return; }
          wp.push([w.x + x * size, w.base - y * size]); wJoin.push(!!part.join); wLetter.push(ln);
        });
      }
      // densely along the spline; a sample is a join's if its nearest waypoint segment is
      const dense = resample(spline(wp, 0.5), 1);
      const segOf = (p: P) => {
        let bi = 0, bd = Infinity;
        for (let k = 0; k < wp.length; k++) { const d = Math.hypot(wp[k][0] - p[0], wp[k][1] - p[1]); if (d < bd) { bd = d; bi = k; } }
        return bi;
      };
      const n = dense.length;
      const seg = dense.map(segOf);
      const join = seg.map((k) => wJoin[k] && (k + 1 >= wp.length || wJoin[k + 1] || wJoin[Math.max(0, k - 1)]));
      // pulled onto the ridge of the distance transform, across the path, never across a gap
      const R0 = size * 0.035, off = new Float64Array(n), nrm: P[] = dense.map(() => [0, 0]);
      for (let i = 0; i < n; i++) {
        const a = dense[Math.max(0, i - 2)], b = dense[Math.min(n - 1, i + 2)];
        let nx = -(b[1] - a[1]), ny = b[0] - a[0];
        const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
        nrm[i] = [nx, ny];
        const K = Math.ceil(R0 / 0.5), v: number[] = [];
        for (let k = -K; k <= K; k++) v.push(dtAt(dense[i][0] + nx * k * 0.5, dense[i][1] + ny * k * 0.5));
        let k0 = -1;
        for (let r = 0; r <= K && k0 < 0; r++) { if (v[K + r] > 0) k0 = K + r; else if (v[K - r] > 0) k0 = K - r; }
        if (k0 < 0) continue;
        let lo = k0, hi = k0;
        while (lo > 0 && v[lo - 1] > 0) lo--;
        while (hi < v.length - 1 && v[hi + 1] > 0) hi++;
        let best = k0, bs = -Infinity;
        for (let k = lo; k <= hi; k++) { const sc = v[k] - 0.3 * Math.abs(k - K) * 0.5; if (sc > bs) { bs = sc; best = k; } }
        off[i] = (best - K) * 0.5;
      }
      // the offsets, smoothed along the path
      const sw = Math.max(3, Math.round(size * 0.02));
      const pts: P[] = dense.map((p, i) => {
        let s = 0, c = 0;
        for (let k = -sw; k <= sw; k++) { const j = i + k; if (j < 0 || j >= n) continue; const g = Math.exp(-(k * k) / (sw * sw * 0.5)); s += off[j] * g; c += g; }
        const nn = nrm[i];
        const o = s / c;
        return [p[0] + nn[0] * o, p[1] + nn[1] * o];
      });
      // a join over bare paper: a hairline, so the word reads as one line
      const hw = size * 0.013;
      for (let i = 0; i < n; i++) {
        if (!join[i]) continue;
        const [x, y] = pts[i];
        const r = Math.ceil(hw + 1.5);
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          const px = Math.floor(x) + dx, py = Math.floor(y) + dy;
          if (px < 1 || py < 1 || px >= W - 1 || py >= H - 1) continue;
          const d = Math.hypot(px + 0.5 - x, py + 0.5 - y);
          const cov = Math.max(0, Math.min(1, hw + 0.5 - d));
          if (cov <= 0) continue;
          const j = py * W + px;
          const a = Math.round(cov * 255);
          if (a > A[j]) A[j] = a;
          if (A[j] >= 64) { M[j] = 1; dt[j] = Math.max(dt[j], Math.max(0.5, hw - d + 0.5)); }
        }
      }
      out.push({ pts, kind: st.kind, word: wi, letter: dense.map((_, i) => wLetter[seg[i]]) });
    }
  }
  return out;
}

/** The performance: the nib along the strokes (x-heights, y down) by the sigma-lognormal model,
 *  lifting between them in a low arc, and the hand following. */
export function handPerformance(strokes: { pts: P[]; kind: StrokeKind; word: number; letter: number[] }[], anchors: P[], seed: number): HandPerformance {
  const rnd = mulberry(seed * 53 + 11);
  const letterJit = new Map<number, number>();
  const jit = (l: number) => { let v = letterJit.get(l); if (v === undefined) { v = 0.86 + 0.28 * rnd(); letterJit.set(l, v); } return v; };
  // how far through its word each sample is (the hand speeds up through a word, eases at its end)
  const wordLen = new Map<number, number>();
  const prepped = strokes.map((s) => {
    // evenly sampled, and smoothed a touch so the snapped path carries no pixel-scale kinks
    let pts = resample(s.pts, DS);
    for (let pass = 0; pass < 3; pass++) {
      const q = pts.map((p): P => [p[0], p[1]]);
      for (let i = 2; i < pts.length - 2; i++) for (const c of [0, 1]) q[i][c] = (pts[i - 2][c] + 2 * pts[i - 1][c] + 3 * pts[i][c] + 2 * pts[i + 1][c] + pts[i + 2][c]) / 9;
      pts = q;
    }
    // carry each resampled point's letter over from the nearest source sample (by arc fraction)
    const letter = pts.map((_, i) => s.letter[Math.min(s.letter.length - 1, Math.round((i / Math.max(1, pts.length - 1)) * (s.letter.length - 1)))]);
    const len = (pts.length - 1) * DS;
    const w0 = wordLen.get(s.word) ?? 0;
    if (s.kind === 'write') wordLen.set(s.word, w0 + len);
    return { ...s, pts, letter, len, from: s.kind === 'write' ? w0 : -1 };
  });
  // each word its own tempo, and its first letter a touch slower, as the hand gets going
  const wordPace = new Map<number, number>();
  const firstLetter = new Map<number, number>();
  prepped.forEach((s) => {
    if (!wordPace.has(s.word)) wordPace.set(s.word, 0.9 + 0.2 * rnd());
    if (!firstLetter.has(s.word) && s.kind === 'write') firstLetter.set(s.word, s.letter[0]);
  });
  const timings = prepped.map((s) => {
    const total = wordLen.get(s.word) || 1, wp = wordPace.get(s.word)!;
    const pace = (i: number) => {
      if (s.from < 0) return 0.9 * wp;
      const f = Math.min(1, (s.from + i * DS) / total);
      const accel = 1.08 - 0.16 * f;
      const ease = 1 + 0.3 * Math.max(0, (f - 0.85) / 0.15) ** 2;
      const first = s.letter[i] === firstLetter.get(s.word) ? 1.18 : 1;
      return accel * ease * first * wp * jit(s.letter[i]);
    };
    return strokeTiming(s.pts, DS, 1, rnd, pace, s.kind !== 'write');
  });
  // every lift, by one rule: a beat on the paper before it (sometimes), the hop through the air,
  // a hover over the landing (a think-pause before a new word, a hesitation before the apostrophe
  // or the t-cross), then the nib dwells a beat on touchdown before the stroke moves off
  const lifts = prepped.map((s, i) => {
    const dwell = s.kind === 'dot' ? 0.025 + 0.015 * rnd() : 0.045 + 0.025 * rnd();
    if (!i) return { pre: 0, air: 0, hover: 0, dwell };
    const prev = prepped[i - 1];
    const a = prev.pts[prev.pts.length - 1], b = s.pts[0];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nw = s.word !== prev.word;
    const pre = nw ? 0.03 + 0.03 * rnd() : rnd() < 0.4 ? 0.025 + 0.03 * rnd() : 0;
    const air = nw ? 0.14 + 0.03 * Math.sqrt(d) + 0.03 * rnd() : 0.05 + 0.03 * Math.sqrt(d) + 0.02 * rnd();
    const hover = nw ? 0.08 + 0.1 * rnd() : s.kind === 'cross' || s.kind === 'tick' ? 0.03 + 0.04 * rnd() : 0;
    // a quicker hand all round: the pauses and hops shrink with the strokes
    return { pre: pre * LIFT_K, air: air * LIFT_K, hover: hover * LIFT_K, dwell };
  });
  const down = timings.reduce((a, t) => a + t.T[t.T.length - 1], 0);
  const fixed = lifts.reduce((a, l) => a + l.pre + l.air + l.hover + l.dwell, 0);
  const G = Math.min(1.6, Math.max(0.3, (TOTAL - fixed) / down));

  const PX: number[] = [], PY: number[] = [], PZ: number[] = [];
  const dtS = 1 / HZ;
  const fill = (t1: number, f: (tt: number) => [number, number, number]) => {
    while (PX.length * dtS <= t1) { const [x, y, z] = f(PX.length * dtS); PX.push(x); PY.push(y); PZ.push(z); }
  };
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const tremor = (tt: number): P => [
    0.0022 * Math.sin(tt * 2 * Math.PI * 8.3 + ph[0]) + 0.0013 * Math.sin(tt * 2 * Math.PI * 11.7 + ph[1]),
    0.002 * Math.sin(tt * 2 * Math.PI * 9.1 + ph[2]) + 0.0012 * Math.sin(tt * 2 * Math.PI * 12.9 + ph[3]),
  ];
  // the touchdown: already poised a hair above the first stroke, straight down onto it
  const first = prepped[0].pts[0];
  const T0 = 0.08;
  {
    const from: P = [first[0] + 0.03, first[1] - 0.02];
    fill(T0, (tt) => { const e = minJerk(tt / T0); return [from[0] + (first[0] - from[0]) * e, from[1] + (first[1] - from[1]) * e, 0.25 * (1 - e)]; });
  }
  let t = T0;
  let cur: P = first;
  const timed: HandTimed[] = [];
  const moves: { t0: number; t1: number; word: number }[] = [];
  prepped.forEach((s, si) => {
    const L = lifts[si];
    if (si) {
      const from = cur, to = s.pts[0];
      const nw = s.word !== prepped[si - 1].word;
      const peak = nw ? 1 : 0.55, hz = nw ? 0.35 : 0.2;
      // a beat on the paper, then up, a low arc over, and a hover just above the landing
      fill(t + L.pre, () => [from[0], from[1], 0]);
      const t0 = t + L.pre, T = L.air;
      fill(t0 + T, (tt) => {
        const u = Math.min(1, (tt - t0) / T), e = bump(u);
        const z = Math.max(hz * u, peak * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.7);
        return [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e, z];
      });
      const t1 = t0 + T;
      fill(t1 + L.hover, (tt) => {
        const u = Math.min(1, (tt - t1) / Math.max(1e-6, L.hover));
        return [to[0], to[1], hz * (1 - minJerk(u))];
      });
      if (nw) moves.push({ t0: t0, t1: t1 + L.hover, word: s.word });
      t = t1 + L.hover;
      cur = to;
    }
    // touchdown: the nib rests a beat before the stroke moves off
    const touch = t;
    t += L.dwell;
    fill(t, () => [cur[0], cur[1], 0]);
    const T = timings[si].T.map((x) => t + x * G);
    T[0] = touch;   // its first ink is laid as it lands
    const S = s.pts.map(([x, y], i): P => { const q = tremor(T[i]); return [x + q[0], y + q[1]]; });
    const n = S.length;
    let j = 0;
    fill(T[n - 1], (tt) => {
      while (j < n - 2 && T[j + 1] < tt) j++;
      const u = Math.max(0, Math.min(1, (tt - T[j]) / Math.max(1e-6, T[j + 1] - T[j])));
      return [S[j][0] + (S[j + 1][0] - S[j][0]) * u, S[j][1] + (S[j + 1][1] - S[j][1]) * u, 0];
    });
    timed.push({ pts: s.pts, T, retrace: s.pts.map(() => false), word: s.word, mark: s.kind !== 'write' });
    t = T[n - 1];
    cur = S[n - 1];
  });
  const end = t;
  fill(end + 1 / HZ, () => [cur[0], cur[1], 0]);

  // the hand: over each word while the fingers form it, gliding on (easing out and in) between
  // words, and following the nib a little behind, like a wrist
  const HX: number[] = [], HY: number[] = [];
  const a0 = anchors[prepped[0].word];
  for (let k = 0; k < PX.length; k++) {
    const tt = k * dtS;
    let hx = a0[0], hy = a0[1], prev: P = a0;
    for (const m of moves) {
      const a = anchors[m.word];
      const g0 = m.t0 - 0.1, g1 = m.t1 + 0.22;
      if (tt >= g1) { hx = a[0]; hy = a[1]; prev = a; continue; }
      if (tt > g0) { const e = minJerk((tt - g0) / (g1 - g0)); hx = prev[0] + (a[0] - prev[0]) * e; hy = prev[1] + (a[1] - prev[1]) * e; }
      break;
    }
    // and a slow drift of the hand as it settles and shifts on the desk
    HX.push(hx + 0.06 * Math.sin(tt * 1.1 + ph[0]) + 0.03 * Math.sin(tt * 2.3 + ph[1]));
    HY.push(hy + 0.035 * Math.sin(tt * 0.8 + ph[2]) + 0.02 * Math.sin(tt * 1.9 + ph[3]));
  }
  // the wrist: a critically damped follow of the nib, mixed into the hand's position
  let lx = PX[0], ly = PY[0], vx = 0, vy = 0;
  const om = 2 * Math.PI * 1.6;
  for (let k = 0; k < PX.length; k++) {
    vx += (om * om * (PX[k] - lx) - 2 * om * vx) * dtS; vy += (om * om * (PY[k] - ly) - 2 * om * vy) * dtS;
    lx += vx * dtS; ly += vy * dtS;
    HX[k] += (lx - HX[k]) * 0.22;
    HY[k] += (ly - HY[k]) * 0.12;
  }
  return {
    timed,
    pen: { x: Float32Array.from(PX), y: Float32Array.from(PY), z: Float32Array.from(PZ), n: PX.length, dt: dtS },
    hand: { x: Float32Array.from(HX), y: Float32Array.from(HY) },
    start: T0, end,
  };
}
