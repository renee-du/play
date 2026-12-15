// Channel dial: the hero tile is an old television with six stations, each "let's du this" in
// another life (dial/channels.ts): the footer's indigo sign (drag to spin it), the LED iron
// filings (brush them), a close-up LED dot-matrix crawl, neon, a postcard a fountain pen writes
// on, and chrome (dial/chrome.ts).
// The screen belongs to the station; the set is tuned from a control strip in the
// corner and, by mode (host.dataset.dialMode), the scroll wheel or a remote-control cursor.
// Tap CH + / CH − for the next or previous station: the tuner sweeps through the static and snaps
// into the detent with a flash, a jolt of the picture and a shiver of the needle. Hold a button to
// scan: the set sits between stations (snow, roll, torn lines, colour slip, the neighbours
// interleaving) with the needle creeping on, and locks into the next station on release. Drag the
// tape (or turn a trackpad, or hold-and-slide with the remote) to tune by hand: left between
// stations, the glitch holds for a beat before the detent pulls in. Arrow keys and 1-6 work too.
// The tube is dialCrt.frag.glsl.
import * as THREE from 'three';
import { makeChannels, type Frame, type StationInput } from './dial/channels';
import { createRemote, type Remote } from './dial/remote';
import quadVert from '../../shaders/du/dialQuad.vert.glsl?raw';
import crtFrag from '../../shaders/du/dialCrt.frag.glsl?raw';

const N = 6;
const NAMES = ['indigo', 'filings', 'led', 'chrome', 'postcard', 'neon'];
const MAX_TARGET_PX = 2.4e6;        // each station's target, at most (a 1400 x 560 tile at 1.6x)
const NOTCH = 0.6;                  // how sticky the detents are, 0..1
const HOLD_MS = 180;                // a press longer than this on CH ± scans
const wrap = (n: number) => ((n % N) + N) % N;
const pad = (n: number) => String(n + 1).padStart(2, '0');

/** Shapes a raw dial position so it lingers near each detent and hurries between them. */
const notch = (x: number) => {
  const n = Math.round(x), u = x - n;
  return n + u - (NOTCH / (2 * Math.PI)) * Math.sin(2 * Math.PI * u);
};

const CSS = `
.dial-strip{position:absolute;left:16px;bottom:16px;z-index:2;display:flex;align-items:center;gap:6px;padding:5px;border-radius:99px;
  background:#0b0d2a99;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:inset 0 1px #ffffff1f,0 6px 20px #0003;
  color:#e6def7;font:500 12px/1 var(--font-primary);letter-spacing:.08em;text-transform:uppercase;user-select:none;-webkit-user-select:none;
  opacity:0;translate:0 6px;transition:opacity .6s var(--ease-out),translate .6s var(--ease-out)}
.dial-strip.on{opacity:1;translate:0 0}
.dial-btn{position:relative;display:grid;place-items:center;width:36px;height:36px;border:0;border-radius:50%;padding:0;cursor:pointer;color:#f3effc;
  font:600 13px/1 var(--font-primary);letter-spacing:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent;
  background:linear-gradient(#3a3f6a,#22264a);box-shadow:inset 0 1px #ffffff2e,inset 0 -1px #0006,0 2px 0 #05061a,0 3px 6px #0006;
  transition:transform .42s cubic-bezier(.34,1.7,.5,1),box-shadow .42s cubic-bezier(.34,1.7,.5,1),background .2s}
.dial-btn span{display:flex;align-items:baseline;gap:1px}
.dial-btn small{font-size:8px;letter-spacing:.06em;opacity:.7;margin-right:1px}
.dial-btn i{position:absolute;top:5px;left:50%;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:#3a2f7a;transition:background .25s,box-shadow .25s}
.dial-btn.down{transform:translateY(2px) scale(.93);box-shadow:inset 0 1px #ffffff14,inset 0 2px 4px #0008,0 0 0 #05061a,0 1px 2px #0006;
  background:linear-gradient(#2c3058,#1c1f40);transition:transform 60ms cubic-bezier(.3,0,.5,1),box-shadow 60ms,background 60ms}
.dial-btn.down i,.dial-btn.lit i{background:#b9a6ff;box-shadow:0 0 6px #9d86ff,0 0 2px #fff}
.dial-btn:focus-visible{outline:2px solid #b9a6ff;outline-offset:2px}
.dial-tape{display:block;overflow:visible;margin:-6px 2px;cursor:grab;touch-action:none;padding:6px 0;box-sizing:content-box;}.dial-tape.held{cursor:grabbing}.dial-tape{-webkit-mask-image:linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent);mask-image:linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent)}
.dial-label{display:inline-flex;gap:8px;align-items:center;min-width:8.4em;padding:0 12px 0 4px;white-space:nowrap}
.dial-label b{font:700 13px/1 ui-monospace,"SF Mono",Menlo,Consolas,monospace;letter-spacing:.08em;color:#e4dbff;text-shadow:0 0 6px #9d86ff,0 0 1px #fff;
  background:#04050f;padding:6px 7px 5px;border-radius:5px;box-shadow:inset 0 1px 3px #000d,inset 0 0 0 1px #ffffff0d,0 1px #ffffff17}
.dial-label b.blink{animation:dial-led .32s steps(2,end)}
@keyframes dial-led{50%{opacity:.25}}
.dial-label span{opacity:.7}
/* remote mode: the drawn remote is the cursor */
.dial-remote-on,.dial-remote-on canvas,.dial-remote-on .dial-btn{cursor:none !important}
/* the "Give it a spin" pill from global.css, for the dial's own hint */
.dial-hint{position:absolute;left:50%;bottom:24px;z-index:2;translate:-50% 0;display:inline-flex;align-items:center;gap:8px;padding:12px 20px;
  border-radius:100px;color:#0009;font:500 15px/1 var(--font-primary);white-space:nowrap;pointer-events:none;
  background:var(--glass-bg);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:var(--glass-shadow);
  opacity:0;transition:opacity .4s var(--ease-out),translate .4s var(--ease-out)}
.dial-hint svg{flex:none}
.dial-nudge{animation:dial-nudge 1.6s ease-in-out infinite}
@keyframes dial-nudge{0%,30%{transform:translateY(-1.5px)}65%{transform:translateY(1.5px)}100%{transform:translateY(-1.5px)}}
@media (prefers-reduced-motion:reduce){.dial-nudge{animation:none}}
.dial-hint.on{opacity:1}
.dial-hint.gone{opacity:0;translate:-50% 6px}
@media (max-width:768px){.dial-hint{bottom:16px;padding:10px 16px;font-size:14px}}
@media (pointer:coarse){.dial-btn{width:44px;height:44px;font-size:15px}.dial-strip{gap:4px}}
@media (max-width:600px){.dial-hint{bottom:76px}}
@media (pointer:coarse) and (max-width:600px){.dial-hint{bottom:84px}}
.dial-hint.solo{bottom:24px}
@media (max-width:380px){.dial-hint{gap:6px;padding:9px 13px;font-size:13px}.dial-hint.solo{bottom:14px}}
@media (max-width:480px){.dial-strip{left:12px;bottom:12px}.dial-tape{width:72px}.dial-label{min-width:0;flex-direction:column;align-items:flex-start;gap:4px;padding-right:12px}}
`;

