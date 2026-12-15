// Channel 5 in a Google handwriting font (the /du/8-10 comparison): the phrase set in the font,
// then written out by the same fountain pen as the hand-drawn cursive.
//
// The font is rasterised onto a canvas, its strokes thinned to a one-pixel skeleton (Zhang-Suen),
// and the skeleton turned into a graph of strokes between ends and junctions. A writer's path is
// planned through it word by word, left to right: start at the leftmost entry stroke and follow
// the smoothest continuation at each junction; where a letter doubles back (up a stem and down
// again) the nib retraces with the pen down, and where it can't, it lifts. Small marks (the
// apostrophe, the i's dot) are made in passing, once the nib has moved past them. The pen's
// speed along that path follows the same model as cursive.ts (quick on straights, braking into
// curves, nearly stopping at cusps), scaled so the phrase takes ~3 s, with lognormal hops between
// strokes and longer ones between words.
//
// The ink is the font's own coverage, stamped with the time the nib reaches each pixel: every
// path sample covers a disc as wide as the stroke there (from a distance transform), and a pixel
// ahead of the nib gets the time it takes the nib to get there, so the wet edge is a line across
// the stroke right under the tines. That goes into a half-float texture: time, coverage, distance
// from the centreline (for the dried edge), and pooling (slow sections and touchdowns).
import * as THREE from 'three';
import { resample, minJerk, lognormal, mulberry, type P, type Script } from './cursive';
import { L_GAP, handStrokes, handPerformance, type HandWord } from './kristiHand';

export interface PenFont { family: string; url: string }
export const PEN_FONTS: Record<string, PenFont> = {
  kristi: { family: 'Kristi', url: '/fonts/kristi.woff2' },
  'nothing-you-could-do': { family: 'Nothing You Could Do', url: '/fonts/nothing-you-could-do.woff2' },
  'la-belle-aurore': { family: 'La Belle Aurore', url: '/fonts/la-belle-aurore.woff2' },
};
/** The CSS family the font is registered under (its own name, so it can't clash with a page's). */
export const penFamily = (key: string) => `${PEN_FONTS[key].family} Pen`;

const loading = new Map<string, Promise<void>>();
export function loadPenFont(key: string): Promise<void> {
  let p = loading.get(key);
  if (!p) {
    const f = PEN_FONTS[key];
    const face = new FontFace(penFamily(key), `url(${f.url}) format('woff2')`);
    p = face.load().then((ff) => { document.fonts.add(ff); });
    loading.set(key, p);
  }
  return p;
}

export type Track = Pick<Script, 'pen' | 'hand' | 'start' | 'end' | 'box'>;
export interface FontWriting extends Track {
  /** r: when the nib reaches the pixel (s), g: coverage, b: distance from the centreline (1 =
   *  the stroke's edge), a: pooling. Its top-left corner is (0, 0) in x-heights, y down. */
  tex: THREE.DataTexture;
  w: number; h: number;   // the texture's extent, x-heights
}

const DS = 0.012;          // path sample spacing, x-heights
const HZ = 240;
const WRITE = 3.0;         // s, first touchdown to last lift
const SLANT = 0.2;
const PHRASE_LINES = (two: boolean) => (two ? ['let’s du', 'this'] : ['let’s du this']);

interface WordBox { x0: number; x1: number; y0: number; y1: number; anchor: P; text: string; x: number; base: number }

/** Lays the phrase out at `px` per x-height: word positions and ink boxes (canvas px, y down). */
function layout(key: string, two: boolean, xhPx: number) {
  const c = document.createElement('canvas').getContext('2d')!;
  const fam = `"${penFamily(key)}"`;
  c.font = `100px ${fam}`;
  const xr = Math.max(0.2, c.measureText('x').actualBoundingBoxAscent / 100);
  const size = xhPx / xr;
  c.font = `${size}px ${fam}`;
  const space = c.measureText(' ').width * 1.15;
  const all = c.measureText(PHRASE_LINES(false)[0]);
  const asc = all.actualBoundingBoxAscent, desc = all.actualBoundingBoxDescent;
  const gap = Math.max((asc + desc) * 0.9, xhPx * 2.7);
  const lines = PHRASE_LINES(two).map((line, li) => {
    let x = 0;
    const words = line.split(' ').map((w) => {
      const m = c.measureText(w);
      const o = { text: w, x, ix0: x - m.actualBoundingBoxLeft, ix1: x + m.actualBoundingBoxRight };
      x += m.width + space;
      return o;
    });
    const ix0 = Math.min(...words.map((w) => w.ix0)), ix1 = Math.max(...words.map((w) => w.ix1));
    return { words, shift: -(ix0 + ix1) / 2, base: li * gap, width: ix1 - ix0 };
  });
  const pad = Math.ceil(xhPx * 0.4);
  const width = Math.max(...lines.map((l) => l.width));
  const W = Math.ceil(width + pad * 2), H = Math.ceil(asc + desc + gap * (lines.length - 1) + pad * 2);
  const ox = W / 2, oy = pad + asc;
  return { size, fam, W, H, lines: lines.map((l) => ({ ...l, words: l.words.map((w) => ({ ...w, x: w.x + l.shift + ox, ix0: w.ix0 + l.shift + ox, ix1: w.ix1 + l.shift + ox })), base: l.base + oy })) };
}

