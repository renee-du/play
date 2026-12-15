// Channel 5, postcard: a blank card on the lavender desk, and a fountain pen that writes
// "let's du this" across it in a connected cursive hand each time the station comes into tune.
// The letterforms and the pen's whole performance come from cursive.ts: strictly left to right
// (the t crossed and the apostrophe made before the s, the i dotted before its s), quick on the
// straights, braking into curves and cusps, hopping between letters with the nib just off the
// paper. Here that becomes a picture: the ink is one continuous ribbon per run whose width comes
// from the nib's angle (thick downstrokes, thin hairlines) and the pressure, its edges feathered
// into the paper's fibre, glossy-wet just behind the nib and drying matte over about a second,
// pooling where the pen lands and turns, darker where lines cross. The pen's nib sits exactly on
// the line; its barrel points from the nib back to the knuckles of a hand off-frame lower right,
// so it swings and foreshortens as the fingers reach and the hand glides on word by word. It rises
// a few px between strokes (its shadow spreading, then tightening as it lands), and it glides in
// from off the frame and, when the phrase is done, lifts and glides off again.
//
// With `font` set (/du/8-10), the same pen writes the phrase in a Google handwriting font
// instead: fontScript.ts plans the path through the font's strokes and stamps each pixel of its
// coverage with the moment the nib reaches it, and the ink shader below reads that texture.
import * as THREE from 'three';
import { writeScript, type Script } from './cursive';
import { loadPenFont, writeFont, fontBox, PEN_FONTS, type Track, type FontWriting } from './fontScript';
import type { Channel, Frame } from './channels';

const CARD_ANGLE = -0.03;               // rad
const START = 0.12;                      // s after tuning in, the script's time 0: it writes at once
const PEN_ANGLE = 0.82;                 // rad, the knuckles up and to the right of the hand's centre
const KNUCKLE = 0.95;                   // the knuckles' distance from the hand's centre, pen lengths

