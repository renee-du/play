// Shared lettering for the channel dial: "let's du this" in DM Sans Bold, from the same typeface
// JSON as the footer sign, as 3D geometry (for the extruded channels) and as canvas paths (for the
// channels drawn flat: neon, letterpress, the test card, the LED mask).
import * as THREE from 'three';
import { Font, type FontData } from 'three/examples/jsm/loaders/FontLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import fontJson from '../../fonts/dm-sans-bold.typeface.json';

type FontJson = FontData & { kerning: Record<string, number> };
const data = fontJson as unknown as FontJson;
export const font = new Font(data);

export const PHRASE = "let's du this";
const TRACKING = -0.025;
const WORD_SPACE = 0.8;
export const LEADING = 1.02;

/** The phrase on one line, or with "this" dropped to a second line on narrow screens. */
export const rows = (twoLines: boolean) => (twoLines ? ["let's du", 'this'] : [PHRASE]);

interface Glyph { ch: string; x: number; word: number; shapes: THREE.Shape[] }

/** Lays out one line at 1 unit = 1 em, glyph by glyph so tracking and kerning apply. */
function layoutLine(text: string) {
  const scale = 1 / data.resolution;
  const glyphs: Glyph[] = [];
  let x = 0, word = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const g = data.glyphs[ch];
    if (!g) continue;
    if (ch === ' ') { x += g.ha * scale * WORD_SPACE; word++; continue; }
    glyphs.push({ ch, x, word, shapes: font.generateShapes(ch, 1) });
    x += g.ha * scale + (data.kerning[ch + (text[i + 1] ?? '')] ?? 0) * scale + TRACKING;
  }
  return { glyphs, width: x - TRACKING };
}

/** Extruded phrase, centred, with its bounding box computed. */
export function phraseGeometry(lines: string[], opts: THREE.ExtrudeGeometryOptions) {
  const parts: THREE.BufferGeometry[] = [];
  lines.forEach((line, row) => {
    const { glyphs, width } = layoutLine(line);
    for (const g of glyphs) {
      const geo = new THREE.ExtrudeGeometry(g.shapes, opts);
      geo.translate(g.x - width / 2, -row * LEADING, 0);
      parts.push(geo);
    }
  });
  const geo = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  geo.center();
  geo.computeBoundingBox();
  return geo;
}

export interface Lettering {
  /** One Path2D per glyph contour group, in em units, y down, centred on the ink box. */
  glyphs: { ch: string; word: number; paths: Path2D[] }[];
  width: number;   // ink box, em
  height: number;
}

/** The phrase as canvas paths. Each shape is its own Path2D (filled even-odd with its holes), so
 *  overlapping contours in a glyph still union cleanly when every path is filled. */
export function lettering(lines: string[]): Lettering {
  const out: Lettering['glyphs'] = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let base = 0;
  lines.forEach((line, row) => {
    const { glyphs, width } = layoutLine(line);
    for (const g of glyphs) {
      const paths: Path2D[] = [];
      for (const s of g.shapes) {
        const p = new Path2D();
        const contour = (pts: THREE.Vector2[]) => {
          pts.forEach((v, i) => {
            const x = v.x + g.x - width / 2, y = -v.y + row * LEADING;
            minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
            if (i) p.lineTo(x, y); else p.moveTo(x, y);
          });
          p.closePath();
        };
        contour(s.getPoints(10));
        s.holes.forEach((h) => contour(h.getPoints(10)));
        paths.push(p);
      }
      out.push({ ch: g.ch, word: base + g.word, paths });
    }
    base += line.split(' ').length;
  });
  // recentre on the ink box
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const m = new DOMMatrix().translate(-cx, -cy);
  for (const g of out) g.paths = g.paths.map((p) => { const q = new Path2D(); q.addPath(p, m); return q; });
  return { glyphs: out, width: maxX - minX, height: maxY - minY };
}

/** Fills the lettering at `size` px per em centred on (x, y). `pick` limits it to some glyphs. */
export function fillLettering(ctx: CanvasRenderingContext2D, L: Lettering, x: number, y: number, size: number, pick?: (g: Lettering['glyphs'][number]) => boolean, rule: CanvasFillRule = 'evenodd') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  for (const g of L.glyphs) {
    if (pick && !pick(g)) continue;
    for (const p of g.paths) ctx.fill(p, rule);
  }
  ctx.restore();
}

/** Strokes the lettering's outlines, `width` px wide. */
export function strokeLettering(ctx: CanvasRenderingContext2D, L: Lettering, x: number, y: number, size: number, width: number, pick?: (g: Lettering['glyphs'][number]) => boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineWidth = width / size;
  ctx.lineJoin = 'round';
  for (const g of L.glyphs) {
    if (pick && !pick(g)) continue;
    for (const p of g.paths) ctx.stroke(p);
  }
  ctx.restore();
}

/** True when this browser's 2D canvas honours `ctx.filter = 'blur(..)'`. */
let filterOk: boolean | null = null;
function canFilter() {
  if (filterOk === null) {
    const c = document.createElement('canvas').getContext('2d')!;
    c.filter = 'blur(2px)';
    filterOk = c.filter === 'blur(2px)';
  }
  return filterOk;
}

/** Draws `src` blurred by roughly `r` px into ctx (additively when `add`). Falls back to a
 *  downscale-upscale blur where canvas filters are missing (older Safari). */
export function drawBlurred(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, r: number, add = true) {
  ctx.save();
  if (add) ctx.globalCompositeOperation = 'lighter';
  if (r < 0.5) { ctx.drawImage(src, 0, 0); ctx.restore(); return; }
  if (canFilter()) {
    ctx.filter = `blur(${r}px)`;
    ctx.drawImage(src, 0, 0);
  } else {
    const k = Math.max(1, r / 1.5);
    const w = Math.max(1, Math.round(src.width / k)), h = Math.max(1, Math.round(src.height / k));
    const a = document.createElement('canvas'); a.width = w; a.height = h;
    const ac = a.getContext('2d')!;
    ac.imageSmoothingQuality = 'high';
    ac.drawImage(src, 0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(a, 0, 0, src.width, src.height);
  }
  ctx.restore();
}

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
