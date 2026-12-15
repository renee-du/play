// The six stations on the channel dial. Each draws "let's du this" in a different life into a
// render target the set's tube (dialCrt.frag.glsl) then shows. Only the one or two stations in
// tune are drawn each frame; each builds its textures lazily, at the target's size.
import * as THREE from 'three';
import { createFilings, type Filings } from '../filings';
import { postcardPen } from './pen';
import { phraseGeometry, rows, lettering, fillLettering, strokeLettering, drawBlurred, makeCanvas, type Lettering } from './text';
import common from '../../../shaders/du/dialCommon.glsl?raw';
import quadVert from '../../../shaders/du/dialQuad.vert.glsl?raw';
import neonFrag from '../../../shaders/du/dialNeon.frag.glsl?raw';
import ledFrag from '../../../shaders/du/dialLed.frag.glsl?raw';
import signBgFrag from '../../../shaders/du/dialSignBg.frag.glsl?raw';
import signVert from '../../../shaders/footerSign.vert.glsl?raw';
import signFrag from '../../../shaders/footerSign.frag.glsl?raw';

export interface Frame {
  renderer: THREE.WebGLRenderer;
  W: number; H: number;        // target size, px
  cssW: number; cssH: number;  // the tile, css px
  scale: number;               // target px per css px
  t: number;                   // seconds, the set's clock
  since: number;               // seconds since this station came into tune
  mouse: { x: number; y: number; hover: number };   // -1..1 over the tile, eased
  reduce: boolean;
}

/** Pointer input a station can use, in the station image's css px (the tube's bulge undone). */
export type StationInput =
  | { kind: 'hover'; x: number; y: number }
  | { kind: 'leave' }
  | { kind: 'press'; x: number; y: number; touch: boolean }
  | { kind: 'drag'; x: number; y: number; dx: number; dy: number; touch: boolean }
  | { kind: 'release'; touch: boolean; dragged: boolean };

export interface Channel {
  name: string;
  /** Pointer events while this station is the one in tune. */
  input?(e: StationInput): void;
  /** The station has just been tuned in by a click at (x, y). */
  arrive?(x: number, y: number): void;
  /** Draws the station into `target` (building its textures first if the size changed). */
  draw(f: Frame, target: THREE.WebGLRenderTarget): void;
  /** Builds ahead of time, so the first visit doesn't hitch. */
  prepare(f: Frame): void;
}

// ── Shared plumbing ────────────────────────────────────────────────────
const quadGeo = new THREE.BufferGeometry();
quadGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const quadCam = new THREE.Camera();

function pass(frag: string, uniforms: Record<string, THREE.IUniform>) {
  const mat = new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: common + frag, uniforms, depthTest: false, depthWrite: false });
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(quadGeo, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { scene, mat, mesh, uniforms };
}

function tex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

/** Rebuild-on-resize helper: `build` runs when the frame size differs from the last build. */
function sized(build: (f: Frame) => void) {
  let key = '';
  return (f: Frame) => {
    const k = `${f.W}x${f.H}`;
    if (k === key) return;
    key = k;
    build(f);
  };
}

const twoLines = (f: Frame) => f.cssW / f.cssH < 1.3;

/** Where the lettering goes: centred, filling `fill` of the width (or `fillH` of the height). */
function fit(f: Frame, L: Lettering, fill: number, fillH: number) {
  const size = Math.min((f.W * fill) / L.width, (f.H * fillH) / L.height);
  return { size, x: f.W / 2, y: f.H / 2 };
}

/** Camera distance so a box fills `fill` of the width and `fillH` of the height. */
function frameBox(camera: THREE.PerspectiveCamera, size: THREE.Vector3, fill: number, fillH: number) {
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  return Math.max(size.x / 2 / (fill * tanV * camera.aspect), size.y / 2 / (fillH * tanV)) + size.z / 2;
}