const inkVert = /* glsl */ `
attribute float aT;       // when the nib passes here, s
attribute vec2 aV;        // across the ribbon (1 = its edge) / a disc's local coords
attribute float aW;       // half-width, px
attribute float aP;       // pooling, 0..1
varying float vT;
varying vec2 vV;
varying float vW;
varying float vP;
varying vec2 vPos;
void main() {
  vT = aT; vV = aV; vW = aW; vP = aP; vPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const inkFrag = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uDisc;
uniform float uPx;        // station px per css px
varying float vT;
varying vec2 vV;
varying float vW;
varying float vP;
varying vec2 vPos;
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float age = uTime - vT;
  if (age < 0.0) discard;
  float d = uDisc > 0.5 ? length(vV) : abs(vV.x);
  // the edge wanders a little with the paper's fibre, and a faint halo wicks out into it
  float fib = vnoise(vPos * 0.8) * 0.6 + vnoise(vPos * 2.3 + 7.0) * 0.4;
  float edge = 1.0 - 0.12 * fib;
  float aa = 0.9 / max(vW * uPx, 0.6);
  float a = 1.0 - smoothstep(edge - aa, edge + aa, d);
  float halo = (1.0 - smoothstep(edge, edge + 0.3, d)) * 0.16 * smoothstep(0.35, 0.8, fib) * smoothstep(0.0, 0.5, age);
  a = max(a, halo);
  if (a <= 0.004) discard;
  // the nib's end of the line is soft for a couple of thousandths of a second
  a *= smoothstep(0.0, 0.004, age);
  // wet: deep blue-black, glossy; dry (about a second): royal ink, matte, gathered at the edges
  float wet = exp(-age * 2.0);
  vec3 dry = vec3(0.09, 0.11, 0.38) * (0.95 + 0.07 * hash(floor(vPos * uPx * 0.7)));
  vec3 col = mix(dry, vec3(0.02, 0.025, 0.13), wet);
  col *= 1.0 - 0.13 * smoothstep(0.45, 1.0, d) * (1.0 - wet);
  col *= 1.0 - 0.3 * vP;
  float side = uDisc > 0.5 ? vV.x * 0.7 + vV.y * 0.7 : vV.x;
  col += vec3(0.55, 0.6, 0.85) * wet * smoothstep(0.55, 0.0, abs(side + 0.3)) * 0.3;
  gl_FragColor = vec4(col, a * mix(0.92, 0.97, wet));
}`;
// the font's ink: the same wet-to-matte ink, read per pixel from fontScript's texture
const fontInkVert = /* glsl */ `
varying vec2 vUv;
varying vec2 vPos;
void main() { vUv = uv; vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const fontInkFrag = /* glsl */ `
precision highp float;
uniform sampler2D tInk;   // r: when the nib gets here (s), g: coverage, b: from the centreline (1 = edge), a: pooling
uniform float uTime;
uniform float uPx;
varying vec2 vUv;
varying vec2 vPos;
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec4 s = texture2D(tInk, vUv);
  float age = uTime - s.r;
  if (age < 0.0) discard;
  // the edge wanders a little with the paper's fibre, and a faint halo wicks out into it
  float fib = vnoise(vPos * 0.8) * 0.6 + vnoise(vPos * 2.3 + 7.0) * 0.4;
  float a = smoothstep(0.1, 0.62, s.g - 0.12 * (fib - 0.5));
  float halo = smoothstep(0.0, 0.25, s.g) * 0.16 * smoothstep(0.35, 0.8, fib) * smoothstep(0.0, 0.5, age);
  a = max(a, halo);
  if (a <= 0.004) discard;
  a *= smoothstep(0.0, 0.004, age);
  float d = s.b;
  float wet = exp(-age * 2.0);
  vec3 dry = vec3(0.09, 0.11, 0.38) * (0.95 + 0.07 * hash(floor(vPos * uPx * 0.7)));
  vec3 col = mix(dry, vec3(0.02, 0.025, 0.13), wet);
  col *= 1.0 - 0.13 * smoothstep(0.45, 1.0, d) * (1.0 - wet);
  col *= 1.0 - 0.3 * s.a;
  col += vec3(0.55, 0.6, 0.85) * wet * smoothstep(0.3, 0.0, abs(d - 0.4)) * 0.22;
  gl_FragColor = vec4(col, a * mix(0.92, 0.97, wet));
}`;
const spriteFrag = /* glsl */ `
precision highp float;
uniform sampler2D tMap;
uniform float uOpacity;
varying vec2 vUv;
void main() { vec4 c = texture2D(tMap, vUv); gl_FragColor = vec4(c.rgb, c.a * uOpacity); }`;
const spriteVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** The pen, lying along +x from its nib at (0, mid): a navy lacquer fountain pen, lit from above.
 *  With `blur` > 0, its silhouette blurred by that much (a shadow). */
function drawPen(len: number, thick: number, blur = 0) {
  const shadow = blur > 0;
  const S = 2;
  const c = document.createElement('canvas');
  const pad = shadow ? blur * 2.5 + 2 : 2;
  c.width = Math.ceil((len + pad * 2) * S); c.height = Math.ceil((thick + pad * 2) * S);
  const g = c.getContext('2d')!;
  g.scale(S, S);
  g.translate(pad, pad);
  const m = thick / 2;
  const body = (x0: number, x1: number, r0: number, r1: number, stops: [number, string][], round = 0) => {
    const gr = g.createLinearGradient(0, m - Math.max(r0, r1), 0, m + Math.max(r0, r1));
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = shadow ? '#000' : gr;
    g.beginPath();
    g.moveTo(x0, m - r0); g.lineTo(x1 - round, m - r1);
    if (round) g.quadraticCurveTo(x1, m - r1, x1, m); else g.lineTo(x1, m - r1);
    if (round) g.quadraticCurveTo(x1, m + r1, x1 - round, m + r1); else g.lineTo(x1, m + r1);
    g.lineTo(x0, m + r0); g.closePath(); g.fill();
  };
  const lacquer: [number, string][] = [[0, '#040405'], [0.18, '#2a2b31'], [0.3, '#6b6d76'], [0.38, '#1f2026'], [0.75, '#0b0b0e'], [0.92, '#1d1e23'], [1, '#040405']];
  const metal: [number, string][] = [[0, '#0a0a0c'], [0.25, '#5d5f68'], [0.45, '#24252b'], [0.8, '#111114'], [1, '#050506']];
  const black: [number, string][] = [[0, '#050508'], [0.25, '#4a4c60'], [0.4, '#16171f'], [1, '#050508']];
  const L = len;
  // nib: a pointed steel nib with its slit and breather hole
  const nibL = L * 0.1;
  const ng = g.createLinearGradient(0, m - thick * 0.3, 0, m + thick * 0.3);
  ng.addColorStop(0, '#16171b'); ng.addColorStop(0.3, '#6a6c75'); ng.addColorStop(0.55, '#2a2b31'); ng.addColorStop(1, '#0c0c0f');
  g.fillStyle = shadow ? '#000' : ng;
  g.beginPath();
  g.moveTo(0, m); g.quadraticCurveTo(nibL * 0.5, m - thick * 0.12, nibL, m - thick * 0.3);
  g.lineTo(nibL * 1.15, m - thick * 0.3); g.lineTo(nibL * 1.15, m + thick * 0.3); g.lineTo(nibL, m + thick * 0.3);
  g.quadraticCurveTo(nibL * 0.5, m + thick * 0.12, 0, m); g.fill();
  if (!shadow) {
    g.strokeStyle = '#2b2f3c'; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(1, m); g.lineTo(nibL * 0.62, m); g.stroke();
    g.fillStyle = '#2b2f3c'; g.beginPath(); g.arc(nibL * 0.68, m, thick * 0.05, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3a3b42'; g.fillRect(nibL * 0.82, m - thick * 0.22, 1, thick * 0.44);
  }
  // grip section, a gold ring, the barrel, a ring, the cap end with its clip
  body(nibL * 1.1, L * 0.24, thick * 0.3, thick * 0.4, black);
  body(L * 0.24, L * 0.255, thick * 0.43, thick * 0.43, metal);
  body(L * 0.255, L * 0.86, thick * 0.45, thick * 0.5, lacquer);
  body(L * 0.86, L * 0.88, thick * 0.5, thick * 0.5, metal);
  body(L * 0.88, L, thick * 0.5, thick * 0.42, lacquer, thick * 0.35);
  if (!shadow) {
    // clip, lying along the top of the cap end
    const cg = g.createLinearGradient(0, m - thick * 0.62, 0, m - thick * 0.38);
    cg.addColorStop(0, '#6a6c75'); cg.addColorStop(0.5, '#1e1f24'); cg.addColorStop(1, '#060607');
    g.fillStyle = cg;
    g.beginPath(); g.roundRect(L * 0.66, m - thick * 0.6, L * 0.27, thick * 0.17, thick * 0.08); g.fill();
    g.beginPath(); g.arc(L * 0.672, m - thick * 0.51, thick * 0.11, 0, Math.PI * 2); g.fill();
  }
  if (shadow) {
    const b = document.createElement('canvas');
    b.width = c.width; b.height = c.height;
    const bg = b.getContext('2d')!;
    bg.filter = `blur(${blur * S}px)`;
    bg.drawImage(c, 0, 0);
    return { canvas: b, pad };
  }
  return { canvas: c, pad };
}



/** `font`: a key of PEN_FONTS to write in that font; otherwise the hand-drawn cursive. */
export function postcardPen(opts: { font?: string } = {}): Channel {
  const font = opts.font && PEN_FONTS[opts.font] ? opts.font : undefined;
  // the font loads in the background; until it's in, the card waits blank (if it fails, cursive)
  let fontState: 'none' | 'loading' | 'ready' | 'failed' = font ? 'loading' : 'none';
  // once it's in, the script is built in idle time (it's heavy), not on the first frame it's seen
  let lastF: Frame | null = null;
  const rebuild = () => {
    key = '';
    const go = () => { if (lastF && key === '') { key = `${lastF.W}x${lastF.H}`; build(lastF); } };
    'requestIdleCallback' in window ? (window as Window).requestIdleCallback(go, { timeout: 2000 }) : setTimeout(go, 50);
  };
  if (font) loadPenFont(font).then(() => { fontState = 'ready'; rebuild(); }, () => { fontState = 'failed'; rebuild(); });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);
  const inkU = { uTime: { value: 0 }, uDisc: { value: 0 }, uPx: { value: 1 } };
  const inkMat = new THREE.ShaderMaterial({ vertexShader: inkVert, fragmentShader: inkFrag, uniforms: inkU, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const discMat = new THREE.ShaderMaterial({ vertexShader: inkVert, fragmentShader: inkFrag, uniforms: { ...inkU, uDisc: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const sprite = (renderOrder: number) => {
    const mat = new THREE.ShaderMaterial({ vertexShader: spriteVert, fragmentShader: spriteFrag, uniforms: { tMap: { value: null }, uOpacity: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.renderOrder = renderOrder;
    mesh.frustumCulled = false;
    return mesh;
  };
  const paper = sprite(0);
  const ink = new THREE.Mesh(new THREE.BufferGeometry(), inkMat); ink.renderOrder = 1; ink.frustumCulled = false;
  const pools = new THREE.Mesh(new THREE.BufferGeometry(), discMat); pools.renderOrder = 2; pools.frustumCulled = false;
  // two shadows, crisp and soft, crossfaded as the pen touches down and lifts
  const shadowSharp = sprite(3), shadowSoft = sprite(3), pen = sprite(4);
  const sharpPivot = new THREE.Group(), softPivot = new THREE.Group(), penPivot = new THREE.Group();
  sharpPivot.add(shadowSharp); softPivot.add(shadowSoft); penPivot.add(pen);
  const fontU = { tInk: { value: null as THREE.Texture | null }, uTime: inkU.uTime, uPx: inkU.uPx };
  const fontInk = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader: fontInkVert, fragmentShader: fontInkFrag, uniforms: fontU, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  fontInk.renderOrder = 1; fontInk.frustumCulled = false; fontInk.visible = false;
  scene.add(paper, ink, pools, fontInk, softPivot, sharpPivot, penPivot);
  const opacity = (m: THREE.Mesh) => (m.material as THREE.ShaderMaterial).uniforms.uOpacity;

  let script: Track | null = null, lines = 0, key = '', penLen = 100, cursive = false;
  // time spent waiting for the font on this visit, which the performance starts after
  let wait = 0, lastSince = 0;
  // the script's x-height units -> station css px
  const place = { k: 1, ox: 0, oy: 0, cos: 1, sin: 0, cx: 0, cy: 0 };
  const map = (x: number, y: number) => {
    const X = x * place.k + place.ox, Y = y * place.k + place.oy;
    return { x: place.cx + X * place.cos - Y * place.sin, y: place.cy + X * place.sin + Y * place.cos };
  };

  const build = (f: Frame) => {
    const W = f.cssW, H = f.cssH, s = f.scale;
    camera.right = W; camera.bottom = -H; camera.updateProjectionMatrix();
    inkU.uPx.value = s;
    // ── the desk and the blank card ──
    const c = document.createElement('canvas');
    c.width = Math.round(W * s); c.height = Math.round(H * s);
    const g = c.getContext('2d')!;
    g.scale(s, s);
    const desk = g.createRadialGradient(W * 0.35, H * 0.2, 0, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.7);
    desk.addColorStop(0, '#ebe6f6'); desk.addColorStop(1, '#b7aed6');
    g.fillStyle = desk; g.fillRect(0, 0, W, H);
    grain(g, W, H, 0.1);
    const narrow = W / H < 1.1;
    // kept clear of the hint pill along the bottom of the screen
    const cw = Math.min(W * (narrow ? 0.9 : 0.72), H * (narrow ? 0.62 : 0.64) * 1.5), ch = cw / 1.5;
    const cx = W / 2, cy = H / 2 - H * 0.05;
    g.save();
    g.translate(cx, cy); g.rotate(CARD_ANGLE);
    g.shadowColor = 'rgba(30, 24, 70, 0.28)'; g.shadowBlur = 28; g.shadowOffsetY = 12; g.shadowOffsetX = 4;
    g.fillStyle = '#fbf8f1'; g.fillRect(-cw / 2, -ch / 2, cw, ch);
    g.shadowColor = 'transparent';
    g.beginPath(); g.rect(-cw / 2, -ch / 2, cw, ch); g.clip();
    grain(g, cw, ch, 0.09, -cw / 2, -ch / 2);
    const age = g.createRadialGradient(0, -ch * 0.1, cw * 0.3, 0, 0, cw * 0.75);
    age.addColorStop(0, 'rgba(185,169,138,0)'); age.addColorStop(1, 'rgba(185,169,138,0.16)');
    g.fillStyle = age; g.fillRect(-cw / 2, -ch / 2, cw, ch);
    g.restore();
    paper.material.uniforms.tMap.value?.dispose();
    const pt = new THREE.CanvasTexture(c); pt.minFilter = THREE.LinearFilter; pt.generateMipmaps = false;
    paper.material.uniforms.tMap.value = pt;
    paper.scale.set(W, H, 1); paper.position.set(W / 2, -H / 2, 0);

    // ── the pen and its shadows ──
    penLen = Math.min(H * 0.6, cw * 0.5);
    const thick = penLen * 0.085;
    const setPen = (mesh: THREE.Mesh, blur: number) => {
      const { canvas, pad } = drawPen(penLen, thick, blur);
      const mat = mesh.material as THREE.ShaderMaterial;
      mat.uniforms.tMap.value?.dispose();
      const t = new THREE.CanvasTexture(canvas); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
      mat.uniforms.tMap.value = t;
      const pw = penLen + pad * 2, ph = thick + pad * 2;
      mesh.scale.set(pw, ph, 1);
      mesh.position.set(pw / 2 - pad, 0, 0);   // nib tip at the pivot
    };
    setPen(pen, 0); setPen(shadowSharp, thick * 0.12); setPen(shadowSoft, thick * 0.55);

    // ── the writing ──
    const want = narrow ? 2 : 1;
    const fitK = (b: { x0: number; y0: number; x1: number; y1: number }) =>
      Math.min((cw * 0.8) / (b.x1 - b.x0), (ch * (narrow ? 0.74 : 0.62)) / (b.y1 - b.y0));
    const useFont = font && fontState === 'ready';
    if (font && !useFont && fontState === 'loading') { script = null; ink.visible = pools.visible = fontInk.visible = false; return; }
    let fw: FontWriting | null = null;
    if (useFont) {
      // rasterised near the size it's shown (a step of a 1.25 ladder, so resizes reuse it)
      const fb = fontBox(font, want === 2);
      const kGuess = fitK({ x0: 0, y0: 0, x1: fb.w, y1: fb.h });
      const xh = Math.min(150, Math.max(48, kGuess * s * 1.25));
      fw = writeFont(font, want === 2, Math.round(1.25 ** Math.round(Math.log(xh) / Math.log(1.25))));
      script = fw; cursive = false;
    } else if (!script || !cursive || want !== lines) { lines = want; script = writeScript(want === 2, 7); cursive = true; }
    const b = script.box;
    place.k = fitK(b);
    place.ox = -((b.x0 + b.x1) / 2) * place.k;
    place.oy = -((b.y0 + b.y1) / 2) * place.k - ch * 0.02;
    place.cos = Math.cos(CARD_ANGLE); place.sin = Math.sin(CARD_ANGLE); place.cx = cx; place.cy = cy;
    ink.visible = pools.visible = !fw;
    fontInk.visible = !!fw;
    if (fw) {
      // a quad over the raster, placed and tilted with the card
      const c4 = [map(0, 0), map(fw.w, 0), map(fw.w, fw.h), map(0, fw.h)];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(c4.flatMap((p) => [p.x, -p.y, 0]), 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      fontInk.geometry.dispose(); fontInk.geometry = geo;
      fontU.tInk.value = fw.tex;
    } else buildInk(script as Script, place.k, map, ink, pools);
  };

  return {
    name: 'postcard',
    prepare(f) { lastF = f; const k2 = `${f.W}x${f.H}`; if (k2 !== key) { key = k2; build(f); } },
    draw(f, target) {
      lastF = f;
      const k2 = `${f.W}x${f.H}`;
      if (k2 !== key) { key = k2; build(f); }
      if (f.since < lastSince) wait = 0;
      lastSince = f.since;
      const W = f.cssW, H = f.cssH;
      const r = f.renderer;
      if (!script) {
        // the font is still on its way: the blank card, no pen yet
        wait = f.since;
        opacity(pen).value = opacity(shadowSharp).value = opacity(shadowSoft).value = 0;
        r.setRenderTarget(target);
        r.setClearColor(0xd9d4e6, 1);
        r.clear();
        r.render(scene, camera);
        r.setClearColor(0x07081a, 1);
        return;
      }
      const sc = script;
      const time = f.reduce ? 1e4 : f.since - wait - START;
      inkU.uTime.value = time;
      // ── where the nib is, how high, and where the hand is (station css px) ──
      // the script's 240 Hz track, interpolated so it's smooth at any refresh
      const at = (tt: number) => {
        const p = sc.pen, hd = sc.hand, u = Math.max(0, Math.min(p.n - 1.001, tt / p.dt)), i = Math.floor(u), r = u - i;
        const L = (a: Float32Array) => a[i] + (a[i + 1] - a[i]) * r;
        const nib = map(L(p.x), L(p.y)), hand = map(L(hd.x), L(hd.y));
        return { x: nib.x, y: nib.y, z: L(p.z), hx: hand.x, hy: hand.y };
      };
      let q: ReturnType<typeof at>, hidden = false;
      if (time < 0) {
        q = at(0);   // poised just over the first stroke as the channel comes in
      } else if (time < sc.end) {
        q = at(time);
      } else {
        // done: no stop-and-go. The last stroke carries on into the air (follow-through), the hand
        // slows as it comes up and turns, then draws back towards the writer, down and to the right,
        // gathering speed; the hand leads, so the pen tips as it goes, and it rises off the paper
        const a = at(sc.end), b0 = at(sc.end - 0.04), tt = time - sc.end;
        const D = 0.95, u = Math.min(1, tt / D);
        let vx = (a.x - b0.x) / 0.04, vy = (a.y - b0.y) / 0.04;
        const vm = Math.hypot(vx, vy), vmax = penLen * 0.9;
        if (vm > vmax) { vx *= vmax / vm; vy *= vmax / vm; }
        const p0 = { x: a.x, y: a.y };
        const p3 = { x: W + penLen * 0.2, y: H + penLen * 0.45 };
        const c1 = { x: p0.x + vx * 0.22 + penLen * 0.05, y: p0.y + vy * 0.22 - penLen * 0.12 };
        const c2 = { x: p3.x - penLen * 0.32, y: p3.y - penLen * 0.42 };
        const bez = (e: number) => {
          const m = 1 - e;
          return { x: m * m * m * p0.x + 3 * m * m * e * c1.x + 3 * m * e * e * c2.x + e * e * e * p3.x,
            y: m * m * m * p0.y + 3 * m * m * e * c1.y + 3 * m * e * e * c2.y + e * e * e * p3.y };
        };
        // time warp: a brisk follow-through, then straight on, gathering speed (no lingering at the end)
        const warp = (v: number) => 0.12 * Math.sin(Math.min(1, v / 0.16) * Math.PI / 2) + 0.88 * Math.pow(Math.max(0, (v - 0.06) / 0.94), 1.7);
        const ep = Math.min(1, warp(u)), eh = Math.min(1, warp(Math.min(1, u * 1.12 + 0.02)));
        const P = bez(ep), Hh = bez(eh);
        const lift = minJerk(Math.min(1, tt / 0.2));
        q = { x: P.x, y: P.y, z: Math.max(a.z, lift) + 2.2 * ep * ep,
          hx: a.hx + (Hh.x - p0.x) * 1.05, hy: a.hy + (Hh.y - p0.y) * 0.95 };
        hidden = u >= 1;
      }
      // ── the pen pivots about the hand: its barrel points from the nib to the knuckles, so its
      //    angle and foreshortening change as the fingers reach and the hand moves on ──
      const kx = q.hx + KNUCKLE * penLen * Math.cos(PEN_ANGLE), ky = q.hy - KNUCKLE * penLen * Math.sin(PEN_ANGLE);
      const dist = Math.hypot(kx - q.x, ky - q.y);
      const tremor = f.reduce ? 0 : 0.0025 * Math.sin(f.t * 53) + 0.0015 * Math.sin(f.t * 71 + 1.3);
      const z = q.z, zl = Math.min(1, z);
      const ang = Math.atan2(-(ky - q.y), kx - q.x) + tremor + zl * 0.025;
      const reach = THREE.MathUtils.clamp(dist / (KNUCKLE * penLen), 0.9, 1.08);
      // lifted, the nib rises a few px off the paper (far more as it comes and goes)
      const lift = zl * 3.2 + Math.max(0, z - 1) * penLen * 0.05;
      penPivot.position.set(q.x + lift * 0.12, -(q.y - lift), 0);
      penPivot.rotation.z = ang;
      penPivot.scale.set(reach * (1 + lift * 0.002), 1 + lift * 0.002, 1);
      // the light is up and to the left: the shadow falls down-right, further as the pen rises
      const sOff = penLen * 0.01 + lift * 1.4;
      for (const piv of [sharpPivot, softPivot]) {
        piv.position.set(q.x + sOff * 0.55, -(q.y + sOff * 0.8), 0);
        piv.rotation.z = ang - 0.03 - Math.min(0.06, lift * 0.004);
        piv.scale.set(reach, 1, 1);
      }
      const spread = Math.min(1, lift / 4);
      opacity(shadowSharp).value = 0.3 * (1 - spread);
      opacity(shadowSoft).value = 0.08 + 0.14 * spread;
      opacity(pen).value = 1;
      if (hidden || f.reduce) { opacity(pen).value = 0; opacity(shadowSharp).value = 0; opacity(shadowSoft).value = 0; }
      r.setRenderTarget(target);
      r.setClearColor(0xd9d4e6, 1);
      r.clear();
      r.render(scene, camera);
      r.setClearColor(0x07081a, 1);
    },
  };
}

const minJerk = (u: number) => u * u * u * (10 - 15 * u + 6 * u * u);

/** The ink: a ribbon per run (two vertices a sample, each stamped with when the nib reaches it),
 *  and discs where the pen lands, turns and lifts (round ends, and the ink that pools there). */
function buildInk(sc: Script, k: number, map: (x: number, y: number) => { x: number; y: number }, ink: THREE.Mesh, pools: THREE.Mesh) {
  const pos: number[] = [], aT: number[] = [], aV: number[] = [], aW: number[] = [], aP: number[] = [], idx: number[] = [];
  const dpos: number[] = [], dT: number[] = [], dV: number[] = [], dW: number[] = [], dP: number[] = [], didx: number[] = [];
  const half = (w: number) => k * (0.0055 + 0.062 * w);
  const disc = (x: number, y: number, r: number, t: number, p: number) => {
    const b = dpos.length / 3, e = 1.35 + 1.5 / r;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { dpos.push(x + u * r * e, -(y + v * r * e), 0); dV.push(u * e, v * e); dT.push(t); dW.push(r); dP.push(p); }
    didx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (const run of sc.runs) {
    const P = run.pts.map((p) => ({ ...map(p.x, p.y), t: p.t, w: half(p.w) }));
    const n = P.length;
    const base = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)];
      let nx = -(c.y - a.y), ny = c.x - a.x;
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const w = P[i].w, e = 1.35 + 1.5 / w;   // room for the soft edge and the halo
      pos.push(P[i].x + nx * w * e, -(P[i].y + ny * w * e), 0, P[i].x - nx * w * e, -(P[i].y - ny * w * e), 0);
      aT.push(P[i].t, P[i].t); aV.push(e, 0, -e, 0); aW.push(w, w);
      // ink gathers a touch where the pen moved slowly (closely spaced in time)
      const slow = Math.min(1, Math.max(0, ((c.t - a.t) / 2 - 0.004) / 0.012));
      aP.push(slow * 0.35, slow * 0.35);
      if (i < n - 1) idx.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
    }
    const s0 = P[0], s1 = P[n - 1];
    disc(s0.x, s0.y, s0.w * (1.05 + 0.25 * run.startPool), s0.t + 0.002, run.startPool * 0.7);
    disc(s1.x, s1.y, s1.w * (1.0 + 0.2 * run.endPool), s1.t, run.endPool * 0.6);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
  geo.setAttribute('aV', new THREE.Float32BufferAttribute(aV, 2));
  geo.setAttribute('aW', new THREE.Float32BufferAttribute(aW, 1));
  geo.setAttribute('aP', new THREE.Float32BufferAttribute(aP, 1));
  geo.setIndex(idx);
  ink.geometry.dispose(); ink.geometry = geo;
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3));
  pg.setAttribute('aT', new THREE.Float32BufferAttribute(dT, 1));
  pg.setAttribute('aV', new THREE.Float32BufferAttribute(dV, 2));
  pg.setAttribute('aW', new THREE.Float32BufferAttribute(dW, 1));
  pg.setAttribute('aP', new THREE.Float32BufferAttribute(dP, 1));
  pg.setIndex(didx);
  pools.geometry.dispose(); pools.geometry = pg;
}

function grain(g: CanvasRenderingContext2D, w: number, h: number, alpha: number, x = 0, y = 0) {
  const n = document.createElement('canvas');
  n.width = n.height = 192;
  const ng = n.getContext('2d')!;
  const id = ng.createImageData(192, 192);
  for (let i = 0; i < id.data.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 60;
    id.data[i] = v; id.data[i + 1] = v * 0.98; id.data[i + 2] = v * 0.93; id.data[i + 3] = 255;
  }
  ng.putImageData(id, 0, 0);
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = g.createPattern(n, 'repeat')!;
  g.fillRect(x, y, w, h);
  g.restore();
}