type Mode = 'buttons' | 'scroll' | 'remote';

/** What mount() hands back: optional external control, for a host that is a whole television
 *  (the /tv preview). Nothing here runs unless it is called, so a plain mount is unchanged. */
export interface DialControl {
  /** Manual power (host data-dial-power="manual"): on warms up and opens the raster; off
   *  collapses it to a line, then a dot. Resolves when the transition is done. */
  power(on: boolean): void;
  /** CH ±: a tap, through the dial's own transition. */
  step(dir: 1 | -1): void;
  /** CH ± held: scans between stations until endScan(). */
  scan(dir: 1 | -1): void;
  endScan(): void;
  /** The set's state: power 0..1, the station shown, the dial position, how far off tune. */
  state(): { power: number; on: boolean; channel: number; pos: number; detune: number };
  /** Average colours of the picture on a 4 x 3 grid (rows from the top, rgb 0..1), refreshed a
   *  few times a second while the set is on. Sampling starts on the first call. */
  glow(): Float32Array;
  /** The on-screen figures' ink (data-dial-osd="phosphor"): 'dark' on a light picture, 'light' otherwise. */
  osdInk(ink: 'dark' | 'light'): void;
  /** (data-dial-osd="phosphor") a menu on the set's display for `ms`, or null to take it down. */
  osdMenu(menu: { title: string; rows: string[]; sel: number } | null, ms?: number): void;
}

const GLOW_FRAG = `
precision highp float;
uniform sampler2D tA; uniform sampler2D tB; uniform float uMix; uniform float uDetune;
uniform vec2 uCells;
void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  vec3 s = vec3(0.0);
  for (int i = 0; i < 6; i++) for (int j = 0; j < 6; j++) {
    vec2 uv = (cell + (vec2(float(i), float(j)) + 0.5) / 6.0) / uCells;
    s += mix(texture2D(tA, uv).rgb, texture2D(tB, uv).rgb, uMix);
  }
  s /= 36.0;
  s = mix(s, vec3(0.42), 0.64 * uDetune);
  gl_FragColor = vec4(s, 1.0);
}`;

