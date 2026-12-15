// LED iron filings: "let's du this" drawn by thousands of LEDs on a dark panel,
// every dot of the panel a filing. The pointer is a magnet: dots in its field
// lean along dipole field lines, lift off their cells and stream around it,
// streaking with speed, then spring home (a touch of overshoot, staggered) and
// click into place with a small flash. Click for a shockwave; the sign then
// refreshes row by row under a scanline, flickering through garbage first.
// createFilings is the panel itself; mount gives it a canvas and a pointer of its own.
import * as THREE from 'three';
import { lineWidth, rasterise, scramble, LEADING, X_TOP, type Grid } from './filings/layout';
import { dotVert, dotFrag, fullVert, downFrag, blurFrag, compFrag } from './filings/shaders';

const TEXT = 'let’s du this';

// Spring home: slightly under-damped so each dot overshoots once and settles.
const K = 240;             // 1/s^2
const ZETA = 0.58;
const K_REFORM = 520;
const ZETA_REFORM = 0.5;
const SHOCK_HOLD = 0.42;   // s before the refresh scan starts
const SCAN_TIME = 0.8;     // s, top to bottom
const FLICKER = 0.24;      // s of garbage per row
const FLICKER_STEP = 0.06;

/** The filings as an engine that draws into any target, so the panel can live on its own page
 *  (mount, below) or as a station inside another piece (the channel dial). Coordinates are css
 *  px of the panel; time is seconds on the caller's clock. */
export interface Filings {
  resize(w: number, h: number, dpr: number, radius?: number): void;
  /** Pointer over the panel (a mouse hovering, or a finger that's down). */
  move(x: number, y: number): void;
  leave(): void;
  /** A finger lands: the magnet appears right there, without easing in. */
  touchDown(x: number, y: number): void;
  shock(x: number, y: number): void;
  frame(t: number, dt: number, target: THREE.WebGLRenderTarget | null): void;
  /** Anything still moving (for pausing a reduced-motion loop). */
  busy(): boolean;
}