// ── the skeleton ────────────────────────────────────────────────────────────────
const NB = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]] as const;   // p2..p9, clockwise from N

function zhangSuen(sk: Uint8Array, W: number, list: number[]) {
  const off = NB.map(([dx, dy]) => dx + dy * W);
  let changed = true;
  while (changed) {
    changed = false;
    for (const step of [0, 1]) {
      const del: number[] = [];
      for (const i of list) {
        if (!sk[i]) continue;
        const p = off.map((o) => sk[i + o]);
        const B = p[0] + p[1] + p[2] + p[3] + p[4] + p[5] + p[6] + p[7];
        if (B < 2 || B > 6) continue;
        let A = 0;
        for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) A++;
        if (A !== 1) continue;
        if (step === 0 ? p[0] * p[2] * p[4] || p[2] * p[4] * p[6] : p[0] * p[2] * p[6] || p[0] * p[4] * p[6]) continue;
        del.push(i);
      }
      for (const i of del) sk[i] = 0;
      if (del.length) changed = true;
    }
    list = list.filter((i) => sk[i]);
  }
  return list;
}

/** Removes skeleton pixels that don't hold it together (the corners of staircases), so every
 *  pixel along a line has exactly two neighbours and only true junctions have more. */
function thinCorners(sk: Uint8Array, W: number, list: number[]) {
  const off = NB.map(([dx, dy]) => dx + dy * W);
  for (let pass = 0; pass < 4; pass++) {
    let removed = 0;
    for (const i of list) {
      if (!sk[i]) continue;
      const on: number[] = [];
      for (let k = 0; k < 8; k++) if (sk[i + off[k]]) on.push(k);
      if (on.length < 2) continue;
      // are the neighbours one 8-connected group among themselves?
      const seen = new Set([on[0]]), stack = [on[0]];
      while (stack.length) {
        const a = stack.pop()!;
        for (const b of on) {
          if (seen.has(b)) continue;
          if (Math.abs(NB[a][0] - NB[b][0]) <= 1 && Math.abs(NB[a][1] - NB[b][1]) <= 1) { seen.add(b); stack.push(b); }
        }
      }
      if (seen.size === on.length) { sk[i] = 0; removed++; }
    }
    list = list.filter((i) => sk[i]);
    if (!removed) break;
  }
  return list;
}

interface GNode { x: number; y: number; px: number[]; edges: number[]; comp: number }
interface GEdge { a: number; b: number; px: number[]; pts: P[]; len: number; visited: boolean }

function buildGraph(sk: Uint8Array, W: number, list: number[]) {
  const off = NB.map(([dx, dy]) => dx + dy * W);
  const nbrs = (i: number) => off.map((o) => i + o).filter((j) => sk[j]);
  const deg = new Map<number, number>();
  for (const i of list) deg.set(i, nbrs(i).length);
  const nodeOf = new Map<number, number>();
  const nodes: GNode[] = [];
  const newNode = (px: number[]) => {
    const id = nodes.length;
    let sx = 0, sy = 0;
    for (const p of px) { nodeOf.set(p, id); sx += p % W; sy += Math.floor(p / W); }
    nodes.push({ x: sx / px.length + 0.5, y: sy / px.length + 0.5, px, edges: [], comp: -1 });
    return id;
  };
  for (const i of list) {
    if (deg.get(i) === 2 || nodeOf.has(i)) continue;
    // a cluster of adjacent non-line pixels is one node
    const px = [i], seen = new Set([i]);
    for (let k = 0; k < px.length; k++) for (const j of nbrs(px[k])) if (!seen.has(j) && deg.get(j) !== 2) { seen.add(j); px.push(j); }
    newNode(px);
  }
  const edges: GEdge[] = [];
  const used = new Set<number>();
  const pairDone = new Set<string>();
  const addEdge = (a: number, b: number, px: number[]) => {
    if (a === b && px.length < 3) return;
    const id = edges.length;
    edges.push({ a, b, px, pts: [], len: 0, visited: false });
    nodes[a].edges.push(id);
    nodes[b].edges.push(id);
  };
  const trace = (startPx: number, first: number, a: number) => {
    const px = [first];
    used.add(first);
    let prev = startPx, cur = first;
    for (;;) {
      const next = nbrs(cur).find((j) => j !== prev && !(px.length === 1 && nodeOf.get(j) === a && nodeOf.get(prev) === a));
      if (next === undefined) return { px, end: a };
      if (nodeOf.has(next)) return { px, end: nodeOf.get(next)! };
      if (used.has(next)) return { px, end: -1 };
      used.add(next); px.push(next);
      prev = cur; cur = next;
    }
  };
  nodes.forEach((n, a) => {
    for (const p of n.px) for (const q of nbrs(p)) {
      if (nodeOf.has(q)) {
        const b = nodeOf.get(q)!;
        if (b !== a) { const k = a < b ? `${a},${b}` : `${b},${a}`; if (!pairDone.has(k)) { pairDone.add(k); addEdge(a, b, []); } }
      } else if (!used.has(q)) {
        const { px, end } = trace(p, q, a);
        if (end >= 0) addEdge(a, end, px);
      }
    }
  });
  // closed loops with no junction: a node anywhere on them
  for (const i of list) {
    if (used.has(i) || nodeOf.has(i)) continue;
    const a = newNode([i]);
    const q = nbrs(i)[0];
    if (q === undefined) continue;
    const { px } = trace(i, q, a);
    addEdge(a, a, px);
  }
  return { nodes, edges };
}