// ── 1. Indigo: the footer's extruded sign, turning slowly ──────────────
function indigo(): Channel {
  const uniforms = {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2() },
    uHover: { value: 0 },
    uBox: { value: new THREE.Vector4(0, 0, 1, 1) },
  };
  const bg = pass(signBgFrag, { uRes: { value: new THREE.Vector2() }, uShadow: { value: new THREE.Vector4() } });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader: signVert, fragmentShader: signFrag, uniforms }));
  const spinner = new THREE.Group();
  spinner.add(mesh);
  scene.add(spinner);
  let lines = -1;
  // The footer sign's motion: a slow turn, a drag that adds spin, a tilt that springs back.
  const SPIN = 0.16, REST_TILT = 0.08;
  const rot = { y: -0.55, x: REST_TILT, vy: SPIN, vx: 0 };
  let held = false, lastDrag = 0, lastT = 0, cssW = 1, cssH = 1;
  const v = new THREE.Vector3();

  const ensure = sized((f) => {
    const want = twoLines(f) ? 2 : 1;
    if (want !== lines) {
      lines = want;
      mesh.geometry.dispose();
      mesh.geometry = phraseGeometry(rows(want === 2), { depth: 0.26, curveSegments: 14, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.022, bevelSegments: 6 });
    }
    camera.aspect = f.W / f.H;
    camera.updateProjectionMatrix();
    const size = mesh.geometry.boundingBox!.getSize(new THREE.Vector3());
    const d = frameBox(camera, size, lines === 2 ? 0.74 : 0.64, 0.6);
    camera.position.set(0, d * 0.09, d);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    // the word's box on screen at rest, for the face gradient and the shadow
    const box = mesh.geometry.boundingBox!;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    const halfH = ((y1 - y0) / 4) * f.H;
    uniforms.uBox.value.set(((x0 + x1) / 4 + 0.5) * f.W, ((y0 + y1) / 4 + 0.5) * f.H, ((x1 - x0) / 4) * f.W, halfH * 1.25);
    bg.uniforms.uRes.value.set(f.W, f.H);
    bg.uniforms.uShadow.value.set(f.W / 2, (y0 / 2 + 0.5) * f.H - halfH * 0.6, ((x1 - x0) / 4) * f.W * 0.9, halfH * 0.22);
  });

  return {
    name: 'indigo',
    prepare: ensure,
    input(e) {
      if (e.kind === 'press') { held = true; rot.vy = 0; lastDrag = performance.now(); }
      else if (e.kind === 'drag') {
        const now = performance.now();
        const dt = Math.max((now - lastDrag) / 1000, 1e-3);
        lastDrag = now;
        const turn = (e.dx / cssW) * Math.PI * 1.6;
        rot.y += turn;
        rot.vy = THREE.MathUtils.lerp(rot.vy, turn / dt, 0.5);
        if (!e.touch) { rot.x = THREE.MathUtils.clamp(rot.x + (e.dy / cssH) * 1.2, -0.5, 0.6); rot.vx = 0; }
      } else if (e.kind === 'release') {
        if (!held) return;
        held = false;
        // a held pointer leaves no spin behind; a flick keeps its speed, within reason
        if (e.dragged && performance.now() - lastDrag > 80) rot.vy = 0;
        rot.vy = THREE.MathUtils.clamp(rot.vy, -6, 6);
      }
    },
    draw(f, target) {
      ensure(f);
      const dt = Math.min(Math.max(f.t - lastT, 0), 0.05);
      lastT = f.t;
      cssW = f.cssW; cssH = f.cssH;
      const spin = f.reduce ? 0.04 : SPIN;
      if (!held) {
        rot.vy += (spin - rot.vy) * (1 - Math.exp(-dt * 0.9));
        rot.y += rot.vy * dt;
        const tilt = REST_TILT + (f.reduce ? 0 : 0.04 * Math.sin(f.t * 0.21));
        rot.vx += ((tilt - rot.x) * 14 - rot.vx * 5) * dt;
        rot.x += rot.vx * dt;
      }
      spinner.rotation.set(rot.x, rot.y, 0);
      const rotY = rot.y;
      // the shadow narrows as the word turns edge-on
      const sh = bg.uniforms.uShadow.value;
      const k = Math.abs(Math.cos(rotY));
      sh.z = Math.max(uniforms.uBox.value.z * 0.95 * (0.25 + 0.75 * k), sh.w * 2);
      uniforms.uTime.value = f.t;
      uniforms.uMouse.value.set((f.mouse.x * 0.5 + 0.5) * f.W, (f.mouse.y * 0.5 + 0.5) * f.H);
      uniforms.uHover.value = f.mouse.hover;
      const r = f.renderer;
      r.setRenderTarget(target);
      r.render(bg.scene, quadCam);
      r.autoClear = false;
      r.clearDepth();
      r.render(scene, camera);
      r.autoClear = true;
    },
  };
}