export function createFilings(renderer: THREE.WebGLRenderer, reduce: boolean): Filings {
  const rtOpts = { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const rtScene = new THREE.WebGLRenderTarget(1, 1, rtOpts);
  const rtA1 = new THREE.WebGLRenderTarget(1, 1, rtOpts), rtA2 = new THREE.WebGLRenderTarget(1, 1, rtOpts);
  const rtB1 = new THREE.WebGLRenderTarget(1, 1, rtOpts), rtB2 = new THREE.WebGLRenderTarget(1, 1, rtOpts);

  // ── Full-screen passes ─────────────────────────────────────────────
  const camera = new THREE.Camera();
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const pass = (frag: string, uniforms: Record<string, THREE.IUniform>) => {
    const mat = new THREE.RawShaderMaterial({ vertexShader: fullVert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    const mesh = new THREE.Mesh(tri, mat);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    return { scene, u: uniforms };
  };
  const down = pass(downFrag, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0.24 } });
  const blur = pass(blurFrag, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
  const comp = pass(compFrag, {
    tScene: { value: rtScene.texture }, tBloomA: { value: rtA1.texture }, tBloomB: { value: rtB1.texture },
    uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 },
    uPointer: { value: new THREE.Vector3(-1e4, -1e4, 0) }, uShock: { value: new THREE.Vector4() },
    uScan: { value: new THREE.Vector2() }, uRadius: { value: 24 },
  });

  // ── Dots ───────────────────────────────────────────────────────────
  const dotUniforms = {
    uRes: { value: new THREE.Vector2(1, 1) }, uPitch: { value: 5 }, uTime: { value: 0 },
    uMotion: { value: reduce ? 0 : 1 }, uDpr: { value: 1 },
  };
  const dotMat = new THREE.RawShaderMaterial({
    vertexShader: dotVert, fragmentShader: dotFrag, uniforms: dotUniforms,
    blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  });
  const dotScene = new THREE.Scene();
  let dotMesh: THREE.Mesh | null = null;

  // Simulation state (css px, seconds).
  let N = 0, W = 1, H = 1, dpr = 1;
  let grid: Grid = { cols: 0, rows: 0, pitch: 5, ox: 0, oy: 0 };
  let hx = new Float32Array(0), hy = new Float32Array(0);
  let dyn = new Float32Array(0), fx = new Float32Array(0);   // mirrored into the attributes
  let maxD = new Float32Array(0), kMul = new Float32Array(0), freeUntil = new Float32Array(0), flickFrom = new Float32Array(0);
  let lit: Uint8Array = new Uint8Array(0), awake = new Uint8Array(0), armed = new Uint8Array(0);
  let garbage: Uint8Array[] = [];
  let dynAttr: THREE.InstancedBufferAttribute | null = null, fxAttr: THREE.InstancedBufferAttribute | null = null;
  let R = 90;                // magnet radius
  let lastLines: string[] = [], lastEm = 0;

  const build = () => {
    const narrow = W / H < 1.25;
    const lines = narrow ? ['let’s du', 'this'] : [TEXT];
    const wEm = Math.max(...lines.map(lineWidth));
    const hEm = (lines.length - 1) * LEADING + X_TOP;
    const emPx = Math.min((narrow ? 0.84 : 0.8) * W / wEm, 0.6 * H / hEm);
    const pitch = Math.min(7, Math.max(3.6, emPx / 38));
    const cols = Math.floor(W / pitch), rows = Math.floor(H / pitch);
    grid = { cols, rows, pitch, ox: (W - cols * pitch) / 2, oy: (H - rows * pitch) / 2 };
    R = Math.min(130, Math.max(58, Math.min(W, H) * 0.26));
    lastLines = lines; lastEm = emPx;
    lit = rasterise(lines, grid, emPx);
    garbage = [0, 1, 2].map(() => rasterise(scramble(lines), grid, emPx));

    N = cols * rows;
    hx = new Float32Array(N); hy = new Float32Array(N);
    dyn = new Float32Array(N * 4); fx = new Float32Array(N * 4);
    maxD = new Float32Array(N); kMul = new Float32Array(N); freeUntil = new Float32Array(N); flickFrom = new Float32Array(N).fill(-10);
    awake = new Uint8Array(N); armed = new Uint8Array(N);
    const home = new Float32Array(N * 2), rnd = new Float32Array(N * 2);
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
      hx[i] = grid.ox + (c + 0.5) * pitch; hy[i] = grid.oy + (r + 0.5) * pitch;
      home[2 * i] = hx[i]; home[2 * i + 1] = hy[i];
      rnd[2 * i] = Math.random(); rnd[2 * i + 1] = Math.random();
      kMul[i] = 0.72 + Math.random() * 0.6;
      fx[4 * i + 3] = lit[i];
    }
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 2));
    geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 2));
    dynAttr = new THREE.InstancedBufferAttribute(dyn, 4).setUsage(THREE.DynamicDrawUsage);
    fxAttr = new THREE.InstancedBufferAttribute(fx, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aDyn', dynAttr);
    geo.setAttribute('aFx', fxAttr);
    geo.instanceCount = N;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); // positions are 2D; skip three's NaN bounds
    if (dotMesh) { dotMesh.geometry.dispose(); dotScene.remove(dotMesh); }
    dotMesh = new THREE.Mesh(geo, dotMat);
    dotMesh.frustumCulled = false;
    dotScene.add(dotMesh);
    dotUniforms.uPitch.value = pitch;
  };

  // ── Pointer: a dipole magnet that turns to face its motion ───────────
  const ptr = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, vx: 0, vy: 0, mx: 0, my: 1, on: 0, presence: 0 };
  const move = (x: number, y: number) => {
    if (ptr.on === 0 || ptr.tx < -1e3) { ptr.x = x; ptr.y = y; }
    ptr.tx = x; ptr.ty = y; ptr.on = 1;
  };
  const touchDown = (x: number, y: number) => { ptr.x = ptr.tx = x; ptr.y = ptr.ty = y; ptr.vx = ptr.vy = 0; ptr.on = 1; };
  const leave = () => { ptr.on = 0; };

  // ── Shockwave + refresh ───────────────────────────────────────────
  const sh = { x: 0, y: 0, t: -10, r: 0, prevR: 0, speed: 1500, active: false, scanT: -10 };
  const shock = (x: number, y: number) => {
    const t = tNow;
    sh.x = x; sh.y = y; sh.t = t; sh.prevR = 0; sh.r = 0; sh.active = true;
    sh.speed = Math.max(W, H) * 1.5;
    sh.scanT = t + (reduce ? 0.05 : SHOCK_HOLD);
    rebuildGarbage();
    if (reduce) {
      // No scatter: just the refresh, row by row.
      for (let i = 0; i < N; i++) { flickFrom[i] = sh.scanT + (hy[i] / H) * SCAN_TIME; awake[i] = 1; }
    }
  };
  const rebuildGarbage = () => {
    if (!lastLines.length) return;
    garbage = [0, 1, 2].map(() => rasterise(scramble(lastLines), grid, lastEm));
  };

  // ── Simulation ─────────────────────────────────────────────────────
  let tNow = 0;
  let lo = 0, hi = -1;   // index range touched this frame

  const step = (t: number, dt: number) => {
    // Pointer smoothing and velocity.
    const px0 = ptr.x, py0 = ptr.y;
    if (ptr.on) {
      const a = 1 - Math.exp(-dt * 30);
      ptr.x += (ptr.tx - ptr.x) * a; ptr.y += (ptr.ty - ptr.y) * a;
    }
    const ivx = (ptr.x - px0) / dt, ivy = (ptr.y - py0) / dt;
    const va = 1 - Math.exp(-dt * 14);
    ptr.vx += (ivx - ptr.vx) * va; ptr.vy += (ivy - ptr.vy) * va;
    if (!ptr.on) { ptr.vx *= Math.exp(-dt * 6); ptr.vy *= Math.exp(-dt * 6); }
    ptr.presence += ((ptr.on ? 1 : 0) - ptr.presence) * (1 - Math.exp(-dt * (ptr.on ? 9 : 5)));
    const sp = Math.hypot(ptr.vx, ptr.vy);
    if (sp > 30) {
      // The magnet's axis follows its motion, turning at most a quarter turn (a dipole's field is the same reversed).
      let ux = ptr.vx / sp, uy = ptr.vy / sp;
      if (ux * ptr.mx + uy * ptr.my < 0) { ux = -ux; uy = -uy; }
      const ma = 1 - Math.exp(-dt * Math.min(10, sp / 80));
      ptr.mx += (ux - ptr.mx) * ma; ptr.my += (uy - ptr.my) * ma;
      const ml = Math.hypot(ptr.mx, ptr.my) || 1; ptr.mx /= ml; ptr.my /= ml;
    }

    const P = grid.pitch;
    const scale = P / 5;
    const pres = ptr.presence;
    const motion = reduce ? 0 : 1;
    const FLOW = 1500 * scale * motion, REP = 5200 * scale * motion, DRAG = 9 * motion;
    const Rc = R * 0.34;
    const iR2 = 1 / (R * R), iRc2 = 1 / (Rc * Rc);

    // Wake the dots under the magnet.
    if (pres > 0.003) {
      const reach = R * 2.3;
      const c0 = Math.max(0, Math.floor((ptr.x - reach - grid.ox) / P)), c1 = Math.min(grid.cols - 1, Math.ceil((ptr.x + reach - grid.ox) / P));
      const r0 = Math.max(0, Math.floor((ptr.y - reach - grid.oy) / P)), r1 = Math.min(grid.rows - 1, Math.ceil((ptr.y + reach - grid.oy) / P));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) awake[r * grid.cols + c] = 1;
    }

    // Shockwave front.
    if (sh.active) {
      sh.prevR = sh.r;
      sh.r = (t - sh.t) * sh.speed;
      if (sh.r > Math.hypot(W, H) + 50) sh.active = false;
    }
    const shockAmp = 620 * scale * motion;
    const flicking = t - sh.scanT < SCAN_TIME + FLICKER + 0.1 && t >= sh.scanT;

    lo = N; hi = -1;
    const mx = ptr.mx, my = ptr.my, pxp = ptr.x, pyp = ptr.y, pvx = ptr.vx, pvy = ptr.vy;
    const alA = 1 - Math.exp(-dt * 14);
    const flashDecay = Math.exp(-dt * 8);
    const freeDamp = Math.exp(-dt * 2.6);
    const baseDamp = Math.exp(-dt * 2.5);

    for (let i = 0; i < N; i++) {
      // Shock reaches this dot this frame?
      if (sh.active && motion) {
        const ddx = hx[i] - sh.x, ddy = hy[i] - sh.y;
        const d = Math.sqrt(ddx * ddx + ddy * ddy);
        if (d > sh.prevR && d <= sh.r) {
          const j = 4 * i;
          const inv = 1 / (d + 1);
          const M = Math.max(W, H);
          const resolve = sh.scanT + (hy[i] / H) * SCAN_TIME;
          if (lit[i]) {
            // The sign's own LEDs burst like sparks and drift until their row is called back.
            const fall = 0.35 + 0.65 * Math.exp(-d / (0.3 * M));
            const a = shockAmp * fall * (0.4 + 1.0 * Math.random());
            const tang = (Math.random() - 0.5) * 0.9;
            dyn[j + 2] += (ddx * inv - ddy * inv * tang) * a;
            dyn[j + 3] += (ddy * inv + ddx * inv * tang) * a;
            freeUntil[i] = Math.max(resolve, t + 0.2);
          } else {
            // The bed of unlit dots just ripples: a kick outward, sprung home at once.
            const a = shockAmp * 0.32 * Math.exp(-d / (0.4 * M)) * (0.8 + 0.4 * Math.random());
            dyn[j + 2] += ddx * inv * a;
            dyn[j + 3] += ddy * inv * a;
          }
          flickFrom[i] = Math.max(resolve, t + 0.2);
          awake[i] = 1; armed[i] = 1;
        }
      }
      if (!awake[i]) continue;
      if (i < lo) lo = i;
      hi = i;

      const j = 4 * i;
      let dx = dyn[j], dy = dyn[j + 1], vx = dyn[j + 2], vy = dyn[j + 3];
      let ax = fx[j], ay = fx[j + 1], fl = fx[j + 2];
      const x = hx[i] + dx, y = hy[i] + dy;
      let fxx = 0, fyy = 0, w = 0, tax = 0, tay = 0;

      if (pres > 0.003) {
        const rx = x - pxp, ry = y - pyp;
        const d2 = rx * rx + ry * ry;
        w = Math.exp(-d2 * iR2) * pres;
        if (w > 0.002) {
          const d = Math.sqrt(d2) + 1e-3;
          const nx = rx / d, ny = ry / d;
          const mr = mx * nx + my * ny;
          let bx = 3 * mr * nx - mx, by = 3 * mr * ny - my;
          const bl = Math.sqrt(bx * bx + by * by) + 1e-6;
          bx /= bl; by /= bl;
          // Filings line up with the field (strongest near the magnet).
          const f = Math.min(1, w * 1.25);
          tax = bx * f; tay = by * f;
          // They flow along it, are held off its core, and get dragged by its motion.
          const core = Math.exp(-d2 * iRc2) * pres;
          fxx += bx * w * FLOW + nx * core * REP + (pvx - vx) * w * DRAG;
          fyy += by * w * FLOW + ny * core * REP + (pvy - vy) * w * DRAG;
        }
      }

      const free = t < freeUntil[i];
      if (free) {
        vx = vx * freeDamp + fxx * dt; vy = vy * freeDamp + fyy * dt;
      } else {
        const reform = t - freeUntil[i] < 0.9 && freeUntil[i] > 0;
        const k = (reform ? K_REFORM : K) * kMul[i] * (1 - 0.86 * w);
        const z = reform ? ZETA_REFORM : ZETA;
        const c = 2 * z * Math.sqrt(k);
        vx += (fxx - k * dx - c * vx) * dt;
        vy += (fyy - k * dy - c * vy) * dt;
        if (w > 0.002) { const bd = Math.pow(baseDamp, w); vx *= bd; vy *= bd; }
      }
      const s2 = vx * vx + vy * vy;
      if (s2 > 4500 * 4500) { const s = 4500 / Math.sqrt(s2); vx *= s; vy *= s; }
      dx += vx * dt; dy += vy * dt;

      ax += (tax - ax) * alA; ay += (tay - ay) * alA;
      fl *= flashDecay;

      // Click home: once it's been out, it lands with a little flash.
      const d2h = dx * dx + dy * dy;
      if (d2h > P * P * 0.7) armed[i] = 1;
      if (d2h > maxD[i]) maxD[i] = d2h;
      if (armed[i] && !free && w < 0.05 && d2h < P * P * 0.03 && vx * vx + vy * vy < 900) {
        armed[i] = 0; fl = Math.max(fl, lit[i] ? 1 : 0.12 + Math.min(0.25, Math.sqrt(maxD[i]) / (P * 6)));
        maxD[i] = 0;
        dx = 0; dy = 0; vx *= 0.2; vy *= 0.2;
      }

      // What the dot shows: during a refresh, garbage frames, then the sign.
      let L: number = lit[i];
      const ft = t - flickFrom[i];
      if (free && motion) L = lit[i] * 0.35;
      else if (ft >= 0 && ft < FLICKER) {
        const g = garbage[(Math.floor(ft / FLICKER_STEP) + (i % 7 === 0 ? 1 : 0)) % garbage.length];
        L = g ? g[i] : lit[i];
        if (ft < 0.02 && L) fl = Math.max(fl, 0.4);
      } else if (reduce && flicking && ft < 0) L = lit[i] * 0.25;

      dyn[j] = dx; dyn[j + 1] = dy; dyn[j + 2] = vx; dyn[j + 3] = vy;
      fx[j] = ax; fx[j + 1] = ay; fx[j + 2] = fl; fx[j + 3] = L;

      // Sleep when still.
      if (!free && w < 0.002 && d2h < 0.0025 && vx * vx + vy * vy < 4 && ax * ax + ay * ay < 1e-4 && fl < 0.01 && !(ft >= -0.0 && ft < FLICKER + 0.05) && !(flicking && ft < 0)) {
        dyn[j] = dyn[j + 1] = dyn[j + 2] = dyn[j + 3] = 0;
        fx[j] = fx[j + 1] = fx[j + 2] = 0; fx[j + 3] = lit[i];
        awake[i] = 0; armed[i] = 0;
      }
    }

    if (hi >= lo && dynAttr && fxAttr) {
      dynAttr.clearUpdateRanges(); fxAttr.clearUpdateRanges();
      dynAttr.addUpdateRange(lo * 4, (hi - lo + 1) * 4);
      fxAttr.addUpdateRange(lo * 4, (hi - lo + 1) * 4);
      dynAttr.needsUpdate = true; fxAttr.needsUpdate = true;
    }

    // Uniforms for the composite.
    comp.u.uPointer.value.set(ptr.x, ptr.y, pres);
    const st = t - sh.t;
    comp.u.uShock.value.set(sh.x, sh.y, st * sh.speed, motion && st < 1.2 ? Math.pow(1 - st / 1.2, 2) : 0);
    const sc = (t - sh.scanT) / SCAN_TIME;
    comp.u.uScan.value.set(sh.scanT >= 0 ? sc * H : 0, sc >= 0 && sc <= 1.08 ? Math.min(1, (1.08 - sc) * 8) * Math.min(1, sc * 20 + 0.2) : 0);
  };

  // ── Render ─────────────────────────────────────────────────────────
  const render = (t: number, out: THREE.WebGLRenderTarget | null) => {
    dotUniforms.uTime.value = t;
    comp.u.uTime.value = t;
    renderer.setRenderTarget(rtScene);
    renderer.render(dotScene, camera);
    // Glow: quarter-res and eighth-res blurs of the bright parts.
    const bw = rtA1.width, bh = rtA1.height;
    down.u.tSrc.value = rtScene.texture;
    down.u.uTexel.value.set(1 / rtScene.width, 1 / rtScene.height);
    renderer.setRenderTarget(rtA1); renderer.render(down.scene, camera);
    blur.u.tSrc.value = rtA1.texture; blur.u.uDir.value.set(1 / bw, 0);
    renderer.setRenderTarget(rtA2); renderer.render(blur.scene, camera);
    blur.u.tSrc.value = rtA2.texture; blur.u.uDir.value.set(0, 1 / bh);
    renderer.setRenderTarget(rtA1); renderer.render(blur.scene, camera);
    down.u.tSrc.value = rtA1.texture; down.u.uTexel.value.set(0.5 / bw, 0.5 / bh);
    const thr = down.u.uThreshold.value; down.u.uThreshold.value = 0;
    renderer.setRenderTarget(rtB1); renderer.render(down.scene, camera);
    down.u.uThreshold.value = thr;
    const ew = rtB1.width, eh = rtB1.height;
    for (let k = 0; k < 2; k++) {
      blur.u.tSrc.value = rtB1.texture; blur.u.uDir.value.set((1 + k) / ew, 0);
      renderer.setRenderTarget(rtB2); renderer.render(blur.scene, camera);
      blur.u.tSrc.value = rtB2.texture; blur.u.uDir.value.set(0, (1 + k) / eh);
      renderer.setRenderTarget(rtB1); renderer.render(blur.scene, camera);
    }
    renderer.setRenderTarget(out);
    renderer.render(comp.scene, camera);
  };

  return {
    resize(w, h, nd, radius = 24) {
      if (w === W && h === H && nd === dpr && N) return;
      W = w; H = h; dpr = nd;
      const dw = Math.round(W * dpr), dh = Math.round(H * dpr);
      rtScene.setSize(dw, dh);
      rtA1.setSize(Math.max(1, dw >> 2), Math.max(1, dh >> 2)); rtA2.setSize(Math.max(1, dw >> 2), Math.max(1, dh >> 2));
      rtB1.setSize(Math.max(1, dw >> 3), Math.max(1, dh >> 3)); rtB2.setSize(Math.max(1, dw >> 3), Math.max(1, dh >> 3));
      dotUniforms.uRes.value.set(W, H); dotUniforms.uDpr.value = dpr;
      comp.u.uRes.value.set(W, H);
      comp.u.uRadius.value = radius;
      build();
    },
    move, leave, touchDown, shock,
    frame(t, dt, target) {
      tNow = t;
      if (!N) return;
      step(t, dt);
      render(t, target);
    },
    busy: () => hi >= lo || ptr.presence > 0.003 || tNow - sh.scanT < SCAN_TIME + FLICKER + 0.2,
  } as Filings;
}