export function mount(host: HTMLElement): DialControl {
  // How the set is tuned (the preview compares three): CH ± buttons, the scroll wheel, or a remote.
  // data-dial-fx="classic": the earlier transition (a free-running roll, the next channel past halfway)
  const classicFx = host.dataset.dialFx === 'classic';
  const mode: Mode = (['buttons', 'scroll', 'remote'] as const).find((m) => m === host.dataset.dialMode) ?? 'buttons';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // data-dial-power="manual": the set waits for power(true) instead of switching on when seen
  const manual = host.dataset.dialPower === 'manual';
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x07081a, 1);
  const canvas = renderer.domElement;
  canvas.style.touchAction = 'pan-y';
  canvas.style.cursor = 'grab';
  host.append(canvas);
  host.style.background = '#07081a';
  if (!document.getElementById('dial-css')) {
    const st = document.createElement('style');
    st.id = 'dial-css'; st.textContent = CSS;
    document.head.append(st);
  }

  // Two station targets, multisampled for the 3D stations' edges.
  const targets = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { samples: 4 }));
  // the postcard's handwriting: data-pen-font names a font (the /du/8-10 comparison)
  const channels = makeChannels({ penFont: host.dataset.penFont ?? 'kristi' });   // the postcard is written in Kristi

  // The on-screen display: the set's own channel number, drawn into a small canvas.
  const osdCanvas = document.createElement('canvas');
  const osdCtx = osdCanvas.getContext('2d')!;
  const osdTex = new THREE.CanvasTexture(osdCanvas);
  osdTex.minFilter = THREE.LinearFilter;
  osdTex.generateMipmaps = false;

  const crtU = {
    tA: { value: targets[0].texture }, tB: { value: targets[1].texture }, tOsd: { value: osdTex },
    uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 }, uTime: { value: 0 },
    uMix: { value: 0 }, uFrameRoll: { value: 1 }, uDetune: { value: 0 }, uRoll: { value: 0 }, uPop: { value: 0 }, uJolt: { value: 0 },
    uPower: { value: 0 }, uMotion: { value: reduce ? 0 : 1 }, uOsd: { value: new THREE.Vector4() }, uOsdA: { value: 0 },
    uWave: { value: 0 }, uMouse: { value: new THREE.Vector2() }, uHover: { value: 0 }, uVel: { value: 0 },
    uHit: { value: new THREE.Vector4(0, 0, 9, 0) },
    // data-dial-glass="bare": the host draws the glass (and its reflections) over the picture
    uBare: { value: host.dataset.dialGlass === 'bare' ? 1 : 0 },
  };
  const crtScene = new THREE.Scene();
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const crtMesh = new THREE.Mesh(tri, new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: crtFrag, uniforms: crtU, depthTest: false, depthWrite: false }));
  crtMesh.frustumCulled = false;
  crtScene.add(crtMesh);
  const crtCam = new THREE.Camera();

  // ── The control strip: CH −, the tuning tape under its needle, CH +, the station ──
  const strip = document.createElement('div');
  strip.className = 'dial-strip';
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Channel');
  const button = (dir: 1 | -1) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dial-btn';
    b.setAttribute('aria-label', dir > 0 ? 'Next channel (hold to scan)' : 'Previous channel (hold to scan)');
    b.innerHTML = `<i></i><span aria-hidden="true"><small>CH</small>${dir > 0 ? '+' : '−'}</span>`;
    return b;
  };
  const prevBtn = button(-1), nextBtn = button(1);
  const SPACING = 26, TAPE_W = 120, TAPE_H = 30;
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'dial-tape');
  svg.setAttribute('width', String(TAPE_W)); svg.setAttribute('height', String(TAPE_H));
  svg.setAttribute('viewBox', `0 0 ${TAPE_W} ${TAPE_H}`);
  svg.setAttribute('aria-hidden', 'true');
  const tape = document.createElementNS(svgNS, 'g');
  let ticks = '';
  for (let k = -2 * N; k < 3 * N; k++) {
    for (let m = 0; m < 5; m++) {
      const x = k * SPACING + (m * SPACING) / 5;
      ticks += m === 0
        ? `<line x1="${x}" x2="${x}" y1="4" y2="13" stroke="#e6def7" stroke-width="1.2" stroke-linecap="round"/><text x="${x}" y="25" fill="#e6def7" fill-opacity=".75" text-anchor="middle" style="font:500 9px var(--font-primary);letter-spacing:0">${wrap(k) + 1}</text>`
        : `<line x1="${x}" x2="${x}" y1="6" y2="10" stroke="#e6def7" stroke-opacity=".38" stroke-width="1"/>`;
    }
  }
  tape.innerHTML = ticks;
  const needle = document.createElementNS(svgNS, 'g');
  needle.innerHTML = `<line x1="0" x2="0" y1="1" y2="17" stroke="#9d86ff" stroke-width="2" stroke-linecap="round"/><circle cx="0" cy="1" r="2.2" fill="#9d86ff"/>`;
  svg.append(tape, needle);
  const label = document.createElement('span');
  label.className = 'dial-label';
  label.setAttribute('aria-live', 'polite');
  const chEl = document.createElement('b');
  const nameEl = document.createElement('span');
  label.append(chEl, nameEl);
  strip.append(prevBtn, svg, nextBtn, label);
  // scroll mode is just the screen: no strip (on touch, a tap on the screen changes channel)
  if (mode !== 'scroll') host.append(strip);

  // The hint, in the spin pill's style: how to change channel, until the first change.
  const touchy = matchMedia('(hover: none), (pointer: coarse)').matches;
  const hint = document.createElement('span');
  hint.className = mode === 'scroll' ? 'dial-hint solo' : 'dial-hint';
  hint.setAttribute('aria-hidden', 'true');
  const stroke = 'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
  hint.innerHTML = touchy
    ? `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M6.25 14.25 4.6 11.4a1.1 1.1 0 0 1 1.9-1.1l.75 1.2V5.5a1.25 1.25 0 0 1 2.5 0v3.25l2.6.55a1.5 1.5 0 0 1 1.17 1.75l-.62 3.2" ${stroke}/><path d="M4.5 3.75a3.5 3.5 0 0 1 6 0" ${stroke}/></svg>${mode === 'scroll' ? 'Tap the screen' : 'Tap CH +'} to change the channel`
    : `<svg class="dial-nudge" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2.25v11M3.75 9 8 13.25 12.25 9" ${stroke}/></svg>Scroll or tap to change the channel`;
  if (mode === 'scroll' && host.dataset.dialHint !== 'off') host.append(hint);
  let hinted = mode !== 'scroll' || host.dataset.dialHint === 'off';
  const used = () => { if (!hinted) { hinted = true; hint.classList.add('gone'); } };
  host.setAttribute('aria-label', "Let's du this, on six channels");

  // ── State ──
  // glow sampling for a host (see glow() and sampleGlow below)
  const GW = 4, GH = 3;
  const glowData = new Float32Array(GW * GH * 3);
  let glowOn = false, glowBusy = false, glowFrame = 0;
  let glowRT: THREE.WebGLRenderTarget | null = null, glowPass: { scene: THREE.Scene; u: Record<string, THREE.IUniform> } | null = null;
  const glowBuf = new Uint8Array(GW * GH * 4);
  let w = 1, h = 1, dpr = 1, scale = 1, TW = 1, TH = 1, visibleRatio = 0;
  let raw = 0, vel = 0;              // dial position in stations (unbounded), and its speed
  let target: number | null = 0;     // the detent it's pulling to
  let springK = 120, springZ = 0.55;
  let scan: { dir: 1 | -1; base: number; t0: number } | null = null;
  // Free tuning (tape drag, trackpad, remote scrub): the dial goes where it's put, coasts on, and
  // if it's left between stations it sits there in the glitch for a beat before the detent bites.
  let free = false, holding = false, parkAt: number | null = null;
  // which way it was last turned, and the station it left: it only ever settles onwards
  let freeDir = 0, freeFrom = 0;
  const PARK = 0.62;
  // a trackpad momentum tail (fingers lifted) snaps at once; otherwise it snaps once the wheel has been
  // quiet for 0.35 s, so a slow scroll (a steady trickle) shows the in between but it's never left there
  let wheelLetGo = false;
  const snap60 = mode === 'scroll' && !classicFx;   // let go and it snaps to the channel that fills 60%+
  // data-dial-snap="glide": the picture eases after the wheel continuously (so a scroll's gaps
  // never show as stops), and the moment the wheel goes quiet it carries its speed on and
  // decelerates into the nearest station's edge: no pause, no jump
  const glide = snap60 && host.dataset.dialSnap === 'glide';
  let wheelGoal: number | null = null;
  const fling = { v: 0, t: 0 };
  let clock = 0, power = 0, powering = false;
  // manual power: where it's headed, and when it was last switched
  let powerWant = 0, powerAt = -10;
  let pop = 0, jolt = 0, joltV = 0, roll = 0, needleKick = 0, needleV = 0;
  let shown = 0, locked = true, lastLockAt = -1, osdA = 0, osdShownAt = -10;
  let arrival: { x: number; y: number } | null = null;
  const tunedAt = new Array(N).fill(-10);
  tunedAt[0] = 0;
  // pointer over the screen: eased -1..1 for the stations, px and speed for the sign's wave
  const mouse = { x: 0, y: 0, hover: 0, tx: 0, ty: 0, in: 0, px: 0, py: 0, vel: 0 };

  let osdInkDark = false;   // (phosphor OSD) dark figures for a light picture: osdInk()
  let osdMenu: { title: string; rows: string[]; sel: number } | null = null;   // (phosphor OSD) a menu: osdMenu()
  // data-dial-osd="phosphor": the set's own display, drawn by the tube over the whole picture (so it
  // bends, scans and blooms with it): the channel number top right and, when up, a menu. Glowing
  // green figures; on a light picture dark ones, the bright field bleeding into them and the three
  // beams not quite converging (a cyan edge one side, a red edge the other).
  const drawPhosphorOsd = (label: string, big: number) => {
    const s = dpr, W2 = Math.round(w * s), H2 = Math.round(h * s);
    if (W2 !== osdCanvas.width || H2 !== osdCanvas.height) { osdCanvas.width = W2; osdCanvas.height = H2; osdTex.dispose(); }
    const c = osdCtx;
    c.clearRect(0, 0, W2, H2);
    c.font = `700 ${big}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
    c.textBaseline = 'middle';
    const ink = (text: string, x: number, y: number, align: CanvasTextAlign, a = 1) => {
      c.textAlign = align;
      if (osdInkDark) {
        c.filter = `blur(${(0.75 * s).toFixed(2)}px)`;
        const f = 0.9 * s;
        c.globalAlpha = 0.32 * a;
        c.fillStyle = 'rgb(0, 70, 105)'; c.fillText(text, x - f, y);
        c.fillStyle = 'rgb(120, 0, 30)'; c.fillText(text, x + f, y);
        c.globalAlpha = 0.74 * a;
        c.fillStyle = 'rgb(18, 20, 26)'; c.fillText(text, x, y);
      } else {
        c.filter = `blur(${(0.45 * s).toFixed(2)}px)`;
        c.globalAlpha = a;
        c.shadowColor = 'rgba(90, 255, 140, 0.75)'; c.shadowBlur = big * 0.45;
        c.fillStyle = '#7dff9c'; c.fillText(text, x, y);
        c.shadowBlur = 0;
        c.fillStyle = 'rgba(225, 255, 232, 0.9)'; c.fillText(text, x, y);
      }
      c.globalAlpha = 1; c.filter = 'none';
    };
    const inset0 = parseFloat(host.dataset.dialOsdInset ?? '');
    const ins = (inset0 > 0 ? inset0 * w : 30) * s;
    ink(label, W2 - ins - big * 0.2, ins + big * 0.75, 'right');
    if (osdMenu) {
      const lh = big * 1.6, x0 = ins + big * 1.8;
      let y = H2 / 2 - ((osdMenu.rows.length + 1.4) * lh) / 2 + lh / 2;
      ink(osdMenu.title, x0, y, 'left');
      y += lh * 1.4;
      osdMenu.rows.forEach((r, i) => {
        const sel = i === osdMenu!.sel;
        if (sel) ink('▸', x0 - big * 1.2, y, 'left');
        ink(r, x0, y, 'left', sel ? 1 : 0.72);
        y += lh;
      });
    }
    osdTex.needsUpdate = true;
    crtU.uOsd.value.set(0, 0, W2, H2);
  };
  const drawOsd = (n: number) => {
    const s = dpr;
    const classic = mode === 'remote';   // the remote brings up the old green on-screen display
    // data-dial-osd="phosphor": glowing figures the tube itself draws (soft, no keyline)
    const phosphor = host.dataset.dialOsd === 'phosphor';
    const big = Math.round((h < 380 ? 13 : 18) * (classic ? 1.45 : 1) * s);   // with the total: "02 / 06"
    const label = `${pad(n)} / ${pad(N - 1)}`;
    if (phosphor) { drawPhosphorOsd(label, big); return; }
    // resize only when the size changes, and then let the texture go: a CanvasTexture's storage is
    // fixed at its first size, so a resized canvas would otherwise leave the old label on screen
    const ow = Math.round(big * 6.8), oh = Math.round(big * 1.5);
    if (ow !== osdCanvas.width || oh !== osdCanvas.height) {
      osdCanvas.width = ow; osdCanvas.height = oh;
      osdTex.dispose();
    }
    const c = osdCtx;
    c.clearRect(0, 0, osdCanvas.width, osdCanvas.height);
    c.font = `700 ${big}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
    c.textBaseline = 'middle'; c.textAlign = 'right';
    const x = osdCanvas.width - big * 0.2, y = osdCanvas.height / 2;
    // bright figures with a dark keyline, so they read on every station
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(6, 8, 30, 0.9)'; c.lineWidth = big * 0.16;
    c.strokeText(label, x, y);
    c.fillStyle = classic ? '#8dffa6' : '#efeaff';
    if (classic) { c.shadowColor = 'rgba(120,255,150,.7)'; c.shadowBlur = big * 0.25; }
    c.fillText(label, x, y);
    c.shadowBlur = 0;
    osdTex.needsUpdate = true;
    // data-dial-osd-inset: the inset as a fraction of the width (a host whose glass curves in)
    const insetFrac = parseFloat(host.dataset.dialOsdInset ?? '');
    const inset = (insetFrac > 0 ? insetFrac * w : w < 600 ? 18 : 30) * s;
    crtU.uOsd.value.set(w * s - inset - osdCanvas.width, h * s - inset - osdCanvas.height, osdCanvas.width, osdCanvas.height);
  };

  const setReadout = (n: number) => {
    chEl.textContent = pad(n);
    chEl.classList.remove('blink'); void chEl.offsetWidth; chEl.classList.add('blink');
    nameEl.textContent = NAMES[n];
    canvas.style.cursor = n === 0 ? 'grab' : 'default';
  };

  const resize = () => {
    w = Math.max(1, host.clientWidth);
    h = Math.max(1, host.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    crtU.uRes.value.set(Math.round(w * dpr), Math.round(h * dpr));
    crtU.uDpr.value = dpr;
    scale = Math.min(dpr, Math.sqrt(MAX_TARGET_PX / (w * h)));
    TW = Math.round(w * scale); TH = Math.round(h * scale);
    targets.forEach((t) => t.setSize(TW, TH));
    drawOsd(shown);
    if (!running) render();
  };

  const frame = (since: number): Frame => ({
    renderer, W: TW, H: TH, cssW: w, cssH: h, scale, t: clock, since,
    mouse: { x: mouse.x, y: mouse.y, hover: mouse.hover }, reduce,
  });

  // ── Feedback ──
  const tick = (n: number) => {
    // leaving a station: let go of whatever the pointer was doing to it
    channels[shown].input?.({ kind: 'leave' });
    shown = n;
    tunedAt[n] = clock;
    setReadout(n);
    drawOsd(n);
    osdShownAt = clock;
    needleV += 9;
  };
  const lock = () => {
    // the detent bites: a flash, the picture hops, the needle shivers, a buzz on phones
    if (clock - lastLockAt < 0.08) return;
    lastLockAt = clock;
    pop = 1;
    joltV += reduce ? 0 : 0.2;
    needleV -= 14;
    if (arrival) {
      channels[shown].arrive?.(arrival.x, arrival.y);
      arrival = null;
      navigator.vibrate?.(8);
    }
  };

  // ── Rendering ──
  const render = () => {
    const pos = notch(raw);
    const base = Math.floor(pos);
    const f = pos - base;
    const a = wrap(base), b = wrap(base + 1);
    const d = Math.min(f, 1 - f) * 2;                       // 0 on a station, 1 halfway
    const speed = Math.min(Math.abs(vel) * 0.06, 0.25);
    const detune = reduce ? 0 : Math.min(1, Math.pow(THREE.MathUtils.smoothstep(d, 0.02, 0.9), 0.85) + speed * d * 2);
    const mixB = reduce ? THREE.MathUtils.smoothstep(f, 0, 1) : classicFx ? THREE.MathUtils.smoothstep(f, 0.3, 0.7) : THREE.MathUtils.smoothstep(f, 0.02, 0.98);   // the next channel cross-fades in from the first bit of travel

    // (manual power: nothing to draw while the tube is dark)
    const dark = manual && power <= 0;
    if (!dark && (mixB < 0.999 || detune > 0.01 || f > 0.001)) channels[a].draw(frame(clock - tunedAt[a]), targets[0]);
    if (!dark && (mixB > 0.001 || detune > 0.01 || f > 0.001)) channels[b].draw(frame(clock - tunedAt[b]), targets[1]);
    crtU.uMix.value = mixB;
    crtU.uDetune.value = detune;
    crtU.uTime.value = clock;
    crtU.uRoll.value = classicFx ? roll : reduce ? 0 : f;   // the roll follows the dial: one frame per station
    crtU.uFrameRoll.value = classicFx ? 0 : 1;
    crtU.uPop.value = pop;
    crtU.uJolt.value = jolt;
    // reduced motion: a scan is a dim crossfade
    crtU.uPower.value = reduce && scan ? power * 0.6 : power;
    crtU.uOsdA.value = osdA;
    crtU.uWave.value = (a === 0 ? 1 - mixB : 0) + (b === 0 ? mixB : 0);
    crtU.uMouse.value.set(mouse.px * dpr, (h - mouse.py) * dpr);
    crtU.uHover.value = mouse.hover;
    crtU.uVel.value = mouse.vel;
    crtU.uHit.value.z = clock - hitAt;
    if (glowOn && !dark) sampleGlow(mixB, detune);
    renderer.setRenderTarget(null);
    renderer.render(crtScene, crtCam);

    tape.setAttribute('transform', `translate(${TAPE_W / 2 - (wrap(pos) + N) * SPACING} 0)`);
    needle.setAttribute('transform', `translate(${TAPE_W / 2} 0) rotate(${needleKick.toFixed(2)} 0 17)`);
  };

  let last = performance.now();
  const step = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    simulate(dt);
    render();
  };
  const simulate = (dt: number) => {
    clock += dt;
    remote?.tick(dt);

    // Power on: about a second, once, the first time the set is seen.
    if (manual) {
      const since = clock - powerAt;
      if (powerWant) {
        // a beat for the tube to warm, then the raster opens
        if (since > (reduce ? 0 : 0.32) && power < 1) power = Math.min(1, power + dt / (reduce ? 0.35 : 1.05));
      } else if (power > 0) {
        // off: the picture squashes to a bright line (0.13 s), the line draws in to a dot (0.3 s),
        // and the dot goes; the afterglow is the host's
        const k = reduce ? since / 0.25 : since;
        power = reduce ? Math.max(0, 1 - k)
          : k < 0.13 ? Math.min(power, 1 - 0.71 * (k / 0.13) ** 2)
          : k < 0.43 ? Math.min(power, 0.29 * (1 - ((k - 0.13) / 0.3) ** 0.7) + 0.0012)
          : k < 0.5 ? Math.min(power, 0.0012) : 0;
      }
    } else if (powering && power < 1) power = Math.min(1, power + dt / (reduce ? 0.4 : 1.2));

    // The tuner. Scanning, it eases into the gap (in ~150 ms) and creeps on toward the next
    // station without reaching it; otherwise an underdamped spring pulls it to its detent.
    const prevRaw = raw;
    if (scan) {
      const held = clock - scan.t0;
      const want = scan.base + scan.dir * (0.36 + 0.42 * (1 - Math.exp(-held / 1.8)));
      raw += (want - raw) * (1 - Math.exp(-dt * 16));
      vel = THREE.MathUtils.lerp(vel, (raw - prevRaw) / Math.max(dt, 1e-3), 0.3);
    } else if (free && glide && wheelGoal !== null && !holding) {
      // follow the wheel, softly
      const prev = raw;
      raw += (wheelGoal - raw) * (1 - Math.exp(-dt / 0.06));
      vel = (raw - prev) / Math.max(dt, 1e-3);
      if (clock - parkAt > (wheelLetGo ? 0 : 0.05)) {
        // the wheel's gone quiet: pick the station from where the motion is heading, and glide
        // there from the speed it has (a critically damped spring, so it never swings past)
        const ahead = wheelGoal + vel * 0.06;
        const base = Math.floor(ahead), fr = ahead - base;
        target = fr >= 0.6 ? base + 1 : fr <= 0.4 ? base : freeDir < 0 ? base : base + 1;
        free = false; wheelGoal = null;
        springK = 70; springZ = 1;
        arrival = { x: w / 2, y: h / 2 };
      }
    } else if (free) {
      if (!holding) {
        raw += vel * dt;
        vel *= Math.exp(-dt * 4.5);
        if (Math.abs(vel) < 0.08) {
          vel = 0;
          parkAt ??= clock;
          // let go of the wheel and it snaps to whichever channel fills more than 60% of the screen
          // (the roll shows the next one above the bar); in between, on in the direction it was scrolled
          if (clock - parkAt > (snap60 ? (wheelLetGo ? 0.18 : 0.35) : PARK)) {
            free = false;
            const base = Math.floor(raw), fr = raw - base;
            if (snap60) target = fr >= 0.6 ? base + 1 : fr <= 0.4 ? base : freeDir < 0 ? base : base + 1;
            else {
              // settle onward, to the next station in the direction it was turned (never back
              // across one), unless it barely left; critically damped, so it never swings past
              const moved = raw - freeFrom;
              target = Math.abs(moved) < 0.08 ? freeFrom
                : freeDir > 0 ? Math.ceil(raw - 1e-6) : freeDir < 0 ? Math.floor(raw + 1e-6) : Math.round(raw);
            }
            springK = snap60 ? 220 : 140; springZ = 1;
            arrival = { x: w / 2, y: h / 2 };
          }
        } else parkAt = null;
      }
    } else if (target !== null) {
      const c = 2 * Math.sqrt(springK) * springZ;
      // a very stiff spring (the quick snap) is substepped so a slow frame can't make it diverge
      const n = springK > 400 ? Math.ceil(dt * 480) : 1, hs = dt / n;
      for (let i = 0; i < n; i++) {
        vel += ((target - raw) * springK - vel * c) * hs;
        raw += vel * hs;
      }
      // land exactly: a critically damped spring creeps in the last few percent, which would leave
      // the roll's bar hanging just off the screen's edge
      if (Math.abs(target - raw) < (snap60 ? 0.012 : 1e-4) && Math.abs(vel) < (snap60 ? 0.6 : 1e-3)) { raw = target; vel = 0; }
    }

    // Feedback: a tick each time the nearest station changes; a lock as the dial settles into it.
    const pos = notch(raw);
    const near = Math.round(pos);
    if (wrap(near) !== shown) tick(wrap(near));
    const off = Math.abs(pos - near);
    if (off > 0.18) locked = false;
    if (!locked && off < 0.05 && !scan && !holding) { locked = true; lock(); }
    // a scroll can carry the picture within the lock before it snaps: the arrival still lands, the
    // moment the dial reaches the station it was sent to (never on the way past another)
    else if (arrival && target !== null && Math.abs(target - raw) < 0.05 && !scan && !holding) { locked = true; lock(); }

    // Settle the feedback springs.
    pop *= Math.exp(-dt * 7);
    // (stiff: substepped so a slow frame can't make them diverge)
    for (let i = 0, n = Math.ceil(dt * 240), hs = dt / Math.max(n, 1); i < n; i++) {
      joltV += (-jolt * 900 - joltV * 22) * hs;
      jolt += joltV * hs;
      needleV += (-needleKick * 420 - needleV * 18) * hs;
      needleKick += needleV * hs;
    }
    // The roll runs while detuned and catches the frame again as the picture locks.
    const d = Math.min(pos - Math.floor(pos), 1 - (pos - Math.floor(pos))) * 2;
    if (!reduce) {
      if (d > 0.08) roll += dt * (0.3 + 2.2 * d * d) * Math.sign(vel || 1);
      else roll += (Math.round(roll) - roll) * (1 - Math.exp(-dt * 9));
    }
    // OSD: shows on every change and at power-on, then fades.
    const osdWant = clock - osdShownAt < 1.8 || scan ? 1 : 0;
    osdA += (osdWant - osdA) * (1 - Math.exp(-dt * (osdWant ? 30 : 4)));
    // The pointer, eased hard (as on the footer sign) so the wave swells and settles.
    const km = 1 - Math.exp(-dt * 5);
    const ox = mouse.px, oy = mouse.py;
    mouse.x += (mouse.tx - mouse.x) * km;
    mouse.y += (mouse.ty - mouse.y) * km;
    mouse.px = (mouse.x * 0.5 + 0.5) * w;
    mouse.py = (0.5 - mouse.y * 0.5) * h;
    mouse.hover += (mouse.in - mouse.hover) * (1 - Math.exp(-dt * (mouse.in ? 2.5 : 1.2)));
    const sp = Math.hypot(mouse.px - ox, mouse.py - oy) / Math.max(dt * 60, 1e-3);
    mouse.vel += (sp - mouse.vel) * (1 - Math.exp(-dt * (sp > mouse.vel ? 3 : 1.2)));
  };

  // ── Changing channel ──
  const go = (steps: number, from?: { x: number; y: number }) => {
    used();
    scan = null; free = false; holding = false;
    const base = target ?? Math.round(raw);
    let next = base + steps;
    // rapid taps queue, but never more than a few stations ahead of the dial
    next = Math.max(Math.round(raw) - 3, Math.min(Math.round(raw) + 3, next));
    target = next;
    springK = 150; springZ = 1;   // critically damped: it never swings past the station
    arrival = from ?? { x: w / 2, y: h / 2 };
  };
  const startScan = (dir: 1 | -1) => {
    used();
    scan = { dir, base: target ?? Math.round(raw), t0: clock };
    target = null; free = false; holding = false;
  };
  // Continuous tuning. grab/turn/letGo for a held drag (with a fling on release); nudge for the wheel.
  const leave = () => { if (!free) freeFrom = target ?? Math.round(raw); };
  const grab = () => {
    used();
    leave();
    scan = null; target = null; free = true; holding = true; vel = 0; parkAt = null;
    fling.v = 0; fling.t = performance.now();
  };
  const turn = (d: number) => {
    const now = performance.now();
    raw += d;
    if (d) freeDir = Math.sign(d);
    const v = d / Math.max((now - fling.t) / 1000, 1 / 240);
    fling.v += (v - fling.v) * 0.45;
    fling.t = now;
  };
  const letGo = () => {
    if (!holding) return;
    holding = false; parkAt = null;
    vel = performance.now() - fling.t < 90 ? Math.max(-7, Math.min(7, fling.v)) : 0;
  };
  /** Glide to station `n` with no overshoot (fast scrolls, wheel notches). */
  const settleTo = (n: number) => {
    used();
    scan = null; free = false; holding = false;
    target = Math.max(Math.round(raw) - 3, Math.min(Math.round(raw) + 3, n));
    springK = 150; springZ = 1;
    arrival = { x: w / 2, y: h / 2 };
  };
  const nudge = (d: number) => {
    used();
    leave();
    if (d) freeDir = Math.sign(d);
    if (glide) {
      // keep the speed it has (a scroll caught mid-glide carries on from it)
      wheelGoal = (free && wheelGoal !== null ? wheelGoal : raw) + d;
      scan = null; target = null; free = true; holding = false;
      parkAt = clock;
      return;
    }
    scan = null; target = null; free = true; holding = false; vel = 0;
    raw += d;
    parkAt = clock;   // the beat between stations counts from the last wheel event
  };
  const endScan = () => {
    if (!scan) return;
    const to = scan.base + scan.dir;
    scan = null;
    // decisive: a stiff spring from close by, so it bites at once
    target = to;
    springK = 300; springZ = 1;
    arrival = { x: w / 2, y: h / 2 };
  };

  // CH ± buttons: a tap steps, a hold scans; keyboard activation (click with detail 0) steps.
  const wire = (b: HTMLButtonElement, dir: 1 | -1) => {
    let press: { id: number; timer: number; scanning: boolean } | null = null;
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();          // keep focus rings for keyboard users; no text selection
      b.setPointerCapture(e.pointerId);
      b.classList.add('down');
      pop = Math.max(pop, 0.22);   // the set answers the button at once
      const p = { id: e.pointerId, scanning: false, timer: 0 };
      p.timer = window.setTimeout(() => { p.scanning = true; b.classList.add('lit'); startScan(dir); }, HOLD_MS);
      press = p;
    });
    const up = (e: PointerEvent, cancel = false) => {
      if (!press || e.pointerId !== press.id) return;
      clearTimeout(press.timer);
      b.classList.remove('down', 'lit');
      if (press.scanning) endScan();
      else if (!cancel) go(dir);
      press = null;
    };
    b.addEventListener('pointerup', (e) => up(e));
    b.addEventListener('pointercancel', (e) => up(e, true));
    b.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      go(dir);
      b.classList.add('down');
      setTimeout(() => b.classList.remove('down'), 90);
    });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  wire(prevBtn, -1);
  wire(nextBtn, 1);
  /** CH +, as if the button were pressed: it dips and the set answers, then the same step. */
  const chPlus = (from?: { x: number; y: number }) => {
    nextBtn.classList.add('down');
    setTimeout(() => nextBtn.classList.remove('down'), 110);
    pop = Math.max(pop, 0.22);
    go(1, from);
  };

  // The tape itself: drag it under the needle to tune by hand (and fling it).
  let tapeDrag: { id: number; x: number } | null = null;
  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    tapeDrag = { id: e.pointerId, x: e.clientX };
    svg.classList.add('held');
    grab();
  });
  svg.addEventListener('pointermove', (e) => {
    if (!tapeDrag || e.pointerId !== tapeDrag.id) return;
    turn(-(e.clientX - tapeDrag.x) / SPACING);
    tapeDrag.x = e.clientX;
  });
  const tapeUp = (e: PointerEvent) => {
    if (!tapeDrag || e.pointerId !== tapeDrag.id) return;
    tapeDrag = null;
    svg.classList.remove('held');
    letGo();
  };
  svg.addEventListener('pointerup', tapeUp);
  svg.addEventListener('pointercancel', tapeUp);

  host.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;
    const k = e.key;
    if (k === 'ArrowUp' || k === 'ArrowRight' || k === 'PageUp') go(1);
    else if (k === 'ArrowDown' || k === 'ArrowLeft' || k === 'PageDown') go(-1);
    else if (/^[1-6]$/.test(k)) {
      remote?.key(Number(k));
      const want = Number(k) - 1, cur = target ?? Math.round(raw);
      let diff = want - wrap(cur);
      if (diff > N / 2) diff -= N;
      if (diff < -N / 2) diff += N;
      if (diff) go(diff);
    } else return;
    e.preventDefault();
  });
  host.tabIndex = 0;
  host.style.outlineOffset = '3px';

  // ── The screen: the station in tune gets the pointer ──
  // Client px -> the station image's css px, undoing the tube's bulge (as in dialCrt).
  const toStation = (cx: number, cy: number) => {
    const r = canvas.getBoundingClientRect();
    const ux = (cx - r.left) / r.width, uy = 1 - (cy - r.top) / r.height;
    const aspect = r.width / r.height;
    const c0 = ux * 2 - 1, c1 = uy * 2 - 1;
    const k = aspect / Math.max(aspect, 1);
    const d2 = (c0 * k) ** 2 + (c1 / Math.max(aspect, 1)) ** 2;
    const m = (1 + 0.035 * d2) / 1.012;
    return { x: (0.5 + 0.5 * c0 * m) * w, y: (1 - (0.5 + 0.5 * c1 * m)) * h };
  };
  const send = (e: StationInput) => channels[shown].input?.(e);
  // A press on the screen is ambiguous until it declares itself: a clean click (still, and let go
  // within 180 ms) is CH + exactly; a press that moves is the station's (spin the sign, brush the
  // filings); a press held still scans in "remote" mode, and elsewhere waits to see if it moves.
  type DragState = 'pending' | 'hold' | 'drag' | 'scan' | 'scrub';
  let drag: { id: number; x: number; y: number; x0: number; y0: number; touch: boolean; state: DragState; timer: number } | null = null;
  const beginDrag = (d: NonNullable<typeof drag>) => {
    d.state = 'drag';
    clearTimeout(d.timer);
    const p = toStation(d.x0, d.y0);
    send({ kind: 'press', x: p.x, y: p.y, touch: d.touch });
    if (shown === 0) { host.classList.add('dragging'); canvas.style.cursor = 'grabbing'; }
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const touch = e.pointerType !== 'mouse';
    const d = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, touch, state: 'pending' as DragState, timer: 0 };
    drag = d;
    canvas.setPointerCapture(e.pointerId);
    d.timer = window.setTimeout(() => {
      if (drag !== d || d.state !== 'pending') return;
      if (mode !== 'remote') { d.state = 'hold'; return; }
      d.state = 'scan';
      d.y0 = d.y;            // a scrub measures from where the scan began
      hit(d.x0, d.y0, 0.6);
      startScan(1);
    }, HOLD_MS);
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.ty = 1 - ((e.clientY - r.top) / r.height) * 2;
    mouse.in = e.pointerType === 'mouse' ? 1 : 0;
    const p = toStation(e.clientX, e.clientY);
    if (drag && e.pointerId === drag.id) {
      if ((drag.state === 'pending' || drag.state === 'hold') && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) beginDrag(drag);
      if (drag.state === 'drag') send({ kind: 'drag', x: p.x, y: p.y, dx: e.clientX - drag.x, dy: e.clientY - drag.y, touch: drag.touch });
      else if (drag.state === 'scan' && Math.abs(e.clientY - drag.y0) > 8 && Math.abs(e.clientY - drag.y0) > Math.abs(e.clientX - drag.x0)) {
        // held, then moved up or down: take the dial by hand from wherever the scan had it
        const at = raw;
        grab();
        raw = at;
        drag.state = 'scrub';
      } else if (drag.state === 'scrub') turn(-(e.clientY - drag.y) / 70);
      else if (drag.state === 'scan' && e.pointerType === 'mouse') send({ kind: 'hover', x: p.x, y: p.y });
      drag.x = e.clientX; drag.y = e.clientY;
    } else if (e.pointerType === 'mouse') send({ kind: 'hover', x: p.x, y: p.y });
  });
  const release = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    clearTimeout(d.timer);
    host.classList.remove('dragging');
    canvas.style.cursor = shown === 0 ? 'grab' : 'default';
    if (d.state === 'drag') send({ kind: 'release', touch: d.touch, dragged: true });
    else if (d.state === 'scan') endScan();
    else if (d.state === 'scrub') letGo();
    else if (d.state === 'pending' && e.type === 'pointerup') {
      // a clean click is CH +: with the remote, the IR lands and the screen ripples there first
      const p = toStation(d.x0, d.y0);
      if (mode === 'remote') { hit(d.x0, d.y0, 1); setTimeout(() => chPlus(p), reduce ? 0 : 110); }
      else chPlus(p);
    }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && !drag) { mouse.in = 0; send({ kind: 'leave' }); }
  });

  // Where the remote's beam lands: a ripple and a burst of snow (dialCrt's uHit).
  let hitAt = -10;
  function hit(cx: number, cy: number, strength: number) {
    if (reduce) return;
    const r = canvas.getBoundingClientRect();
    crtU.uHit.value.set((cx - r.left) * dpr, (r.bottom - cy) * dpr, 0, strength);
    hitAt = clock;
  }

  // ── The remote (its own mode, fine pointers only) ──
  const remote: Remote | null = mode === 'remote' ? createRemote(reduce) : null;
  if (remote) {
    let over = false, lastClient = { x: -1, y: -1 };
    // gate on the event, not media queries: touchscreen laptops report a coarse 'any-pointer'
    const ok = (e: PointerEvent) => e.pointerType === 'mouse' || e.pointerType === 'pen';
    const on = (e: PointerEvent) => {
      lastClient = { x: e.clientX, y: e.clientY };
      remote.move(e.clientX, e.clientY);
      if (!over) { over = true; host.classList.add('dial-remote-on'); remote.show(); }
    };
    const off = () => { if (!over) return; over = false; host.classList.remove('dial-remote-on'); remote.hide(); };
    host.addEventListener('pointerenter', (e) => { if (ok(e)) on(e); });
    host.addEventListener('pointermove', (e) => { if (ok(e)) on(e); });
    host.addEventListener('pointerleave', (e) => { if (ok(e)) off(); });
    host.addEventListener('pointerdown', (e) => { if (ok(e)) remote.press(); });
    window.addEventListener('pointerup', (e) => { if (ok(e)) remote.release(); });
    window.addEventListener('blur', off);
    document.addEventListener('visibilitychange', () => { if (document.hidden) off(); });
    document.documentElement.addEventListener('pointerleave', off);
    // the page can scroll the tile out from under a still pointer
    window.addEventListener('scroll', () => {
      if (!over) return;
      const r = host.getBoundingClientRect();
      if (lastClient.x < r.left || lastClient.x > r.right || lastClient.y < r.top || lastClient.y > r.bottom) off();
    }, { passive: true });
  }

  // ── Wheel: a mouse wheel's notch is a station; a trackpad turns the dial continuously ──
  // Only over the tile, only when it's mostly on screen, and never mid page-scroll: a scroll that
  // started elsewhere keeps the page until the wheel pauses.
  let wheelPassUntil = 0, lastWheel = 0, wheelSpeed = 0, gestureDone = false;
  const tail: { a: number; g: number }[] = [];
  const wheelRelease = () => { wheelLetGo = true; parkAt = clock - 1; gestureDone = true; tail.length = 0; };
  if (mode === 'scroll') window.addEventListener('wheel', (e) => {
    if (!host.contains(e.target as Node) || visibleRatio < 0.6) wheelPassUntil = performance.now() + 260;
  }, { passive: true, capture: true });
  // the cursor leaving the screen counts as letting go
  const scrollOver = () => { if (free && !holding) { wheelLetGo = true; parkAt = clock - 1; } };
  if (mode === 'scroll') host.addEventListener('pointerleave', scrollOver);
  // two fingers scroll, one moves the cursor: a cursor that moves means the fingers came up
  if (mode === 'scroll') host.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && Math.hypot(e.movementX, e.movementY) >= 2) scrollOver();
  });
  if (mode === 'scroll') host.addEventListener('wheel', (e) => {
    const now = performance.now();
    if (visibleRatio < 0.6 || now < wheelPassUntil) { wheelPassUntil = now + 260; return; }
    e.preventDefault();
    let dy = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (e.deltaMode === 1) dy *= 16; else if (e.deltaMode === 2) dy *= h;
    const notchy = e.deltaMode !== 0 || (e.deltaX === 0 && Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 100);
    if (notchy) { if (dy) settleTo((target ?? Math.round(raw)) + Math.sign(dy)); return; }
    // A trackpad. Slow, it turns the dial by hand (~240px of swipe per station) and can be left
    // in the static between stations. Fast, the gesture commits to the next station in its
    // direction, glides there without overshoot, and the rest of it (momentum included) is
    // ignored until the wheel has been quiet for 200 ms.
    const gap = now - lastWheel;
    lastWheel = now;
    if (gap > 200) { gestureDone = false; wheelSpeed = 0; tail.length = 0; wheelLetGo = false; }
    if (!dy) { if (!gestureDone && free && !holding) wheelRelease(); return; }   // some browsers mark the lift with an empty event
    if (gestureDone) return;
    const speed = (Math.abs(dy) / Math.max(gap, 8)) * 1000;   // px/s
    wheelSpeed = gap > 200 ? Math.abs(dy) * 60 : wheelSpeed + (speed - wheelSpeed) * 0.5;
    if (wheelSpeed > 2400 || Math.abs(dy) > 70) {
      const dir = Math.sign(dy);
      settleTo(dir > 0 ? Math.floor(raw + 0.02) + 1 : Math.ceil(raw - 0.02) - 1);
      gestureDone = true;
      return;
    }
    // Fingers lifted: the OS takes over with a momentum tail, deltas shrinking smoothly every frame.
    // Spotted within a few events, the dial snaps at once and the rest of the tail is ignored. A hand
    // that pauses with fingers down sends nothing (or an uneven trickle), so it holds where it was left.
    tail.push({ a: Math.abs(dy), g: gap });
    if (tail.length > 5) tail.shift();
    // (a slow scroll's steady trickle of small deltas is not a tail: it must start fast and fall)
    const coasting = tail.length >= 5 && tail[0].a >= 8 && tail[0].a / tail[tail.length - 1].a >= 1.6
      && tail.every((x, i) => {
        if (!i) return true;
        const r = x.a / tail[i - 1].a;
        return x.g < 40 && r >= 0.8 && r < 0.99;   // the OS decays a few % a frame
      });
    nudge(Math.max(-0.3, Math.min(0.3, dy / 240)));
    if (coasting) wheelRelease();
  }, { passive: false });

  // ── Lifecycle: run only while seen; power on the first time ──
  let running = false, visible = false;
  const sync = () => {
    const run = visible && !document.hidden;
    if (run === running) return;
    running = run;
    last = performance.now();
    renderer.setAnimationLoop(run ? step : null);
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    visibleRatio = e.intersectionRatio;
    if (e.intersectionRatio > 0.35 && !powering && !manual) {
      powering = true;
      osdShownAt = clock + (reduce ? 0 : 0.9);
      setTimeout(() => { strip.classList.add('on'); if (!hinted) hint.classList.add('on'); }, reduce ? 0 : 900);
    }
    sync();
  }, { threshold: [0, 0.2, 0.35, 0.6, 1] }).observe(host);
  document.addEventListener('visibilitychange', sync);
  new ResizeObserver(resize).observe(host);
  setReadout(0);
  resize();
  render();

  // Build the other stations in idle time, one at a time, so the first change never hitches.
  const idle = (cb: () => void) => ('requestIdleCallback' in window ? (window as Window).requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 120));
  let prep = 1;
  const warmRT = new THREE.WebGLRenderTarget(4, 4);
  const prepareNext = () => {
    if (prep >= N) return;
    const c = channels[prep++];
    c.prepare(frame(0));
    // then draw it once off screen, so its shaders compile and its textures upload now rather than
    // on the first frame it rolls in (a hitch mid-scroll); skipped if the dial is moving
    idle(() => {
      if (target === null && !free && !scan) {
        const prev = renderer.getRenderTarget();
        c.draw(frame(0), warmRT);
        renderer.setRenderTarget(prev);
      }
      idle(prepareNext);
    });
  };
  idle(prepareNext);
  requestAnimationFrame(() => host.classList.add('loaded'));

  // ── Glow sampling (only once asked for): the picture averaged on a 4 x 3 grid, read back
  // asynchronously a few times a second, for a host that lights its surroundings with it ──
  function sampleGlow(mixB: number, detune: number) {
    if (glowBusy || glowFrame++ % 4) return;
    if (!glowRT || !glowPass) {
      glowRT = new THREE.WebGLRenderTarget(GW, GH, { depthBuffer: false });
      const u = { tA: { value: targets[0].texture }, tB: { value: targets[1].texture }, uMix: { value: 0 }, uDetune: { value: 0 }, uCells: { value: new THREE.Vector2(GW, GH) } };
      const scene = new THREE.Scene();
      const m = new THREE.Mesh(tri, new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: GLOW_FRAG, uniforms: u, depthTest: false, depthWrite: false }));
      m.frustumCulled = false;
      scene.add(m);
      glowPass = { scene, u };
    }
    glowPass.u.uMix.value = mixB;
    glowPass.u.uDetune.value = reduce ? 0 : detune;
    renderer.setRenderTarget(glowRT);
    renderer.render(glowPass.scene, crtCam);
    glowBusy = true;
    renderer.readRenderTargetPixelsAsync(glowRT, 0, 0, GW, GH, glowBuf).then(() => {
      // rows come bottom-up; hand them over top-down
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) for (let c = 0; c < 3; c++)
        glowData[((GH - 1 - y) * GW + x) * 3 + c] = glowBuf[(y * GW + x) * 4 + c] / 255;
    }).catch(() => {}).finally(() => { glowBusy = false; });
  }

  // Dev only: lets the preview's screenshot scripts step the set deterministically.
  if (import.meta.env.DEV) {
    (host as HTMLElement & { dialDebug?: unknown }).dialDebug = {
      state: () => ({ raw, target, vel, shown, scan: !!scan, free, holding, clock }),
      power(v: number) { power = v; powering = v < 1; render(); },
      /** Advance `sec` in 60 Hz steps; `hold` parks the dial at a raw position. */
      advance(sec: number, hold?: number) {
        if (hold !== undefined) { raw = hold; target = null; scan = null; vel = 0; free = false; holding = false; }
        for (let i = 0; i < Math.round(sec * 60); i++) simulate(1 / 60);
        render();
      },
      go: (n: number) => go(n),
      scan: (dir: 1 | -1) => startScan(dir),
      endScan,
      nudge,
      /** Stop the real-time loop so only advance() moves the set. */
      freeze() { visible = false; sync(); },
    };
  }

  return {
    power(on: boolean) {
      if (!manual || +on === powerWant) return;
      powerWant = on ? 1 : 0;
      powerAt = clock;
      if (on) { osdShownAt = clock + (reduce ? 0.35 : 1.25); pop = 0; }
      else { osdA = 0; osdShownAt = -10; scan = null; }
    },
    step(dir: 1 | -1) { pop = Math.max(pop, 0.22); go(dir); },
    scan: (dir: 1 | -1) => startScan(dir),
    endScan,
    state: () => {
      const pos = notch(raw), d = Math.min(pos - Math.floor(pos), 1 - (pos - Math.floor(pos))) * 2;
      return { power, on: manual ? !!powerWant : powering, channel: shown, pos, detune: reduce ? 0 : d };
    },
    glow() { glowOn = true; return glowData; },
    /** (data-dial-osd="phosphor") the figures' ink: 'dark' for a light picture, 'light' (green) otherwise. */
    osdInk(ink: 'dark' | 'light') { const d = ink === 'dark'; if (d !== osdInkDark) { osdInkDark = d; drawOsd(shown); } },
    osdMenu(menu: { title: string; rows: string[]; sel: number } | null, ms = 3200) {
      osdMenu = menu;
      drawOsd(shown);
      osdShownAt = menu ? clock + ms / 1000 - 1.8 : -10;   // the display holds for ms, then fades
      if (!menu) osdA = 0;
    },
  };
}