// ── 4. Neon: tube bent round each letter, on a brick wall ──────────────
function neon(): Channel {
  const u = {
    tA: { value: null as THREE.Texture | null }, tB: { value: null as THREE.Texture | null },
    tC: { value: null as THREE.Texture | null },
    uRes: { value: new THREE.Vector2() }, uDpr: { value: 1 }, uTime: { value: 0 }, uLa: { value: 1 }, uLb: { value: 1 },
    uCout: { value: 0 }, uCb: { value: 0 },
  };
  const p = pass(neonFrag, u);
  // the sign's layout, kept so one letter's own light can be drawn on its own (tC) when it fails
  let lay: { f: Frame; L: Lettering; size: number; x: number; y: number } | null = null;
  let centres: { x: number; y: number }[] = [];
  // R: the tube (the letters' fill, lightly blurred, read at its half); G and B: the glow, from the
  // outlines only, so the letters' insides stay dark like a real sign's
  const make = (pick: (g: Lettering['glyphs'][number]) => boolean) => {
    const { f, L, size, x, y } = lay!;
    const s = f.scale;
    const out = makeCanvas(f.W, f.H);
    const o = out.getContext('2d')!;
    o.fillStyle = '#000'; o.fillRect(0, 0, f.W, f.H);
    const layer = (color: string, r: number, stroke: number) => {
      const c = makeCanvas(f.W, f.H), cx = c.getContext('2d')!;
      cx.fillStyle = cx.strokeStyle = color;
      if (stroke) strokeLettering(cx, L, x, y, size, stroke, pick);
      // nonzero, so where the font overlaps its own shapes (the e's bar over its bowl) it stays solid
      else fillLettering(cx, L, x, y, size, pick, 'nonzero');
      drawBlurred(o, c, r);
    };
    layer('#f00', size * 0.022, 0);
    layer('#0f0', 7 * s, size * 0.03);
    layer('#00f', 40 * s, size * 0.05);
    return tex(out);
  };
  let act = -1;          // the letter that's pulsing (its own light is in tC)
  const setAct = (i: number) => {
    if (i === act) return;
    act = i;
    u.tC.value?.dispose(); u.tC.value = null;
    if (i >= 0 && lay) {
      const g = lay.L.glyphs[i];
      u.tC.value = make((h) => h === g);
      u.uCb.value = g.word === 1 ? 1 : 0;
    }
  };
  const ensure = sized((f) => {
    const L = lettering(rows(twoLines(f)));
    const { size, x, y } = fit(f, L, twoLines(f) ? 0.8 : 0.72, 0.56);
    lay = { f, L, size, x, y };
    u.tA.value?.dispose(); u.tB.value?.dispose();
    u.tA.value = make((g) => g.word !== 1);
    u.tB.value = make((g) => g.word === 1);
    const was = act; act = -1; setAct(was);
    // each letter's centre, from a small copy of its fill
    const k = 4, sw = Math.ceil(f.W / k), sh = Math.ceil(f.H / k);
    const sc = makeCanvas(sw, sh), sx = sc.getContext('2d', { willReadFrequently: true })!;
    centres = L.glyphs.map((g) => {
      sx.clearRect(0, 0, sw, sh); sx.fillStyle = '#fff';
      fillLettering(sx, L, x / k, y / k, size / k, (h) => h === g);
      const d = sx.getImageData(0, 0, sw, sh).data;
      let ax = 0, ay = 0, n = 0;
      for (let j = 3; j < d.length; j += 4) if (d[j] > 127) { const q = (j - 3) / 4; ax += q % sw; ay += Math.floor(q / sw); n++; }
      return n ? { x: (ax / n + 0.5) * k, y: f.H - (ay / n + 0.5) * k } : { x: -1e6, y: -1e6 };
    });
    u.uRes.value.set(f.W, f.H);
    u.uDpr.value = f.scale;
  });
  // Flicker: both transformers strike as the station comes in; then they hold steady.
  const buzz = (t: number, seed: number) => {
    const n = Math.sin(t * 91.7 + seed) * Math.sin(t * 37.3 + seed * 2.1);
    return n > 0.15 ? 1 : 0.12;
  };

  // The letter under the pointer pulses softly: its light (and the glow it throws on the wall)
  // breathes down and back up, slow and smooth, for as long as the pointer stays; when it leaves,
  // the letter eases back to full.
  let pulse = 0, lc = 1, lastT = 0;
  const breathe = (dt: number, hovering: boolean) => {
    if (hovering) {
      pulse += dt * 1.3 * Math.PI * 2;
      const want = 0.62 + 0.38 * Math.cos(pulse);
      lc += (want - lc) * (1 - Math.exp(-dt / 0.06));
    } else {
      lc += (1 - lc) * (1 - Math.exp(-dt / 0.18));
    }
    return lc;
  };

  return {
    name: 'neon',
    prepare: ensure,
    draw(f, target) {
      ensure(f);
      const s = f.since;
      const dt = Math.min(0.05, Math.max(0, f.t - lastT)); lastT = f.t;
      let la = 1, lb = 1;
      if (!f.reduce) {
        if (s < 0.5) la = buzz(s, 1.0) * Math.min(1, s * 3 + 0.2);
        if (s < 1.1) lb = s < 0.25 ? 0.05 : buzz(s, 4.0);
        la *= 0.985 + 0.015 * Math.sin(f.t * 120);   // mains hum

        // the letter under the pointer (with a little hysteresis so it doesn't hop at the edges)
        const mx = (f.mouse.x * 0.5 + 0.5) * f.W, my = (f.mouse.y * 0.5 + 0.5) * f.H, r = (lay?.size ?? 1) * 0.42;
        let best = -1, bd = Infinity;
        if (f.mouse.hover > 0.5 && s > 1.1) centres.forEach((c, i) => {
          const d = Math.hypot(mx - c.x, my - c.y) * (i === act ? 0.8 : 1);
          if (d < r && d < bd) { bd = d; best = i; }
        });
        if (best >= 0 && best !== act) { setAct(best); pulse = 0; lc = 1; }
        if (act >= 0) {
          const v = breathe(dt, best === act);
          if (best !== act && lc > 0.995) setAct(-1);
          u.uCout.value = act >= 0 ? 1 - v : 0;
        } else u.uCout.value = 0;
      } else { setAct(-1); u.uCout.value = 0; }
      u.uLa.value = la; u.uLb.value = lb; u.uTime.value = f.t;
      f.renderer.setRenderTarget(target);
      f.renderer.render(p.scene, quadCam);
    },
  };
}