// ── the path ────────────────────────────────────────────────────────────────────
interface Piece { pts: P[]; retrace: boolean }
interface Stroke { pieces: Piece[]; word: number; mark: boolean }

function smooth(pts: P[], passes: number, r = 2): P[] {
  let a = pts;
  for (let p = 0; p < passes; p++) {
    const b = a.map((q) => [q[0], q[1]] as P);
    for (let i = 1; i < a.length - 1; i++) {
      let sx = 0, sy = 0, n = 0;
      for (let k = -r; k <= r; k++) { const j = Math.min(a.length - 1, Math.max(0, i + k)); sx += a[j][0]; sy += a[j][1]; n++; }
      b[i] = [sx / n, sy / n];
    }
    a = b;
  }
  return a;
}

const dirOf = (pts: P[], fromEnd: boolean, span: number): P => {
  let i = fromEnd ? pts.length - 1 : 0, acc = 0;
  const step = fromEnd ? -1 : 1, a = pts[i];
  while (i + step >= 0 && i + step < pts.length && acc < span) { acc += Math.hypot(pts[i + step][0] - pts[i][0], pts[i + step][1] - pts[i][1]); i += step; }
  const b = pts[i];
  const dx = fromEnd ? a[0] - b[0] : b[0] - a[0], dy = fromEnd ? a[1] - b[1] : b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
};