export function mount(host: HTMLElement): void {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  host.style.background = '#05061a';
  host.style.borderColor = '#0b0e2a';

  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 1);
  renderer.autoClear = true;
  const canvas = renderer.domElement;
  canvas.style.cursor = 'default';
  canvas.style.touchAction = 'pan-y';
  host.append(canvas);
  const filings = createFilings(renderer, reduce);

  // ── Pointer: a mouse brushes as it hovers; a finger brushes while it's down ──
  const ptr = { down: false, touch: false, sx: 0, sy: 0, st: 0 };
  const local = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.addEventListener('pointermove', (e) => {
    if (ptr.touch && !ptr.down) return;
    const [x, y] = local(e);
    filings.move(x, y); kick();
  });
  canvas.addEventListener('pointerenter', (e) => { ptr.touch = e.pointerType !== 'mouse'; if (!ptr.touch) { const [x, y] = local(e); filings.move(x, y); kick(); } });
  canvas.addEventListener('pointerleave', () => { if (!ptr.touch) filings.leave(); });
  canvas.addEventListener('pointerdown', (e) => {
    ptr.touch = e.pointerType !== 'mouse';
    const [x, y] = local(e);
    ptr.down = true; ptr.sx = x; ptr.sy = y; ptr.st = performance.now();
    if (ptr.touch) filings.touchDown(x, y);
    else filings.shock(x, y);
    kick();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (ptr.touch) {
      const [x, y] = local(e);
      if (Math.hypot(x - ptr.sx, y - ptr.sy) < 10 && performance.now() - ptr.st < 350) filings.shock(x, y);
      filings.leave();
    }
    ptr.down = false;
    kick();
  });
  canvas.addEventListener('pointercancel', () => { ptr.down = false; if (ptr.touch) filings.leave(); });

  // ── Size ───────────────────────────────────────────────────────────
  let W = 0, H = 0, dpr = 0;
  const resize = () => {
    const b = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(b.width)), h = Math.max(1, Math.round(b.height));
    const nd = Math.min(devicePixelRatio || 1, 2);
    if (w === W && h === H && nd === dpr) return;
    W = w; H = h; dpr = nd;
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    filings.resize(W, H, dpr, parseFloat(getComputedStyle(host).borderTopLeftRadius) || 24);
    kick();
  };

  // ── Loop, paused offscreen or hidden ──────────────────────────────
  const t0 = performance.now();
  const now = () => (performance.now() - t0) / 1000;
  let raf = 0, last = 0, visible = true, onscreen = true, loaded = false;
  const frame = () => {
    raf = 0;
    if (!visible || !onscreen || !W) return;
    const t = now();
    const dt = Math.min(1 / 30, Math.max(1 / 240, t - last || 1 / 60));
    last = t;
    filings.frame(t, dt, null);
    if (!loaded) { loaded = true; host.classList.add('loaded'); }
    // Reduced motion: nothing idles, so stop drawing once everything's asleep.
    if (!reduce || filings.busy()) raf = requestAnimationFrame(frame);
  };
  function kick() { if (!raf && visible && onscreen) { last = now(); raf = requestAnimationFrame(frame); } }

  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const io = new IntersectionObserver(([e]) => { onscreen = e.isIntersecting; if (onscreen) kick(); });
  io.observe(host);
  document.addEventListener('visibilitychange', () => { visible = document.visibilityState === 'visible'; if (visible) kick(); });
  resize();
}