// ── 6. Chrome: polished metal on black ice, in its own file (./chrome.ts) ──
import { chrome } from './chrome';
export { chrome };

// ── 3. LED close-up: the shop-front dot-matrix sign, crawling ───────
function led(): Channel {
  const ROWS = 16;
  const u = {
    tMask: { value: null as THREE.Texture | null }, uMask: { value: new THREE.Vector2(1, ROWS) },
    uRes: { value: new THREE.Vector2() }, uPitch: { value: 10 }, uOrigin: { value: new THREE.Vector2() },
    uTop: { value: 0 }, uRows: { value: 1 }, uOffset: { value: 0 }, uTime: { value: 0 }, uBand: { value: 999 }, uBands: { value: 1 },
  };
  const p = pass(ledFrag, u);
  // The mask: the phrase in DM Sans, 14 dots tall, thresholded to 1 bit, with a gap before it repeats.
  const L = lettering(rows(false));
  const em = (ROWS - 2) / L.height;
  const textW = Math.ceil(L.width * em) + 2;
  const maskW = textW + 22;
  const mc = makeCanvas(maskW, ROWS);
  const mx = mc.getContext('2d', { willReadFrequently: true })!;
  mx.fillStyle = '#fff';
  fillLettering(mx, L, textW / 2 + 1, ROWS / 2, em);
  const d = mx.getImageData(0, 0, maskW, ROWS).data;
  for (let i = 0; i < d.length; i += 4) { const on = d[i + 3] > 110 ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = on; d[i + 3] = 255; }
  mx.putImageData(new ImageData(d, maskW, ROWS), 0, 0);
  const mt = new THREE.CanvasTexture(mc);
  mt.magFilter = mt.minFilter = THREE.NearestFilter;
  mt.generateMipmaps = false;
  u.tMask.value = mt;
  u.uMask.value.set(maskW, ROWS);

  let cols = 1, step = 0, acc = 0, lastT = 0;
  const ensure = sized((f) => {
    const pitch = Math.max(5 * f.scale, Math.min((f.H * 0.5) / ROWS, f.W / 44));
    cols = Math.floor(f.W / pitch);
    const rowsN = Math.floor(f.H / pitch);
    u.uPitch.value = pitch;
    u.uOrigin.value.set((f.W - cols * pitch) / 2, (f.H - rowsN * pitch) / 2);
    u.uRows.value = rowsN;
    // tall panels stack the line, each band a little further along
    const BAND = ROWS + 4;
    const bands = Math.max(1, Math.min(3, Math.floor((rowsN + 4) / BAND / 1.25)));
    u.uBand.value = bands > 1 ? BAND : 999;
    u.uBands.value = bands;
    u.uTop.value = Math.floor((rowsN - (bands * BAND - 4)) / 2);
    u.uRes.value.set(f.W, f.H);
  });
  return {
    name: 'led',
    prepare: ensure,
    draw(f, target) {
      ensure(f);
      const dt = Math.min(Math.max(f.t - lastT, 0), 0.1);
      lastT = f.t;
      // The sign starts with the phrase entering from the right each time it comes into tune.
      if (f.since < 0.05) { step = -cols + Math.floor(cols * 0.08); acc = 0; }
      acc += dt * (f.reduce ? 0.4 : 1);
      while (acc > 0.05) { acc -= 0.05; step++; }
      u.uOffset.value = ((step % maskW) + maskW) % maskW;
      u.uTime.value = f.t;
      f.renderer.setRenderTarget(target);
      f.renderer.render(p.scene, quadCam);
    },
  };
}