/** Plans the writer's path through the skeleton graph (px), word by word. */
function plan(nodes: GNode[], edges: GEdge[], words: WordBox[], xh: number): Stroke[] {
  // components, and which word each belongs to
  const comps: { nodes: number[]; x0: number; cx: number; len: number; word: number }[] = [];
  nodes.forEach((n, i) => {
    if (n.comp >= 0) return;
    const id = comps.length, stack = [i], mem: number[] = [];
    n.comp = id;
    while (stack.length) {
      const a = stack.pop()!;
      mem.push(a);
      for (const e of nodes[a].edges) for (const b of [edges[e].a, edges[e].b]) if (nodes[b].comp < 0) { nodes[b].comp = id; stack.push(b); }
    }
    const es = new Set(mem.flatMap((a) => nodes[a].edges));
    const pts = [...es].flatMap((e) => edges[e].pts).concat(mem.map((a) => [nodes[a].x, nodes[a].y] as P));
    const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
    const y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    let word = 0, best = Infinity;
    words.forEach((w, wi) => {
      const d = Math.max(0, w.x0 - cx, cx - w.x1) + Math.max(0, w.y0 - cy, cy - w.y1);
      if (d < best) { best = d; word = wi; }
    });
    comps.push({ nodes: mem, x0, cx, len: [...es].reduce((s, e) => s + edges[e].len, 0), word });
  });

  const strokes: Stroke[] = [];
  let cur: Stroke | null = null;
  const at = (n: number): P => [nodes[n].x, nodes[n].y];
  const nib = (): P => { const pc = cur!.pieces[cur!.pieces.length - 1]; return pc.pts[pc.pts.length - 1]; };
  const lift = (n: number, word: number, mark: boolean) => {
    if (cur && cur.pieces.some((pc) => pc.pts.length >= 2)) strokes.push(cur);
    cur = { pieces: [{ pts: [at(n)], retrace: true }], word, mark };
  };
  const oriented = (e: GEdge, from: number) => {
    if (e.a === e.b) {
      // a closed loop goes round anticlockwise, as handwriting does
      let area = 0;
      for (let i = 0; i < e.pts.length - 1; i++) area += e.pts[i][0] * e.pts[i + 1][1] - e.pts[i + 1][0] * e.pts[i][1];
      return area < 0 ? e.pts : [...e.pts].reverse();
    }
    return from === e.a ? e.pts : [...e.pts].reverse();
  };
  const go = (e: GEdge, from: number, retrace: boolean) => {
    const pts = oriented(e, from);
    cur!.pieces.push({ pts, retrace });
    return { to: e.a === from ? e.b : e.a, dir: dirOf(pts, true, xh * 0.15) };
  };
  const dijkstra = (src: number, inComp: number[]) => {
    const dist = new Map<number, number>(inComp.map((n) => [n, Infinity]));
    const via = new Map<number, number>();
    const done = new Set<number>();
    dist.set(src, 0);
    for (;;) {
      let u = -1, du = Infinity;
      for (const [n, d] of dist) if (!done.has(n) && d < du) { du = d; u = n; }
      if (u < 0) break;
      done.add(u);
      for (const ei of nodes[u].edges) {
        const e = edges[ei], v = e.a === u ? e.b : e.a;
        if (du + e.len < (dist.get(v) ?? Infinity)) { dist.set(v, du + e.len); via.set(v, ei); }
      }
    }
    return { dist, via };
  };

  const startOf = (ci: number) => {
    const c = comps[ci], ends = c.nodes.filter((n) => nodes[n].edges.length === 1);
    return (ends.length ? ends : c.nodes).reduce((a, b) => (nodes[b].x < nodes[a].x ? b : a));
  };
  const maxX = edges.map((e) => Math.max(...e.pts.map((p) => p[0])));
  /** Writes component `ci` from node `start`; at junctions, `wl` holds the nib back from edges
   *  that run on to the right, so the branches near it (stems, loops) are written first. */
  const run = (ci: number, pending: Set<number> | null, mark: boolean, start: number, wl: number) => {
    const c = comps[ci];
    lift(start, c.word, mark);
    let n = start, dir: P | null = null;
    if (!nodes[n].edges.length) {
      // a lone dot: a tiny tick
      cur!.pieces.push({ pts: [at(n), [nodes[n].x + xh * 0.03, nodes[n].y + xh * 0.04]], retrace: false });
      return;
    }
    for (;;) {
      if (!mark && pending) {
        // marks the nib has just passed are made in passing
        const x = nib()[0];
        for (const m of [...pending]) {
          if (comps[m].len < xh * 1.1 && comps[m].cx < x - xh * 0.15) { pending.delete(m); run(m, pending, true, startOf(m), 0); lift(n, c.word, false); dir = null; }
        }
      }
      const open = nodes[n].edges.filter((e) => !edges[e].visited);
      if (open.length) {
        const want: P = dir ?? [0.55, 0.35];
        let best = open[0], bd = -Infinity;
        for (const ei of open) {
          const d = dirOf(oriented(edges[ei], n), false, xh * 0.15);
          const s = d[0] * want[0] + d[1] * want[1] - wl * Math.max(0, (maxX[ei] - nodes[n].x) / xh - 0.25);
          if (s > bd) { bd = s; best = ei; }
        }
        edges[best].visited = true;
        ({ to: n, dir } = go(edges[best], n, false));
        continue;
      }
      // stuck: the nearest junction with work left, along the strokes already written
      const { dist, via } = dijkstra(n, c.nodes);
      let target = -1, td = Infinity;
      for (const m of c.nodes) if (nodes[m].edges.some((e) => !edges[e].visited) && dist.get(m)! < td) { td = dist.get(m)!; target = m; }
      if (target < 0) break;
      const eu = Math.hypot(nodes[target].x - nodes[n].x, nodes[target].y - nodes[n].y);
      if (td < eu * 1.5 + xh * 0.35 && td < xh * 2.5) {
        const path: number[] = [];
        for (let m = target; m !== n; ) { const ei = via.get(m)!; path.unshift(ei); const e = edges[ei]; m = e.a === m ? e.b : e.a; }
        let from = n;
        for (const ei of path) ({ to: from, dir } = go(edges[ei], from, true));
      } else { lift(target, c.word, mark); dir = null; }
      n = target;
    }
  };
  /** How far a plan's pen goes back to the left (on the paper or in the air), plus its retraces
   *  and lifts: what a writer going steadily left to right keeps small. */
  const cost = (ss: Stroke[]) => {
    let back = 0, extra = 0, prev: P | null = null;
    for (const st of ss) {
      if (prev) { back += Math.max(0, prev[0] - st.pieces[0].pts[0][0]); extra += xh * 0.4; }
      for (const pc of st.pieces) for (const p of pc.pts) {
        if (prev) {
          back += Math.max(0, prev[0] - p[0]);
          if (pc.retrace) extra += Math.hypot(p[0] - prev[0], p[1] - prev[1]) * 0.25;
        }
        prev = p;
      }
    }
    return back + extra;
  };
  // tries a few starts (the leftmost ends) and junction rules, and writes the best
  const doComp = (ci: number, pending: Set<number>, mark: boolean) => {
    const c = comps[ci];
    const ends = c.nodes.filter((n) => nodes[n].edges.length === 1).sort((a, b) => nodes[a].x - nodes[b].x);
    const starts = (ends.length ? ends : [...c.nodes].sort((a, b) => nodes[a].x - nodes[b].x)).slice(0, 4);
    let best = { start: starts[0], wl: 0 }, bc = Infinity;
    if (!mark && (starts.length > 1 || c.nodes.length > 2)) {
      const compEdges = [...new Set(c.nodes.flatMap((n) => nodes[n].edges))];
      for (const start of starts) for (const wl of [0, 1.5, 4]) {
        const saved = strokes.length, savedCur = cur;
        cur = null;
        run(ci, null, false, start, wl);
        const mine = [...strokes.slice(saved), ...(cur ? [cur as Stroke] : [])];
        strokes.length = saved; cur = savedCur;
        for (const e of compEdges) edges[e].visited = false;
        // a little preference for starting further left
        const k = cost(mine) + (nodes[start].x - nodes[starts[0]].x) * 0.3;
        if (k < bc) { bc = k; best = { start, wl }; }
      }
    }
    run(ci, pending, mark, best.start, best.wl);
  };

  words.forEach((_, wi) => {
    const mine = comps.map((c, i) => ({ c, i })).filter(({ c }) => c.word === wi).sort((a, b) => a.c.x0 - b.c.x0);
    if (!mine.length) return;
    const pending = new Set(mine.map((m) => m.i));
    // the word starts with its leftmost real stroke, not a stray mark
    const first = mine.find((m) => m.c.len >= xh * 1.1) ?? mine[0];
    pending.delete(first.i);
    doComp(first.i, pending, false);
    while (pending.size) {
      const next = [...pending].sort((a, b) => comps[a].x0 - comps[b].x0)[0];
      pending.delete(next);
      doComp(next, pending, comps[next].len < xh * 1.1);
    }
  });
  const last = cur as Stroke | null;
  if (last && last.pieces.some((pc) => pc.pts.length >= 2)) strokes.push(last);
  return strokes;
}

