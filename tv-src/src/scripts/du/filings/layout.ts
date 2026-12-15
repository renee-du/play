// Text -> LED dot mask. The phrase is set in DM Sans Bold (the footer sign's
// typeface), rasterised over the panel's dot grid with supersampling, and each
// cell lights when the letterform covers enough of it. Binary, like a real sign.
import fontJson from '../../fonts/dm-sans-bold.typeface.json';

type Glyph = { ha: number; o?: string };
const data = fontJson as unknown as { glyphs: Record<string, Glyph>; resolution: number; kerning: Record<string, number> };

const TRACKING = -0.02;   // em, tight like a display setting
const WORD_SPACE = 0.8;   // of the font's own space
export const LEADING = 1.04;
export const X_TOP = 0.74; // ascender height of l/t/d/h, em

/** Width of one line, in em. */
export function lineWidth(text: string) {
  const s = 1 / data.resolution;
  let x = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], g = data.glyphs[ch];
    if (!g) continue;
    if (ch === ' ') { x += g.ha * s * WORD_SPACE; continue; }
    x += g.ha * s + (data.kerning[ch + (text[i + 1] ?? '')] ?? 0) * s + TRACKING;
  }
  return x - TRACKING;
}

/** Appends one glyph outline to a canvas path. `x`, `base` in canvas px; `k` px per font unit. */
function glyphPath(c: CanvasRenderingContext2D, ch: string, x: number, base: number, k: number) {
  const o = data.glyphs[ch]?.o;
  if (!o) return;
  const t = o.split(' ');
  const X = (v: string) => x + +v * k, Y = (v: string) => base - +v * k;
  for (let i = 0; i < t.length;) {
    const cmd = t[i++];
    if (cmd === 'm') c.moveTo(X(t[i++]), Y(t[i++]));
    else if (cmd === 'l') c.lineTo(X(t[i++]), Y(t[i++]));
    else if (cmd === 'q') { const ex = X(t[i++]), ey = Y(t[i++]); c.quadraticCurveTo(X(t[i++]), Y(t[i++]), ex, ey); }
    else if (cmd === 'b') { const ex = X(t[i++]), ey = Y(t[i++]); const ax = X(t[i++]), ay = Y(t[i++]); c.bezierCurveTo(ax, ay, X(t[i++]), Y(t[i++]), ex, ey); }
  }
}

export interface Grid { cols: number; rows: number; pitch: number; ox: number; oy: number }

const SS = 4; // supersamples per dot, per axis

/** Rasterises `lines` (centred, em size `emPx`) onto the grid; returns 1 per lit cell.
 *  The lit block is then shifted by whole cells so it sits optically centred. */
export function rasterise(lines: string[], g: Grid, emPx: number): Uint8Array {
  const W = g.cols * SS, H = g.rows * SS;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  const em = (emPx / g.pitch) * SS;          // em in canvas px
  const k = em / data.resolution;
  const blockH = (lines.length - 1) * LEADING + X_TOP;
  let base = H / 2 - (blockH / 2) * em + X_TOP * em;
  c.fillStyle = '#fff';
  c.beginPath();
  for (const line of lines) {
    let x = W / 2 - (lineWidth(line) / 2) * em;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i], gl = data.glyphs[ch];
      if (!gl) continue;
      if (ch === ' ') { x += gl.ha * k * WORD_SPACE; continue; }
      glyphPath(c, ch, x, base, k);
      x += gl.ha * k + (data.kerning[ch + (line[i + 1] ?? '')] ?? 0) * k + TRACKING * em;
    }
    base += LEADING * em;
  }
  c.fill('nonzero');
  const px = c.getImageData(0, 0, W, H).data;
  const raw = new Uint8Array(g.cols * g.rows);
  let lo = g.cols, hi = -1, top = g.rows, bot = -1;
  for (let r = 0; r < g.rows; r++) for (let q = 0; q < g.cols; q++) {
    let sum = 0;
    for (let y = 0; y < SS; y++) {
      const row = ((r * SS + y) * W + q * SS) * 4 + 3;
      for (let x = 0; x < SS; x++) sum += px[row + x * 4];
    }
    if (sum / (SS * SS * 255) > 0.42) {
      raw[r * g.cols + q] = 1;
      lo = Math.min(lo, q); hi = Math.max(hi, q); top = Math.min(top, r); bot = Math.max(bot, r);
    }
  }
  if (hi < 0) return raw;
  const sx = Math.round((g.cols - 1 - hi - lo) / 2), sy = Math.round((g.rows - 1 - bot - top) / 2);
  if (!sx && !sy) return raw;
  const out = new Uint8Array(raw.length);
  for (let r = top; r <= bot; r++) for (let q = lo; q <= hi; q++) {
    if (!raw[r * g.cols + q]) continue;
    const nr = r + sy, nq = q + sx;
    if (nr >= 0 && nr < g.rows && nq >= 0 && nq < g.cols) out[nr * g.cols + nq] = 1;
  }
  return out;
}

const ALPHA = 'abcdefghijklmnopqrstuvwxyz';
/** The same lines with every letter swapped for a random one: the sign's garbage frames. */
export function scramble(lines: string[]) {
  return lines.map((l) => l.replace(/[a-z’']/g, () => ALPHA[(Math.random() * 26) | 0]));
}