// ── 2. LED iron filings: the /du/3 panel, its pointer a magnet ─────────
function filings(): Channel {
  let engine: Filings | null = null;
  let lastT = -1, touchDown = false;
  const ensure = (f: Frame) => {
    engine ??= createFilings(f.renderer, f.reduce);
    engine.resize(Math.round(f.cssW), Math.round(f.cssH), f.scale, 0);
  };
  return {
    name: 'filings',
    prepare: ensure,
    input(e) {
      if (!engine) return;
      if (e.kind === 'hover') { if (!touchDown) engine.move(e.x, e.y); }
      else if (e.kind === 'leave') engine.leave();
      else if (e.kind === 'press') { if (e.touch) { touchDown = true; engine.touchDown(e.x, e.y); } }
      else if (e.kind === 'drag') engine.move(e.x, e.y);
      else if (e.kind === 'release' && e.touch) { touchDown = false; engine.leave(); }
    },
    arrive(x, y) { engine?.shock(x, y); },
    draw(f, target) {
      ensure(f);
      const dt = lastT < 0 || f.t - lastT > 0.25 ? 1 / 60 : Math.min(1 / 30, Math.max(1 / 240, f.t - lastT));
      lastT = f.t;
      engine!.frame(f.t, dt, target);
    },
  };
}

/** `penFont`: the postcard's handwriting, a key of PEN_FONTS (fontScript.ts), or the cursive. */
export function makeChannels(opts: { penFont?: string } = {}): Channel[] {
  return [indigo(), filings(), led(), chrome(), postcardPen({ font: opts.penFont }), neon()];
}