// ── the performance ─────────────────────────────────────────────────────────────
interface Timed { pts: P[]; T: number[]; retrace: boolean[]; word: number; mark: boolean }

/** Speeds along one stroke at unit gain, as cursive.ts models them; returns times. */
function strokeTimes(pts: P[], retrace: boolean[]) {
  const n = pts.length;
  const k = new Float64Array(n), down = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 3)], b = pts[i], c = pts[Math.min(n - 1, i + 3)];
    const ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ac = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const cross = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    k[i] = ab * bc * ac > 1e-9 ? (2 * cross) / (ab * bc * ac) : 0;
    down[i] = ((c[0] - a[0]) * -SLANT + (c[1] - a[1])) / (ac || 1) / Math.hypot(SLANT, 1);
  }
  for (let pass = 0; pass < 4; pass++) {
    const c = Float64Array.from(k);
    for (let i = 1; i < n - 1; i++) k[i] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4;
  }
  const v = new Float64Array(n), vc = 1.35, vEnd = 0.03, w = Math.round(0.06 / DS);
  for (let i = 0; i < n; i++) {
    const R = 1 / Math.max(k[i], 0.08);
    let vi = Math.pow(Math.min(R, 6), 1 / 3) * (1 + 0.28 * Math.max(0, down[i]) - 0.08 * Math.max(0, -down[i]));
    vi = vc * (1 - Math.exp(-vi / vc));
    if (retrace[i]) vi *= 1.12;
    v[i] = vi;
    // a cusp: the pen all but stops before it turns back
    if (i >= w && i < n - w) {
      const a = pts[i - w], b = pts[i], c = pts[i + w];
      const d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]];
      const cos = (d1[0] * d2[0] + d1[1] * d2[1]) / ((Math.hypot(d1[0], d1[1]) * Math.hypot(d2[0], d2[1])) || 1);
      if (cos < -0.2) v[i] = Math.min(v[i], vEnd);
    }
  }
  v[0] = vEnd; v[n - 1] = 0.12;
  const AU = 9, AD = 5.5;
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * AU * DS));
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * AD * DS));
  for (let pass = 0; pass < 6; pass++) {
    const c = Float64Array.from(v);
    for (let i = 2; i < n - 2; i++) v[i] = (c[i - 2] + 2 * c[i - 1] + 3 * c[i] + 2 * c[i + 1] + c[i + 2]) / 9;
  }
  const T = [0];
  for (let i = 1; i < n; i++) T.push(T[i - 1] + DS / Math.max(0.02, (v[i] + v[i - 1]) / 2));
  return T;
}

function perform(strokes: Stroke[], anchors: P[], seed: number) {
  const rnd = mulberry(seed * 31 + 5);
  // the strokes in x-heights, evenly sampled, each piece keeping whether it's a retrace
  const prepped = strokes.map((s) => {
    const pts: P[] = [], rt: boolean[] = [];
    for (const pc of s.pieces) {
      if (pc.pts.length < 2) continue;
      const r = resample(pc.pts, DS);
      r.forEach((p, i) => { if (i === 0 && pts.length) return; pts.push(p); rt.push(pc.retrace); });
    }
    if (pts.length < 2) { const p = s.pieces[0].pts[0]; pts.push(p, [p[0] + 0.03, p[1] + 0.04]); rt.push(false, false); }
    const sm = smooth(pts, 2, 2);
    return { pts: sm, rt, word: s.word, mark: s.mark, T: strokeTimes(sm, rt) };
  });
  const hopT = (from: P, to: P, between: boolean) => {
    const d = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return between ? 0.13 + 0.06 * Math.sqrt(d) : 0.065 + 0.05 * Math.sqrt(d);
  };
  let fixed = 0, down = 0;
  prepped.forEach((s, i) => {
    down += s.T[s.T.length - 1];
    fixed += (s.mark ? 0.008 : 0.016) + 0.006;
    if (i) fixed += hopT(prepped[i - 1].pts[prepped[i - 1].pts.length - 1], s.pts[0], s.word !== prepped[i - 1].word);
  });
  const G = down / Math.max(1, WRITE - fixed);

  const PX: number[] = [], PY: number[] = [], PZ: number[] = [];
  const dtS = 1 / HZ;
  const at = (k: number) => k * dtS;
  const fill = (t1: number, f: (tt: number) => [number, number, number]) => {
    while (at(PX.length) <= t1) { const [x, y, z] = f(at(PX.length)); PX.push(x); PY.push(y); PZ.push(z); }
  };
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const tremor = (tt: number): P => [
    0.0026 * Math.sin(tt * 2 * Math.PI * 8.3 + ph[0]) + 0.0016 * Math.sin(tt * 2 * Math.PI * 11.7 + ph[1]),
    0.0024 * Math.sin(tt * 2 * Math.PI * 9.1 + ph[2]) + 0.0014 * Math.sin(tt * 2 * Math.PI * 12.9 + ph[3]),
  ];
  let t = 0;
  const first = prepped[0].pts[0];
  let cur: P = first;
  {
    const from: P = [first[0] + 0.35, first[1] - 0.25], T = 0.2;
    fill(T, (tt) => { const e = minJerk(tt / T); return [from[0] + (first[0] - from[0]) * e, from[1] + (first[1] - from[1]) * e, 1 - e]; });
    t = T;
  }
  const start = t;
  const hop = (to: P, between: boolean) => {
    const from = cur, d = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const T = hopT(from, to, between);
    const t0 = t, peak = between ? 1 : 0.6;
    const ux = (to[0] - from[0]) / (d || 1), uy = (to[1] - from[1]) / (d || 1);
    const over = Math.min(0.04, d * 0.012);
    fill(t0 + T, (tt) => {
      const u = Math.min(1, (tt - t0) / T), e = lognormal(u);
      const o = over * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.55) / 0.45)));
      const z = peak * Math.sin(Math.PI * Math.min(1, u * 1.1)) ** 0.6;
      return [from[0] + (to[0] - from[0]) * e + ux * o, from[1] + (to[1] - from[1]) * e + uy * o, Math.max(0, z)];
    });
    t = t0 + T;
    cur = to;
  };
  const timed: Timed[] = [];
  const moves: { t0: number; t1: number; word: number }[] = [];
  prepped.forEach((s, si) => {
    if (si) {
      const nw = s.word !== prepped[si - 1].word, h0 = t;
      hop(s.pts[0], nw);
      if (nw) moves.push({ t0: h0, t1: t, word: s.word });
    }
    t += s.mark ? 0.008 : 0.016;
    fill(t, () => [cur[0], cur[1], 0]);
    const T = s.T.map((x) => t + x / G);
    const S = s.pts.map(([x, y], i): P => { const q = tremor(T[i]); return [x + q[0], y + q[1]]; });
    let j = 0;
    const n = S.length;
    fill(T[n - 1], (tt) => {
      while (j < n - 2 && T[j + 1] < tt) j++;
      const u = Math.max(0, Math.min(1, (tt - T[j]) / Math.max(1e-6, T[j + 1] - T[j])));
      return [S[j][0] + (S[j + 1][0] - S[j][0]) * u, S[j][1] + (S[j + 1][1] - S[j][1]) * u, 0];
    });
    timed.push({ pts: s.pts, T, retrace: s.rt, word: s.word, mark: s.mark });
    t = T[n - 1];
    cur = S[n - 1];
    t += 0.006;
    fill(t, () => [cur[0], cur[1], 0]);
  });
  const end = t;

  // the hand, as in cursive.ts: over each word while the fingers form it, gliding on between
  const HX: number[] = [], HY: number[] = [];
  const a0 = anchors[prepped[0].word];
  for (let k2 = 0; k2 < PX.length; k2++) {
    const tt = k2 * dtS;
    let hx = a0[0], hy = a0[1], prev: P = a0;
    for (const m of moves) {
      const a = anchors[m.word];
      const g0 = m.t0 - 0.08, g1 = m.t1 + 0.16;
      if (tt >= g1) { hx = a[0]; hy = a[1]; prev = a; continue; }
      if (tt > g0) { const e = minJerk((tt - g0) / (g1 - g0)); hx = prev[0] + (a[0] - prev[0]) * e; hy = prev[1] + (a[1] - prev[1]) * e; }
      break;
    }
    HX.push(hx); HY.push(hy);
  }
  let lx = PX[0], ly = PY[0];
  for (let k2 = 0; k2 < PX.length; k2++) {
    lx += (PX[k2] - lx) * (1 - Math.exp(-dtS / 0.3));
    ly += (PY[k2] - ly) * (1 - Math.exp(-dtS / 0.3));
    HX[k2] += (lx - HX[k2]) * 0.2;
    HY[k2] += (ly - HY[k2]) * 0.1;
  }
  return {
    timed,
    pen: { x: Float32Array.from(PX), y: Float32Array.from(PY), z: Float32Array.from(PZ), n: PX.length, dt: dtS },
    hand: { x: Float32Array.from(HX), y: Float32Array.from(HY) },
    start, end,
  };
}

// ── putting it together ─────────────────────────────────────────────────────────
const cache = new Map<string, FontWriting>();

/** The phrase in font `key` (loaded), on one line or two, rasterised at `xhPx` px per x-height. */
export function writeFont(key: string, two: boolean, xhPx: number, seed = 7): FontWriting {
  const ck = `${key}:${two}:${xhPx}`;
  const hit = cache.get(ck);
  if (hit) return hit;
  const L = layout(key, two, xhPx);
  const { W, H } = L;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.font = `${L.size}px ${L.fam}`;
  g.fillStyle = '#000';
  const words: WordBox[] = [];
  for (const line of L.lines) for (const w of line.words) {
    if (key === 'kristi' && w.text === 'let’s') {
      // the l, then the rest a little further on so the l's tail doesn't run into the e
      g.fillText('l', w.x, line.base);
      g.fillText(w.text.slice(1), w.x + g.measureText('l').width + L_GAP * L.size, line.base);
    } else g.fillText(w.text, w.x, line.base);
    words.push({ x0: w.ix0, x1: w.ix1, y0: line.base - xhPx * 2.2, y1: line.base + xhPx * 1.2, anchor: [(w.ix0 + w.ix1) / 2 / xhPx, line.base / xhPx - 0.5], text: w.text, x: w.x, base: line.base });
  }
  const img = g.getImageData(0, 0, W, H).data;
  const N = W * H;
  const A = new Uint8Array(N);
  for (let i = 0; i < N; i++) A[i] = img[i * 4 + 3];

  // the stroke mask, its distance transform (the stroke's half-width along its skeleton), the skeleton
  const M = new Uint8Array(N), dt = new Float32Array(N);
  let list: number[] = [];
  let bx0 = W, by0 = H, bx1 = 0, by1 = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (A[i] >= 64) { M[i] = 1; list.push(i); }
    if (A[i] > 8) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x + 1); by0 = Math.min(by0, y); by1 = Math.max(by1, y + 1); }
  }
  for (let i = 0; i < N; i++) dt[i] = M[i] ? 1e6 : 0;
  const R2 = Math.SQRT2;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (!M[i]) continue;
    dt[i] = Math.min(dt[i], dt[i - 1] + 1, dt[i - W] + 1, dt[i - W - 1] + R2, dt[i - W + 1] + R2);
  }
  for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) {
    const i = y * W + x;
    if (!M[i]) continue;
    dt[i] = Math.min(dt[i], dt[i + 1] + 1, dt[i + W] + 1, dt[i + W + 1] + R2, dt[i + W - 1] + R2);
  }
  // Kristi has a hand written out for it (kristiHand.ts): a person's strokes, in their order;
  // the other fonts, a path planned through the skeleton
  const hand = key === 'kristi' ? handStrokes(words as HandWord[], L.size, { A, M, dt, W, H }) : null;
  const perf = hand
    ? handPerformance(hand.map((s) => ({ ...s, pts: s.pts.map(([x, y]): P => [x / xhPx, y / xhPx]) })), words.map((w) => w.anchor), seed)
    : (() => {
      const sk = M.slice();
      list = zhangSuen(sk, W, list);
      list = thinCorners(sk, W, list);
      // prune the little spurs thinning leaves at stroke ends and corners
      let graph = buildGraph(sk, W, list);
      for (let it = 0; it < 2; it++) {
        let pruned = 0;
        for (const e of graph.edges) {
          const da = graph.nodes[e.a].edges.length, db = graph.nodes[e.b].edges.length;
          if (e.a === e.b || !((da === 1 && db >= 3) || (db === 1 && da >= 3))) continue;
          const j = graph.nodes[da === 1 ? e.b : e.a];
          const half = Math.max(...j.px.map((p) => dt[p]));
          if (e.px.length + 1 < Math.max(3, half * 1.3 + 1)) {
            for (const p of e.px) sk[p] = 0;
            for (const p of graph.nodes[da === 1 ? e.a : e.b].px) sk[p] = 0;
            pruned++;
          }
        }
        if (!pruned) break;
        list = thinCorners(sk, W, list.filter((i) => sk[i]));
        graph = buildGraph(sk, W, list);
      }
      const { nodes, edges } = graph;
      for (const e of edges) {
        const raw: P[] = [[graph.nodes[e.a].x, graph.nodes[e.a].y], ...e.px.map((p): P => [(p % W) + 0.5, Math.floor(p / W) + 0.5]), [graph.nodes[e.b].x, graph.nodes[e.b].y]];
        e.pts = smooth(raw, 2, 2);
        let len = 0;
        for (let i = 1; i < e.pts.length; i++) len += Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]);
        e.len = len;
      }

      const strokes = plan(nodes, edges, words, xhPx);
      const units = strokes.map((s) => ({ ...s, pieces: s.pieces.map((pc) => ({ ...pc, pts: pc.pts.map(([x, y]): P => [x / xhPx, y / xhPx]) })) }));
      return perform(units, words.map((w) => w.anchor), seed);
    })();

  // ── stamp the times ──
  const time = new Float32Array(N).fill(Infinity), across = new Float32Array(N), pool = new Float32Array(N);
  // with a written-out hand, a pixel is inked by the earliest pass of the nib that comes about as
  // near it as any pass does (a first sweep finds how near that is), so where letters touch, a
  // neighbour's ink never shows early, and where a stroke goes back over itself, the first pass wins
  const near = new Float32Array(hand ? N : 0).fill(Infinity), nearS = new Int32Array(hand ? N : 0), nearI = new Int32Array(hand ? N : 0);
  // a mark (the t-cross, the apostrophe, the dot) owns its own ink: another stroke crossing it
  // takes only what lies within that stroke's own narrowest width
  const marked = new Uint8Array(hand ? N : 0);
  for (let sweep = hand ? 0 : 1; sweep < 2; sweep++) perf.timed.forEach((s, si) => {
    const n = s.pts.length;
    // the stroke's own half-width along it: a running median, blind to the bulge where it crosses another
    const hw = new Float32Array(n), hwMin = new Float32Array(n);
    const raw = hand ? s.pts.map(([x, y]) => dt[Math.floor(y * xhPx) * W + Math.floor(x * xhPx)] || 0) : [];
    if (hand && sweep === 1) {
      const m = Math.round(0.2 / DS);
      for (let i = 0; i < n; i++) { const win = raw.slice(Math.max(0, i - m), i + m + 1).sort((a, b) => a - b); hw[i] = win[win.length >> 1]; hwMin[i] = win[Math.floor(win.length * 0.15)]; }
    }
    for (let i = 0; i < n; i++) {
      const x = s.pts[i][0] * xhPx, y = s.pts[i][1] * xhPx;
      const cx = Math.floor(x), cy = Math.floor(y);
      let half = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const j = (cy + dy) * W + cx + dx;
        if (j >= 0 && j < N) half = Math.max(half, dt[j]);
      }
      const r = half + 1.5;
      const a = s.pts[Math.max(0, i - 1)], b = s.pts[Math.min(n - 1, i + 1)];
      const dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const ux = (b[0] - a[0]) / dl, uy = (b[1] - a[1]) / dl;
      const dtl = (s.T[Math.min(n - 1, i + 1)] - s.T[Math.max(0, i - 1)]) || 1e-3;
      const speed = (dl * xhPx) / dtl;                  // px/s
      const slow = Math.min(1, Math.max(0, (dtl / 2 - 0.004) / 0.012)) * 0.35;
      const land = s.retrace[i] ? 0 : Math.max(0, 1 - (s.T[i] - s.T[0]) / 0.05) * (s.mark ? 0.3 : 0.5);
      const pv = Math.max(slow, land);
      const ri = Math.ceil(r);
      for (let dy = -ri; dy <= ri; dy++) for (let dx = -ri; dx <= ri; dx++) {
        const px = cx + dx, py = cy + dy;
        if (px < 0 || py < 0 || px >= W || py >= H) continue;
        const j = py * W + px;
        if (!A[j]) continue;
        const ox = px + 0.5 - x, oy = py + 0.5 - y, d = Math.hypot(ox, oy);
        if (d > r) continue;
        if (sweep === 0) { if (d < near[j]) { near[j] = d; nearS[j] = si; nearI[j] = i; } if (s.mark && d <= raw[i] + 0.8) marked[j] = 1; continue; }
        if (hand && marked[j] && !s.mark && d > hwMin[i] + 0.6) continue;
        // within the stroke's own width, in the nib's neighbourhood on this stroke, about as near as
        // this stroke's other passes (where it goes back over itself), or nearer than any other stroke
        if (hand && d > hw[i] + 1.2 && d > near[j] + (nearS[j] === si ? 1 : 0.25) && !(nearS[j] === si && Math.abs(nearI[j] - i) * DS * xhPx <= r * 1.5)) continue;
        // ahead of the nib: inked when the nib gets there
        const fwd = ox * ux + oy * uy;
        const tt = s.T[i] + (fwd > 0 ? Math.min(0.03, fwd / Math.max(speed, 1)) : 0);
        if (tt < time[j]) { time[j] = tt; across[j] = Math.min(1, d / Math.max(1, half + 0.5)); pool[j] = pv; }
      }
    }
  });
  // anything the stamps missed (and a fringe outside, for clean filtering) takes its neighbours' time
  let todo: number[] = [];
  for (let i = 0; i < N; i++) if (time[i] === Infinity) todo.push(i);
  for (let pass = 0; pass < 24 && todo.length; pass++) {
    const set: [number, number, number, number][] = [];
    const left: number[] = [];
    for (const i of todo) {
      const x = i % W, y = (i / W) | 0;
      let best = Infinity, bj = -1;
      for (const [dx, dy] of NB) {
        const px = x + dx, py = y + dy;
        if (px < 0 || py < 0 || px >= W || py >= H) continue;
        const j = py * W + px;
        if (time[j] < best) { best = time[j]; bj = j; }
      }
      if (bj >= 0 && (A[i] || pass < 3)) set.push([i, best, across[bj], pool[bj]]);
      else left.push(i);
    }
    for (const [i, tt, ac, pl] of set) { time[i] = tt; across[i] = Math.min(1, ac + 0.15); pool[i] = pl; }
    todo = left;
  }
  const data = new Uint16Array(N * 4);
  const h = THREE.DataUtils.toHalfFloat;
  const hNever = h(9999), hOne = h(1);
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    if (time[i] === Infinity) { data[o] = hNever; data[o + 1] = 0; data[o + 2] = hOne; data[o + 3] = 0; continue; }
    data[o] = h(time[i]);
    data[o + 1] = h(A[i] / 255);
    data[o + 2] = h(across[i]);
    data[o + 3] = h(pool[i]);
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  const out: FontWriting = {
    tex, w: W / xhPx, h: H / xhPx,
    pen: perf.pen, hand: perf.hand, start: perf.start, end: perf.end,
    box: { x0: bx0 / xhPx, y0: by0 / xhPx, x1: bx1 / xhPx, y1: by1 / xhPx },
  };
  cache.set(ck, out);
  return out;
}

/** The phrase's ink box in x-heights, from the font's metrics alone (to size the raster). */
export function fontBox(key: string, two: boolean) {
  const L = layout(key, two, 100);
  return { w: Math.max(...L.lines.map((l) => l.width)) / 100, h: (L.H - Math.ceil(100 * 0.4) * 2) / 100 };
}
