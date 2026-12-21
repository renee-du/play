/* =============================================================================
   CLAY — a pottery wheel in a small, warm studio.
   Throw a pot from a lump on the wheel, let it dry hard right there, glaze
   it (dip, brush, blow glaze bubbles, or type a few words to have a design
   painted on it), then flames engulf it where it sits and it comes out
   finished. The scene never changes: everything happens on the wheel.

   The pot is a surface of revolution rebuilt every frame from a radius
   profile, with a hand-made wobble and an uneven rim. Glaze is a fluid
   simulated on the pot's own (u, v) surface grid: each cell holds how much
   of each glaze sits there and how much of it is still liquid; liquid glaze
   runs downhill, gathers into drips and pools. In the fire the thick parts
   melt and run again, and every cell is shaded from its glaze mixture, its
   thickness, the throwing rings under it, the design painted on it and the
   clay body beneath.
   ========================================================================== */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js';
import { ClayDesign } from './design.js';

/* ---------- small helpers ---------- */
const $ = s => document.querySelector(s);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
const TAU = Math.PI * 2;
const ease = {
  inOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  out: t => 1 - Math.pow(1 - t, 3),
  in: t => t * t * t,
  outBack: t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};
const hx = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = c => `rgb(${c.map(v => Math.round(clamp(v, 0, 1) * 255)).join(',')})`;
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let rnd = mulberry((Date.now() % 1e9) | 0);
const rr = (a, b) => a + (b - a) * rnd();

/* value noise (3D) — used to bake surface fields */
const PERM = new Uint8Array(512);
{ const r = mulberry(1337); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
const h3 = (x, y, z) => PERM[(PERM[(PERM[x & 255] + y) & 255] + z) & 255] / 255;
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const a = lerp(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), b = lerp(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u);
  const c = lerp(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), d = lerp(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u);
  return lerp(lerp(a, b, v), lerp(c, d, v), w);
}
function fbm(x, y, z, o = 4) { let s = 0, a = .5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f, z * f); n += a; a *= .5; f *= 2.03; } return s / n; }

/* ---------- renderer & post ---------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio || 1, 2);
/* adaptive resolution: if a device can't keep up, render fewer pixels rather than drop frames
   (?hq pins full resolution) */
const Q = { dpr: DPR, min: Math.min(1, DPR), adapt: !/[?&]hq/.test(location.search), t: 0, n: 0, slow: 0, warm: 3, msaa: true };
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8c7d6c);
scene.fog = new THREE.FogExp2(0x3a2e25, 0.012);
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 220);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.setPixelRatio(DPR);
composer.addPass(new RenderPass(scene, camera));
// a soft glow on the brightest things: window, glaze highlights, the fire
const BLOOM_BASE = .16;
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), BLOOM_BASE, 0.55, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null }, time: { value: 0 }, vig: { value: .55 }, grain: { value: .022 }, ca: { value: 0 },
    heat: { value: 0 }, fade: { value: 0 }, fadeColor: { value: new THREE.Color(0, 0, 0) }, aspect: { value: 1 }, warm: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, vig, grain, ca, heat, fade, aspect, warm; uniform vec3 fadeColor;
    varying vec2 vUv;
    float hash(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); }
    void main(){
      vec2 uv = vUv;
      if (heat > 0.001) {
        float w = sin(uv.y*38. - time*7.) * sin(uv.x*17. + time*3.1) + .6*sin(uv.y*71. - time*11. + uv.x*9.);
        uv += vec2(w*.0018, w*.0026) * heat * (1.15 - uv.y);
      }
      vec2 d = uv - .5;
      float r2 = dot(d*vec2(aspect,1.), d*vec2(aspect,1.));
      vec3 col = texture2D(tDiffuse, uv).rgb;
      float l = dot(col, vec3(.299,.587,.114));
      col = mix(col, col*vec3(1.04,1.,.94), warm);                                  // warmer in the fire
      col = mix(vec3(l), col, .97);                                                 // a touch softer, like film
      float v = smoothstep(1.45, .25, sqrt(r2)*1.1);
      col *= mix(1., v, vig);
      col += (hash(uv*vec2(1733.,977.) + fract(time*7.3)*91.) - .5) * grain;
      col = mix(col, fadeColor, fade);
      gl_FragColor = vec4(col, 1.);
    }`,
});
composer.addPass(grade);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloom.setSize(w * Q.dpr / 2, h * Q.dpr / 2);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  grade.uniforms.aspect.value = w / h;
}
addEventListener('resize', resize);
function qualityTick(raw) {
  if (!Q.adapt || document.hidden || raw > .5) return;
  // judge by how many frames were slow, not the average, so one hitch (a shader compiling,
  // a texture upload) never costs resolution for the rest of the visit
  Q.t += raw; Q.n++; if (raw > .024) Q.slowN = (Q.slowN || 0) + 1;
  if (Q.t < 1.2) return;
  const frac = (Q.slowN || 0) / Q.n; Q.t = Q.n = Q.slowN = 0;
  if (Q.warm > 0) { Q.warm--; return; }
  Q.slow = frac > .5 ? Q.slow + 1 : 0;
  Q.fast = frac < .08 ? (Q.fast || 0) + 1 : 0;
  if (Q.slow >= 2) {
    Q.slow = 0; Q.fast = 0;
    // first drop the 4x multisampling (at phone pixel densities it is nearly invisible and very
    // costly), and only then render fewer pixels
    if (Q.msaa) { Q.msaa = false; for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.samples = 0; rt.dispose(); } }
    else if (Q.dpr > Q.min) setDpr(Q.dpr - .25);
  } else if (Q.fast >= 4 && Q.dpr < DPR) { Q.fast = 0; setDpr(Q.dpr + .25); }   // things calmed down: sharpen back up
}
function setDpr(d) { Q.dpr = Math.min(DPR, Math.max(Q.min, +d.toFixed(2))); renderer.setPixelRatio(Q.dpr); composer.setPixelRatio(Q.dpr); resize(); }

/* environment: a lived-in room — warm walls, a daylight window to one side,
   a lamp, a pale floor — so glazes reflect a real room, not a light box */
function makeEnv() {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 p; void main(){
      vec3 wall = vec3(.42,.34,.27), floorc = vec3(.3,.22,.16), ceil = vec3(.5,.44,.38);
      vec3 c = mix(floorc, wall, smoothstep(-.35,.05,p.y)); c = mix(c, ceil, smoothstep(.45,.9,p.y));
      c += vec3(.5,.36,.22)*pow(max(0., dot(p, normalize(vec3(-.8,.35,.3)))), 5.);
      gl_FragColor = vec4(c,1.); }`,
  })));
  const win = new THREE.Group(); s.add(win);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .93, .82).multiplyScalar(1.6), side: THREE.DoubleSide }));
    m.position.set((i - .5) * 4.9, (j - 1) * 4.9, 0); win.add(m);
  }
  win.position.set(-30, 8, 8); win.lookAt(0, 0, 0);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .7, .4).multiplyScalar(2) }));
  lamp.position.set(16, 22, -18); s.add(lamp);
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, .045).texture; pm.dispose();
  return t;
}
const envStudio = makeEnv();
scene.environment = envStudio;
scene.environmentIntensity = 0.95;

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h, c);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

/* =============================================================================
   AUDIO — everything is synthesised: motor hum, wet clay, water, glaze,
   fire roar, cooling pings and a quiet generative pad.
   ========================================================================== */
const sfx = (() => {
  let ctx = null, master, wet, dry, comp, on = true;
  let noiseBuf, brownBuf;
  const loops = {};
  function makeImpulse(sec, decay) {
    const len = ctx.sampleRate * sec, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
    master = ctx.createGain(); master.gain.value = on ? .9 : 0;
    master.connect(comp); comp.connect(ctx.destination);
    dry = ctx.createGain(); dry.connect(master);
    const rev = ctx.createConvolver(); rev.buffer = makeImpulse(3.2, 2.6);
    wet = ctx.createGain(); wet.gain.value = .55; wet.connect(rev); rev.connect(master);
    const n = ctx.sampleRate * 3;
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) nd[i] = Math.random() * 2 - 1;
    brownBuf = ctx.createBuffer(1, n, ctx.sampleRate); const bd = brownBuf.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = l * 3.5; }
    // motor hum
    { const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 48;
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 96;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 170; f.Q.value = 2;
      const g = ctx.createGain(); g.gain.value = 0;
      const nz = ctx.createBufferSource(); nz.buffer = brownBuf; nz.loop = true; const ng = ctx.createGain(); ng.gain.value = .18;
      o1.connect(f); o2.connect(f); nz.connect(ng); ng.connect(f); f.connect(g); g.connect(dry); o1.start(); o2.start(); nz.start();
      loops.hum = { g, o1, o2, f }; }
    // wet hands on spinning clay: a low, slick rub with body, swelling once a
    // turn as the clay's slight unevenness passes under the fingers, and a
    // faint glassy sheen of water on top. Pressing harder makes it fuller
    { const src = ctx.createBufferSource(); src.buffer = brownBuf; src.loop = true;
      const body = ctx.createBiquadFilter(); body.type = 'bandpass'; body.frequency.value = 520; body.Q.value = .8;
      const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 240; low.Q.value = .7;
      const lowG = ctx.createGain(); lowG.gain.value = .6;
      const sheenSrc = ctx.createBufferSource(); sheenSrc.buffer = noiseBuf; sheenSrc.loop = true;
      const sheen = ctx.createBiquadFilter(); sheen.type = 'bandpass'; sheen.frequency.value = 2600; sheen.Q.value = 1.4;
      const sheenG = ctx.createGain(); sheenG.gain.value = .025;
      const am = ctx.createGain(); am.gain.value = .7;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 1.45; const lg = ctx.createGain(); lg.gain.value = .3; lfo.connect(lg); lg.connect(am.gain);
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(body); body.connect(am); src.connect(low); low.connect(lowG); lowG.connect(am);
      sheenSrc.connect(sheen); sheen.connect(sheenG); sheenG.connect(am);
      // slip on the clay: a soft resonant band that slowly wanders, so it sounds wet, not dusty
      const sl = ctx.createBiquadFilter(); sl.type = 'bandpass'; sl.frequency.value = 600; sl.Q.value = 2.6; const slg = ctx.createGain(); slg.gain.value = .45;
      const wob = ctx.createOscillator(); wob.frequency.value = 1.9; const wg = ctx.createGain(); wg.gain.value = 170; wob.connect(wg); wg.connect(sl.frequency);
      src.connect(sl); sl.connect(slg); slg.connect(am);
      am.connect(g); g.connect(dry); const s = ctx.createGain(); s.gain.value = .32; g.connect(s); s.connect(wet);
      src.start(); sheenSrc.start(); lfo.start(); wob.start(); loops.squelch = { g, f: body, low: lowG, lfo }; }
    // a soft loaded brush sweeping over bisque. Smooth noise reads as air and pulsed noise as a
    // rasp, so this is "velvet" grain: thousands of tiny soft impulses a second (bristle tips
    // brushing the surface), rounded off well below the hiss range and swelling only gently as
    // bunches of bristles meet the clay. Nothing tuned, nothing pulsing, nothing bright
    { const sr = ctx.sampleRate, N = Math.floor(sr * 3), buf = ctx.createBuffer(1, N, sr), d = buf.getChannelData(0);
      let env = .7, envT = .7, next = 0;
      for (let i = 0; i < N; i++) {
        if (i % 128 === 0) { if (Math.random() < .02) envT = .55 + Math.random() * .45; env += (envT - env) * .01; }
        if (i >= next) { d[i] += Math.pow(Math.random(), 1.5) * env * (Math.random() < .5 ? -1 : 1); next = i + Math.max(1, -Math.log(1 - Math.random()) * sr / 2600) | 0; }
      }
      // two gentle low-passes (~1.3 kHz, then ~1.8 kHz) and a high-pass at ~180 Hz: a soft, round "shhf"
      let l1 = 0, l2 = 0, hp = 0; const k1 = 1 - Math.exp(-2 * Math.PI * 1300 / sr), k2 = 1 - Math.exp(-2 * Math.PI * 1800 / sr), kh = 1 - Math.exp(-2 * Math.PI * 180 / sr);
      for (let i = 0; i < N; i++) { l1 += (d[i] - l1) * k1; l2 += (l1 - l2) * k2; hp += (l2 - hp) * kh; d[i] = l2 - hp; }
      // loop seam: crossfade the last 50 ms into the start
      const X = Math.floor(sr * .05); for (let k = 0; k < X; k++) { const t = k / X; d[k] = d[k] * t + d[N - X + k] * (1 - t); }
      let pk = 0; for (let i = 0; i < N - X; i++) pk = Math.max(pk, Math.abs(d[i])); for (let i = 0; i < N; i++) d[i] *= .9 / (pk || 1);
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopEnd = (N - X) / sr;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1200; f.Q.value = .3;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(dry); const s = ctx.createGain(); s.gain.value = .05; g.connect(s); s.connect(wet);
      src.start(0, Math.random() * 2); loops.brush = { g, f, src }; }
    // glaze pour
    loops.pour = noiseLoop('bandpass', 1100, 3, wet, .3);
    // fire roar
    { const src = ctx.createBufferSource(); src.buffer = brownBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300;
      const g = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(dry); src.start();
      // flame licks: a mid band that breathes at two unrelated rates
      const s2 = ctx.createBufferSource(); s2.buffer = noiseBuf; s2.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = .9;
      const am = ctx.createGain(); am.gain.value = .5;
      for (const [hz, d] of [[3.1, .3], [.73, .2]]) { const o = ctx.createOscillator(); o.frequency.value = hz; const og = ctx.createGain(); og.gain.value = d; o.connect(og); og.connect(am.gain); o.start(); }
      const g2 = ctx.createGain(); g2.gain.value = 0;
      s2.connect(bp); bp.connect(am); am.connect(g2); g2.connect(dry); const sw = ctx.createGain(); sw.gain.value = .3; g2.connect(sw); sw.connect(wet); s2.start();
      loops.roar = { g, f, g2, bp }; }
    // no background music: just the room and the work
    loadSamples();
  }
  /* recorded-sounding takes rendered with earshot (sfx/); the synth versions
     above stay as the bed and as the fallback if a file can't load */
  const SAMPLES = { dip: 2, plunge: 1, ignite: 1, fire: -1, crackle: -1 };
  const smp = {};
  function loadSamples() {
    for (const [name, n] of Object.entries(SAMPLES)) {
      const files = n < 0 ? [name + '.wav'] : n === 1 ? [name + '.mp3'] : Array.from({ length: n }, (_, i) => `${name}_${i + 1}.mp3`);
      smp[name] = [];
      for (const f of files) fetch('sfx/' + f).then(r => r.ok ? r.arrayBuffer() : Promise.reject(f)).then(b => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej))).then(buf => { smp[name].push(buf); if (n < 0) startBed(name); }).catch(() => { });
    }
  }
  const has = name => smp[name] && smp[name].length > 0;
  function play(name, { gain = .5, rate = 1, when = 0, send = .25, pan = 0 } = {}) {
    if (!ctx || !has(name)) return null;
    const t0 = ctx.currentTime + when, list = smp[name];
    const src = ctx.createBufferSource(); src.buffer = list[Math.floor(Math.random() * list.length)]; src.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = gain; src.connect(g);
    let out = g; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    out.connect(dry); const s = ctx.createGain(); s.gain.value = send; out.connect(s); s.connect(wet);
    src.start(t0); return { src, g };
  }
  const beds = {};
  function startBed(name) {
    if (beds[name]) return;
    const src = ctx.createBufferSource(); src.buffer = smp[name][0]; src.loop = true;
    const g = ctx.createGain(); g.gain.value = 0; src.connect(g); g.connect(dry); const s = ctx.createGain(); s.gain.value = .25; g.connect(s); s.connect(wet);
    src.start(0, Math.random() * src.buffer.duration); beds[name] = { g };
  }
  let lastSwish = 0, lastPop = 0, brushA = 0;
  function noiseLoop(type, freq, q, out, send) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(dry);
    const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(out);
    src.start(); return { g, f };
  }
  const set = (p, v, t = .08) => { if (ctx) p.setTargetAtTime(v, ctx.currentTime, t); };
  function env(node, a, peak, d, t0 = ctx.currentTime) { node.gain.setValueAtTime(0, t0); node.gain.linearRampToValueAtTime(peak, t0 + a); node.gain.exponentialRampToValueAtTime(.0001, t0 + a + d); }
  function tone(freq, { type = 'sine', a = .005, d = .4, vol = .2, send = .4, when = 0, glide = 0 } = {}) {
    if (!ctx) return; const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * glide), t0 + a + d);
    const g = ctx.createGain(); env(g, a, vol, d, t0);
    o.connect(g); g.connect(dry); const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(wet);
    o.start(t0); o.stop(t0 + a + d + .05);
  }
  function burst({ type = 'bandpass', freq = 1000, q = 1, a = .005, d = .2, vol = .2, send = .2, when = 0, sweep = 0 } = {}) {
    if (!ctx) return; const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = .8 + Math.random() * .4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t0 + a + d);
    const g = ctx.createGain(); env(g, a, vol, d, t0);
    src.connect(f); f.connect(g); g.connect(dry); const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(wet);
    src.start(t0, Math.random() * 2); src.stop(t0 + a + d + .05);
  }
  // a single small air bubble: a sine that rises quickly as it closes
  const bubble = (f, vol, when = 0) => tone(f, { a: .002, d: .03 + Math.random() * .04, vol, glide: 1.6 + Math.random() * .5, send: .35, when });
  // a wet slap of fingers on slurry
  function smack(v = 1) {
    const f0 = 220 + Math.random() * 380;
    burst({ type: 'bandpass', freq: f0, q: 4, a: .003, d: .04 + Math.random() * .06, vol: .14 * v, sweep: .45, send: .15 });
    tone(f0 * .55, { a: .002, d: .05, vol: .06 * v, glide: .6, send: .1 });
    if (Math.random() < .25) burst({ type: 'bandpass', freq: 500 + Math.random() * 300, q: 9, a: .01, d: .07, vol: .05 * v, sweep: 1.9, send: .2, when: .03 });
  }
  function crackle(a, w = 0) {
    const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) burst({ type: 'bandpass', freq: 1500 + Math.random() * 4000, q: 1.4, a: .0005, d: .004 + Math.random() * .012, vol: (.04 + Math.random() * .09) * a, send: .2, when: w + i * (.01 + Math.random() * .05) });
    if (Math.random() < .15) { tone(180 + Math.random() * 220, { a: .002, d: .04, vol: .07 * a, glide: .5, send: .3, when: w }); burst({ type: 'lowpass', freq: 700, d: .06, vol: .08 * a, send: .3, when: w }); }
  }
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);
  function bell(m, vol = .09, when = 0) {
    const f = midi(m);
    tone(f, { a: .004, d: 2.2, vol, send: .8, when });
    tone(f * 2.01, { a: .002, d: .9, vol: vol * .35, send: .8, when });
    tone(f * 3.98, { a: .001, d: .35, vol: vol * .12, send: .8, when });
  }
  let padTimer = null;
  function pad() {
    // a slow I–vi–IV–I in D major, open voicings with no seconds, each chord
    // fading out as the next fades in, and bells only ever on chord tones
    const chords = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 55, 59, 62], [50, 57, 62, 69]];
    let k = 0;
    const play = () => {
      if (!ctx) return;
      const t0 = ctx.currentTime, ch = chords[k % chords.length];
      for (const m of ch) {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = midi(m); o.detune.value = (Math.random() - .5) * 3;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.009, t0 + 3); g.gain.setValueAtTime(.009, t0 + 7.5); g.gain.linearRampToValueAtTime(0, t0 + 10);
        o.connect(f); f.connect(g); g.connect(wet); g.connect(dry); o.start(t0); o.stop(t0 + 10.2);
      }
      if (Math.random() < .7) { const tones = ch.slice(1).map(m => m + 12); for (let i = 0; i < 2; i++) if (Math.random() < .6) bell(tones[Math.floor(Math.random() * tones.length)], .02, 2 + i * 2.2 + Math.random()); }
      k++;
    };
    play(); padTimer = setInterval(play, 9000);
  }
  return {
    init, get ctx() { return ctx; },
    toggle() { on = !on; if (master) set(master.gain, on ? .9 : 0, .2); return on; },
    hum(speed) { if (!ctx) return; const s = clamp(speed / 7.5, 0, 1.4); set(loops.hum.g.gain, s * .045, .2); set(loops.hum.o1.frequency, 34 + s * 20, .3); set(loops.hum.o2.frequency, 68 + s * 40, .3); set(loops.hum.f.frequency, 110 + s * 90, .3); },
    squelch(a, b = 700) {
      if (!ctx) return; a = clamp(a, 0, 1);
      set(loops.squelch.g.gain, a * .45, .12); set(loops.squelch.f.frequency, 380 + a * 420 + (b - 700) * .25, .2); set(loops.squelch.low.gain, .4 + a * .7, .2);
    },
    pour(a) { if (!ctx) return; set(loops.pour.g.gain, a * .16, .06); set(loops.pour.f.frequency, 800 + Math.random() * 900, .05); },
    roar(a) {
      if (!ctx) return; const rec = !!beds.fire;
      set(loops.roar.g.gain, a * (rec ? .22 : .45), .3); set(loops.roar.f.frequency, 150 + a * 650, .3); set(loops.roar.g2.gain, a * (rec ? .05 : .14), .3); set(loops.roar.bp.frequency, 300 + a * 500, .4);
      if (beds.fire) set(beds.fire.g.gain, a * 2.2, .3);
      if (beds.crackle) set(beds.crackle.g.gain, a * 1.8, .3);
      if (Math.random() < a * (beds.crackle ? .08 : .3)) crackle(a);
    },
    ignite() { play('ignite', { gain: .7, rate: .8, send: .5 }); tone(46, { a: .03, d: 1.3, vol: .4, glide: .6, send: .4 }); burst({ type: 'lowpass', freq: 180, a: .22, d: 1.3, vol: .4, sweep: 6, send: .6 }); burst({ type: 'bandpass', freq: 600, q: .6, a: .35, d: .9, vol: .12, sweep: 3, send: .7, when: .1 }); },
    // drying: no wind. The room goes quiet and the clay itself does the talking: a scatter of
    // tiny dull ticks and the odd soft creak as it shrinks and stiffens
    drySettle() {
      if (!ctx) return;
      for (let i = 0; i < 9; i++) { const w = .3 + Math.random() * 2.3;
        burst({ type: 'lowpass', freq: 1400 + Math.random() * 1600, q: .5, a: .0008, d: .008 + Math.random() * .01, vol: .025 + Math.random() * .03, send: .25, when: w }); }
      for (let i = 0; i < 2; i++) { const w = .8 + Math.random() * 1.6;
        for (let k = 0; k < 5; k++) burst({ type: 'bandpass', freq: 500 + Math.random() * 500, q: .8, a: .001, d: .006, vol: .02, send: .2, when: w + k * (.012 + Math.random() * .02) }); }
    },
    tick() { burst({ type: 'lowpass', freq: 2600, q: .5, a: .0005, d: .007, vol: .03, send: .3 }); },
    plip(p = 1) { tone(900 * p * (1 + Math.random() * .3), { a: .002, d: .09, vol: .07, glide: 2.2, send: .6 }); },
    drop(p = 1) { tone(420 * p, { a: .002, d: .07, vol: .06, glide: .5, send: .5 }); burst({ freq: 2200, q: 2, d: .05, vol: .04, send: .4 }); },
    thud() { tone(70, { a: .004, d: .5, vol: .55, glide: .55, send: .2 }); burst({ type: 'lowpass', freq: 500, d: .25, vol: .35, send: .25 }); burst({ freq: 1500, q: .8, a: .01, d: .3, vol: .12, send: .5, when: .02 }); },
    tok() { tone(520, { a: .001, d: .06, vol: .12, glide: .7, send: .3 }); burst({ freq: 3000, q: 3, d: .02, vol: .05 }); },
    // the wire pulled through wet clay at the foot: a short, gritty drag (stick-slip grains,
    // no tone, no sweep), then the soft give as the pot comes free
    zip() {
      if (!ctx) return;
      burst({ type: 'bandpass', freq: 1100, q: .6, a: .03, d: .26, vol: .05, send: .15 });
      for (let k = 0, t = 0; k < 22; k++) { t += .008 + Math.random() * .012; burst({ type: 'bandpass', freq: 800 + Math.random() * 900, q: .7, a: .001, d: .007, vol: .03 + Math.random() * .03, send: .12, when: t }); }
      burst({ type: 'lowpass', freq: 260, q: .5, a: .004, d: .09, vol: .12, send: .1, when: .32 });
    },
    shloop() {
      if (has('dip')) {
        play('dip', { gain: .5, rate: .75 + Math.random() * .15, send: .06 });
        play('plunge', { gain: .35, rate: .7, send: .05, when: .02 });
        tone(82, { a: .02, d: .38, vol: .1, glide: 2.4, send: .05 });
        return;
      }
      // the pot goes into the bucket: just the one low gloop, no bubbling after
      burst({ type: 'lowpass', freq: 280, a: .06, d: .6, vol: .34, sweep: 2.6, send: .06 });
      tone(82, { a: .02, d: .38, vol: .2, glide: 2.4, send: .05 });
    },
    splat() { burst({ freq: 1600 + Math.random() * 1200, q: 1.5, d: .06, vol: .08, send: .3 }); },
    ping() {
      // glaze crazing as the pot cools: a tiny, dry ceramic tink. Uneven overtones like a real
      // fired body (not a pure sine), a click of a transient, short and barely any room
      const f = 2600 + Math.random() * 2600, v = .012 + Math.random() * .01;
      burst({ type: 'highpass', freq: 5000, q: .7, a: .0005, d: .006, vol: v * .8, send: .1 });
      [[1, 1, .16], [2.32, .45, .09], [4.25, .22, .05], [6.63, .1, .03]].forEach(([r, g, d]) => tone(f * r * (1 + (Math.random() - .5) * .01), { a: .0008, d: d * (.7 + Math.random() * .6), vol: v * g, send: .18 }));
    },
    // the piece set down on the oak shelf: a soft, dull clay-on-wood knock, nothing tuned
    chime() { tone(150 + Math.random() * 30, { a: .002, d: .14, vol: .22, glide: .8, send: .08 }); burst({ type: 'lowpass', freq: 900, q: .6, a: .001, d: .05, vol: .16, send: .06 }); burst({ type: 'bandpass', freq: 2300, q: 1, a: .001, d: .02, vol: .03, send: .05, when: .004 }); },
    // the reveal: no jingle, just the last of the fire settling in a few quiet crackles
    swell() { for (let i = 0; i < 5; i++) crackle(.25 + Math.random() * .2, .15 + i * (.25 + Math.random() * .35)); },
    brush(a) {
      if (!ctx) return; a = clamp(a, 0, 1);
      // a stroke starting: a soft swish in, then the drag follows the hand. Faster is a little
      // louder and a little more open, but the top stays rounded off so it never gets hissy
      const B = loops.brush, t = ctx.currentTime;
      if (a > 0 && brushA === 0) { B.g.gain.cancelScheduledValues(t); B.g.gain.setValueAtTime(B.g.gain.value, t); B.g.gain.linearRampToValueAtTime(a * .42, t + .07); }
      else set(B.g.gain, a * .36, a > brushA ? .07 : .14);
      set(B.f.frequency, 800 + a * 900, .12); set(B.src.playbackRate, .9 + a * .2, .2);
      brushA = a;
      // now and then the soft, wet give of glaze leaving the bristles: low and dull
      if (a > .35 && t - lastSwish > .15 + Math.random() * .25) {
        lastSwish = t;
        burst({ type: 'lowpass', freq: 450 + Math.random() * 300, q: .5, a: .006, d: .05 + Math.random() * .04, vol: .015 + a * .015, send: .1 });
      } },
    pop(size = 1) {
      // a soft round "bloop": a pip that rises on a pentatonic note, with a breath of air
      if (!ctx) return; const now = ctx.currentTime;
      if (now - lastPop < .045) return; lastPop = now;
      const PENTA = [72, 74, 76, 79, 81, 84, 86, 88], m = PENTA[(Math.random() * PENTA.length) | 0] - Math.round((clamp(size, .2, 1) - .5) * 6);
      const f = midi(m);
      tone(f * .75, { a: .006, d: .09, vol: .05, glide: 1.45, send: .55 });
      tone(f * 1.5, { a: .004, d: .05, vol: .012, glide: 1.3, send: .6 });
      burst({ type: 'bandpass', freq: 1400 + Math.random() * 600, q: 1.2, a: .003, d: .035, vol: .012, send: .3 });
    },
    blow() { burst({ type: 'bandpass', freq: 900, q: .5, a: .03, d: .14, vol: .018, send: .2 }); },
    door() { burst({ type: 'lowpass', freq: 220, a: .02, d: .7, vol: .4, send: .4 }); tone(55, { a: .01, d: .8, vol: .3, glide: .7 }); },
  };
})();

/* =============================================================================
   THE STUDIO — a lived-in room: wood floor, plaster wall, a window with
   leaves outside, shelves of work, a lamp on, a real wheel.
   ========================================================================== */
const studio = new THREE.Group(); scene.add(studio);
const FLOOR_Y = -4;

const woodTex = canvasTex(1024, 1024, (g, w, h) => {
  const r = mulberry(7);
  for (let p = 0; p < 8; p++) {
    const x0 = p * 128, base = [120 + r() * 26, 86 + r() * 16, 58 + r() * 12];
    g.fillStyle = `rgb(${base.map(Math.round)})`; g.fillRect(x0, 0, 128, h);
    for (let k = 0; k < 80; k++) {
      g.strokeStyle = `rgba(${r() < .6 ? '60,35,20' : '170,130,95'},${.04 + r() * .1})`; g.lineWidth = .5 + r() * 2;
      g.beginPath(); let x = x0 + r() * 128; g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 32) { x += (r() - .5) * 3; g.lineTo(clamp(x, x0 + 1, x0 + 127), y); } g.stroke();
    }
    for (let k = 0; k < 3; k++) { const kx = x0 + 20 + r() * 88, ky = r() * h; const gr = g.createRadialGradient(kx, ky, 0, kx, ky, 10 + r() * 8); gr.addColorStop(0, 'rgba(50,28,14,.5)'); gr.addColorStop(1, 'rgba(50,28,14,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(kx, ky, 8, 18, 0, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(30,18,10,.5)'; g.fillRect(x0, 0, 2, h);
    const cut = r() * h; g.fillRect(x0, cut, 128, 2);
  }
  // a dusting of dried clay where people walk
  for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(215,195,170,${r() * .14})`; const s = .5 + r() * 2.5; g.fillRect(r() * w, r() * h, s, s); }
});
woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(5, 5);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: woodTex, roughness: .72 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR_Y; floor.receiveShadow = true; studio.add(floor);

const plasterTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#ddd0bd'; g.fillRect(0, 0, w, h); const r = mulberry(3);
  for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, s = 4 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, s); const l = r() < .5 ? '120,100,80' : '235,225,210'; gr.addColorStop(0, `rgba(${l},${.03 + r() * .05})`); gr.addColorStop(1, `rgba(${l},0)`); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
});
plasterTex.wrapS = plasterTex.wrapT = THREE.RepeatWrapping; plasterTex.repeat.set(4, 2);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 34), new THREE.MeshStandardMaterial({ map: plasterTex, roughness: .95 }));
wall.position.set(0, FLOOR_Y + 17, -13); wall.receiveShadow = true; studio.add(wall);
const sideWall = new THREE.Mesh(new THREE.PlaneGeometry(60, 34), wall.material); sideWall.rotation.y = Math.PI / 2; sideWall.position.set(-16, FLOOR_Y + 17, 4); sideWall.receiveShadow = true; studio.add(sideWall);

/* window in the side wall: bright daylight panes in a painted wooden frame */
{
  const win = new THREE.Group();
  const day = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .93, .8).multiplyScalar(2.2), fog: false });
  const frameM = new THREE.MeshStandardMaterial({ color: 0xe8e0d2, roughness: .6 });
  const W = 7, Hh = 8;
  const panes = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), day); win.add(panes);
  const bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .3), frameM); m.position.set(x, y, .12); win.add(m); };
  bar(W + .6, .35, 0, Hh / 2); bar(W + .6, .35, 0, -Hh / 2); bar(.35, Hh, -W / 2, 0); bar(.35, Hh, W / 2, 0);
  bar(W, .14, 0, 0); bar(.14, Hh, 0, 0); bar(W, .1, 0, Hh / 4); bar(W, .1, 0, -Hh / 4);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, .25, 1), frameM); sill.position.set(0, -Hh / 2 - .2, .4); win.add(sill);
  win.rotation.y = Math.PI / 2; win.position.set(-15.9, FLOOR_Y + 9.5, 1); studio.add(win);
}

/* a big window in the back wall: a bright garden outside, sun coming in */
const BACK_WIN = new THREE.Vector3(-6.5, FLOOR_Y + 10.5, -12.85);
const sunBeams = [];
{
  const win = new THREE.Group();
  const outside = canvasTex(512, 640, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#cfe3f2'); sky.addColorStop(.45, '#f4efe2'); sky.addColorStop(.7, '#e9e3c8'); sky.addColorStop(1, '#b9c79a');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const r = mulberry(21);
    if ('filter' in g) g.filter = 'blur(14px)';
    for (let i = 0; i < 70; i++) { const x = r() * w, y = h * (.35 + r() * .7), s = 40 + r() * 110; g.fillStyle = `rgba(${90 + r() * 60},${130 + r() * 50},${70 + r() * 40},${.35 + r() * .35})`; g.beginPath(); g.ellipse(x, y, s, s * .8, 0, 0, TAU); g.fill(); }
    for (let i = 0; i < 25; i++) { const x = r() * w, y = h * (.3 + r() * .5), s = 30 + r() * 70; g.fillStyle = `rgba(255,248,225,${.25 + r() * .3})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); }
    g.filter = 'none';
  });
  const glass = new THREE.MeshBasicMaterial({ map: outside, color: new THREE.Color(1, 1, 1).multiplyScalar(1.35), fog: false, toneMapped: true });
  const frameM = new THREE.MeshStandardMaterial({ color: 0xf1ebe0, roughness: .55 });
  const W = 7.5, Hh = 9.5;
  win.add(new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), glass));
  const bar = (w, h, x, y, d = .3) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameM); m.position.set(x, y, .12); m.castShadow = true; win.add(m); };
  bar(W + .7, .4, 0, Hh / 2); bar(W + .7, .4, 0, -Hh / 2); bar(.4, Hh, -W / 2, 0); bar(.4, Hh, W / 2, 0);
  bar(.16, Hh, 0, 0); bar(W, .12, 0, Hh / 6); bar(W, .12, 0, -Hh / 6);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(W + 1.4, .28, 1.1), frameM); sill.position.set(0, -Hh / 2 - .22, .45); sill.receiveShadow = true; win.add(sill);
  // a few plants and a jar on the sill catch the light
  for (const [x, c, s] of [[-2.6, '#6f8a4e', .55], [2.4, '#d9cbb3', .4]]) { const p = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), new THREE.MeshStandardMaterial({ color: c, roughness: .8 })); p.scale.y = 1.1; p.position.set(x, -Hh / 2 + s * .9, .45); win.add(p); }
  win.position.copy(BACK_WIN); studio.add(win);
  // a soft glow on the wall around the window, light spilling off the frame
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(W * 2.4, Hh * 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; void main(){ vec2 d = (vUv - .5) * vec2(2.4, 2.); float r = length(d * vec2(.8, .7)); gl_FragColor = vec4(vec3(1., .95, .85) * smoothstep(1., .35, r) * .16, 1.); }` }));
  spill.position.copy(BACK_WIN).add(new THREE.Vector3(0, 0, .02)); studio.add(spill);
  // shafts of sun coming down through the room toward the floor in front
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, k: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float time, k; varying vec2 vUv;
      void main(){ float edge = smoothstep(0., .25, vUv.x) * smoothstep(1., .75, vUv.x);
        float along = smoothstep(0., .15, vUv.y) * smoothstep(1., .45, vUv.y);
        float flick = .85 + .15 * sin(vUv.x * 9. + time * .3);
        gl_FragColor = vec4(vec3(1., .93, .8) * edge * along * flick * .05 * k, 1.); }` });
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(2.2 + i * .6, 16, 1, 1), beamMat);
    b.position.set(BACK_WIN.x + .6 + i * 1.1, BACK_WIN.y - 4, BACK_WIN.z + 6); b.rotation.set(-.95, .15 * (i - 1), .25); studio.add(b); sunBeams.push(b);
  }
}
const sun = new THREE.DirectionalLight(0xfff1dc, 1.6);
sun.position.copy(BACK_WIN).add(new THREE.Vector3(0, 4, -2)); sun.target.position.set(1.5, -1.5, 5);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 8; sun.shadow.bias = -.0003; sun.shadow.normalBias = .04;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
scene.add(sun, sun.target);
const skyFill = new THREE.DirectionalLight(0xd6e4ff, .55); skyFill.position.set(-8, 9, -4); scene.add(skyFill);

/* =============================================================================
   THE ROOM — a real place: a 360° photograph of a sunlit studio (Poly Haven,
   CC0, "Brown Photostudio 05") projected onto a grounded dome, so the wheel
   stands on a real floor with sun coming through sheer curtains behind it.
   The same photograph, kept in high dynamic range, lights the clay and glaze.
   ========================================================================== */
const ROOM_YAW = 2.54 - 1.13;                 // turns the room so its sunlit windows sit behind the wheel
const SUN_DIR = (() => { const d = new THREE.Vector3(.88, .219, .422).normalize(); return d.applyAxisAngle(new THREE.Vector3(0, 1, 0), ROOM_YAW); })();
let roomSky = null;
new THREE.TextureLoader().load('env/room.jpg', tex => {
  tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  roomSky = new GroundedSkybox(tex, 7.6, 70, 128);
  roomSky.material.toneMapped = false; roomSky.material.fog = false; roomSky.material.depthWrite = false;
  roomSky.position.y = FLOOR_Y + 7.6 - .01; roomSky.rotation.y = ROOM_YAW; roomSky.renderOrder = -1;
  studio.add(roomSky);
});
fetch('env/env.json').then(r => r.json()).then(j => {
  const bin = atob(j.rgbe), n = j.w * j.h, data = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const e = bin.charCodeAt(i * 4 + 3);
    const f = e ? Math.pow(2, e - 136) : 0;
    data[i * 4] = bin.charCodeAt(i * 4) * f; data[i * 4 + 1] = bin.charCodeAt(i * 4 + 1) * f; data[i * 4 + 2] = bin.charCodeAt(i * 4 + 2) * f; data[i * 4 + 3] = 1;
  }
  const t = new THREE.DataTexture(data, j.w, j.h, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.flipY = true; t.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose();
}).catch(e => console.warn('room light', e));
scene.environmentRotation.y = ROOM_YAW;
// shadows of the wheel and pot fall on the photographed floor
const shadowCatcher = new THREE.Mesh(new THREE.CircleGeometry(22, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .32, color: 0x2a1c12 }));
shadowCatcher.position.y = FLOOR_Y + .005; shadowCatcher.receiveShadow = true; studio.add(shadowCatcher);
// the sun comes from the windows in the photograph
sun.position.copy(SUN_DIR).multiplyScalar(26); sun.target.position.set(0, 0, 0); sun.intensity = 1.6;


/* shelves of work in the back: greenware, bisque and glazed pieces */
{
  const plankM = new THREE.MeshStandardMaterial({ color: 0x8a6646, roughness: .75, map: woodTex });
  const shelfPots = [
    ['#d9c7ab', .9, [[.0, 0], [.42, .05], [.55, .5], [.38, 1.1], [.22, 1.35], [.26, 1.45]]],
    ['#e6dccb', .95, [[0, 0], [.5, .04], [.62, .3], [.7, .6], [.66, .7]]],
    ['#6d3a26', .3, [[0, 0], [.35, .04], [.42, .9], [.45, 1.6], [.42, 1.68]]],
    ['#c79a64', .35, [[0, 0], [.4, .05], [.6, .45], [.45, .95], [.2, 1.1], [.24, 1.18]]],
    ['#4c5f63', .25, [[0, 0], [.55, .03], [.75, .2], [.8, .3]]],
    ['#a08a72', .85, [[0, 0], [.3, .05], [.5, .5], [.48, .9], [.32, 1.3], [.36, 1.4]]],
    ['#efe6d6', .3, [[0, 0], [.36, .04], [.44, .55], [.5, .9], [.47, .95]]],
  ];
  for (let s = 0; s < 3; s++) {
    const y = FLOOR_Y + 2.6 + s * 2.3, x0 = 7;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(10, .16, 1.5), plankM); plank.position.set(x0, y, -12.2); plank.receiveShadow = true; plank.castShadow = true; studio.add(plank);
    for (let i = 0; i < 5; i++) {
      const [col, rough, prof] = shelfPots[(i * 3 + s * 2) % shelfPots.length];
      const m = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([x, yy]) => new THREE.Vector2(x, yy)), 40),
        new THREE.MeshStandardMaterial({ color: col, roughness: rough }));
      m.position.set(x0 - 4 + i * 1.9 + (s % 2 ? .6 : 0) + rr(-.2, .2), y + .08, -12.1); m.scale.setScalar(.85 + rnd() * .35); m.castShadow = true; studio.add(m);
    }
  }
  // bracket brackets
  for (const x of [2.5, 11.5]) for (let s = 0; s < 3; s++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.12, .5, 1.2), plankM); b.position.set(x, FLOOR_Y + 2.35 + s * 2.3, -12.3); studio.add(b); }
}

/* a lamp hanging over the bench, switched on */
const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(.16, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .75, .45).multiplyScalar(3) }));
{
  const shade = new THREE.Mesh(new THREE.ConeGeometry(.9, .7, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x3c4a3e, roughness: .5, metalness: .3, side: THREE.DoubleSide }));
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 6), new THREE.MeshStandardMaterial({ color: 0x111111 }));
  const lamp = new THREE.Group(); shade.position.y = .1; cord.position.y = 3.4; lamp.add(shade, cord, lampBulb); lampBulb.position.y = -.1;
  lamp.position.set(5.5, 6.8, -5); studio.add(lamp);
}
const lampLight = new THREE.PointLight(0xffb06a, 18, 22, 1.6); lampLight.position.set(5.5, 6.5, -5); studio.add(lampLight);

/* window light with leaves swaying outside, projected through the key */
const goboCanvas = document.createElement('canvas'); goboCanvas.width = goboCanvas.height = 256;
const gg = goboCanvas.getContext('2d');
const goboTex = new THREE.CanvasTexture(goboCanvas); goboTex.colorSpace = THREE.SRGBColorSpace;
const leaves = []; { const r = mulberry(11); for (let i = 0; i < 46; i++) { const a = r() * TAU, d = .32 + r() * .5; leaves.push({ x: 128 + Math.cos(a) * d * 128, y: 128 + Math.sin(a) * d * 128 - 30, rx: 6 + r() * 12, ry: 3 + r() * 6, rot: r() * 3, ph: r() * 9, amp: 3 + r() * 7 }); } }
const canFilter = 'filter' in gg;
function drawGobo(t, wind = 1) {
  gg.filter = 'none'; gg.fillStyle = '#1a140e'; gg.fillRect(0, 0, 256, 256);
  if (canFilter) gg.filter = 'blur(6px)';
  gg.fillStyle = '#fff6ea'; const L = 18, R = 238, bar = 7;
  const xs = [L, 128, R], ys = [L, 73, 128, 183, R];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) gg.fillRect(xs[i] + bar / 2, ys[j] + bar / 2, xs[i + 1] - xs[i] - bar, ys[j + 1] - ys[j] - bar);
  gg.fillStyle = 'rgba(26,20,14,.75)';
  for (const l of leaves) {
    const sw = Math.sin(t * .7 * wind + l.ph) * l.amp + Math.sin(t * 1.9 * wind + l.ph * 2) * l.amp * .3;
    gg.beginPath(); gg.ellipse(l.x + sw, l.y + sw * .4, l.rx, l.ry, l.rot + sw * .03, 0, TAU); gg.fill();
  }
  gg.filter = 'none';
  goboTex.needsUpdate = true;
}
drawGobo(0);

const key = new THREE.SpotLight(0xffe2bd, 4.2, 0, .5, .7, 0);
key.position.set(-12, 10, 4); key.target.position.set(0, .6, 0);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.00015; key.shadow.normalBias = .03; key.shadow.radius = 6;
key.shadow.camera.near = 6; key.shadow.camera.far = 45;
key.map = goboTex;
scene.add(key, key.target);
const rim = new THREE.SpotLight(0xffd6a6, 2.2, 0, .55, .9, 0); rim.position.set(6.5, 5.5, -7); rim.target.position.set(0, 1, 0); scene.add(rim, rim.target);
const rim2 = new THREE.SpotLight(0xffe9d0, 1.2, 0, .6, .9, 0); rim2.position.set(-7, 3, -6); rim2.target.position.set(0, 1, 0); scene.add(rim2, rim2.target);
const hemi = new THREE.HemisphereLight(0xf3f0ea, 0x6a5240, 1.05); scene.add(hemi);
const bounce = new THREE.PointLight(0xffc89a, .5, 0, 0); bounce.position.set(1.5, -1, 6); scene.add(bounce);

const DUST = 500;
const dust = (() => {
  const g = new THREE.BufferGeometry(), p = new Float32Array(DUST * 3), s = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) { p[i * 3] = rr(-10, 4); p[i * 3 + 1] = rr(-2, 10); p[i * 3 + 2] = rr(-5, 7); s[i] = rnd(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const dir = new THREE.Vector3().subVectors(key.target.position, key.position).normalize();
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, src: { value: key.position }, dir: { value: dir }, px: { value: DPR } },
    vertexShader: `attribute float seed; uniform float time, px; uniform vec3 src, dir; varying float vB;
      void main(){ vec3 p = position;
        p += vec3(sin(time*.11 + seed*40.)*1.1, sin(time*.07 + seed*17.)*.8 + time*.03*(seed-.4), cos(time*.09 + seed*29.)*1.1);
        p.y = mod(p.y + 2., 12.) - 2.;
        vec3 d = p - src; float t = dot(d, dir); float r = length(d - dir*t); float rad = 1. + t*.4;
        vB = smoothstep(rad, rad*.3, r) * smoothstep(3., 7., t) * (.6 + .4*sin(time*1.3 + seed*60.));
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
        gl_PointSize = (1. + seed*1.8) * px * (14. / -mv.z); }`,
    fragmentShader: `varying float vB; void main(){ float a = smoothstep(.5, .0, length(gl_PointCoord - .5)); gl_FragColor = vec4(vec3(1., .9, .75) * a * vB * .35, 1.); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; studio.add(pts); return pts;
})();

// the old built room steps aside for the photograph: only lights, the dust
// in the sunbeam and the shadow catcher stay
for (const c of [...studio.children]) if (!c.isLight && c !== dust && c !== shadowCatcher) c.visible = false;

/* a free-standing oak shelf of finished pots against the wall behind the
   wheel, lit by the same sun as the photographed room */
const shelfUnit = new THREE.Group(); scene.add(shelfUnit);
{
  const oakTex = canvasTex(512, 512, (g, w, h) => {
    const r = mulberry(31); g.fillStyle = '#b48c62'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 160; k++) {        // long grain lines, gently wavering
      const y0 = r() * h, a = .02 + r() * .1, light = r() < .45;
      g.strokeStyle = light ? `rgba(226,196,154,${a})` : `rgba(92,60,34,${a * 1.3})`; g.lineWidth = .6 + r() * 2.4;
      g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x * .012 + k) * 3 + Math.sin(x * .05 + k * 3) * .8); g.stroke();
    }
    for (let k = 0; k < 6; k++) { const x = r() * w, y = r() * h; g.strokeStyle = 'rgba(96,62,34,.18)'; for (let q = 1; q < 6; q++) { g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, q * 7, q * 2.2, 0, 0, TAU); g.stroke(); } }
  });
  oakTex.wrapS = oakTex.wrapT = THREE.RepeatWrapping;
  const oak = new THREE.MeshPhysicalMaterial({ map: oakTex, color: 0xe8ddd0, roughness: .7, clearcoat: .15, clearcoatRoughness: .6 });
  const W = 8.4, D = 1.5, Hs = 8.2;
  for (const sx of [-1, 1]) { const up = new THREE.Mesh(new THREE.BoxGeometry(.2, Hs, D), oak); up.position.set(sx * (W / 2 - .1), Hs / 2, 0); up.castShadow = up.receiveShadow = true; shelfUnit.add(up); }
  const levels = [.35, 2.75, 5.15, 7.55];
  for (const y of levels) { const pl = new THREE.Mesh(new THREE.BoxGeometry(W, .16, D), oak); pl.position.set(0, y, 0); pl.castShadow = pl.receiveShadow = true; shelfUnit.add(pl); }
  shelfUnit.userData.levels = levels; shelfUnit.userData.W = W;
  const back = new THREE.Vector3(Math.sin(.62), 0, -Math.cos(.62)).multiplyScalar(17);
  shelfUnit.position.set(back.x, FLOOR_Y, back.z); shelfUnit.rotation.y = -.5;
}
lampLight.visible = false;
// the window light (with its leaf pattern) comes from the photograph's windows
key.position.copy(SUN_DIR).multiplyScalar(17); key.position.y = Math.max(key.position.y, 7);
dust.material.uniforms.dir.value.subVectors(key.target.position, key.position).normalize();
hemi.intensity = .35;
/* one light rig for the wheel that matches the photographed room: most of the
   light comes from the room photo itself, the sun falls from the window side,
   and the old studio key and rims are only a soft neutral fill */
const LIGHT = { key: 1.1, keyCol: 0xfff4ea, rim: .5, rim2: .3, hemi: .16, bounce: .18, sun: 2.3, sky: .3, env: 1.45 };
/* ---------- the wheel: cast aluminium head with bat pins, a two-piece
   grey splash pan full of slurry, a powder-coated cabinet, a pedal,
   a bucket of water ---------- */
const wheel = new THREE.Group(); scene.add(wheel);
const anisoTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = (x + .5) / 256 - .5, v = .5 - (y + .5) / 256, a = Math.atan2(v, u), i = (y * 256 + x) * 4;
    im.data[i] = (-Math.sin(a) * .5 + .5) * 255; im.data[i + 1] = (Math.cos(a) * .5 + .5) * 255; im.data[i + 2] = 255; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
})();
let headSmudge;
function paintHead(clayCol) {
  headSmudge?.dispose();
  headSmudge = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d6d1c8'; g.fillRect(0, 0, w, h);
    // machined: hundreds of fine turning lines, a few deeper ones, a bright centre boss
    for (let rad = 2; rad < 256; rad += 1.3) { g.strokeStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${.02 + rnd() * .05})`; g.lineWidth = .7; g.beginPath(); g.arc(256, 256, rad, 0, TAU); g.stroke(); }
    for (const rad of [38, 96, 162, 220, 248]) { g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1.4; g.beginPath(); g.arc(256, 256, rad, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.beginPath(); g.arc(256, 256, rad + 1.5, 0, TAU); g.stroke(); }
    const r = mulberry(5), cc = clayCol.map(v => Math.round(v * 255)).join(',');
    for (let i = 0; i < 16; i++) {
      const a0 = r() * TAU, len = .3 + r() * 1.6, rad = 40 + r() * 210;
      g.strokeStyle = `rgba(${cc},${.25 + r() * .5})`; g.lineWidth = 3 + r() * 20; g.lineCap = 'round';
      g.beginPath(); g.arc(256, 256, rad, a0, a0 + len); g.stroke();
    }
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${cc},${r() * .5})`; const a = r() * TAU, d = r() * 250; g.beginPath(); g.arc(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, r() * 3, 0, TAU); g.fill(); }
  });
  headTop.map = headSmudge; headTop.needsUpdate = true;
}
const headTop = new THREE.MeshPhysicalMaterial({ color: 0xa7a29a, metalness: .9, roughness: .45, anisotropy: .5, anisotropyMap: anisoTex, envMapIntensity: .7 });
const headSide = new THREE.MeshStandardMaterial({ color: 0x8a867e, metalness: .9, roughness: .5 });
// the head: a 14-inch machined disc with a chamfered edge on a short hub
const HEAD_R = 2.05;
const head = new THREE.Mesh(new THREE.CylinderGeometry(HEAD_R, HEAD_R - .03, .24, 128).translate(0, -.14, 0), [headSide, headTop, headSide]);
head.receiveShadow = true; head.castShadow = true; wheel.add(head);
{
  const bevel = new THREE.Mesh(new THREE.CylinderGeometry(HEAD_R - .04, HEAD_R, .03, 128, 1, true).translate(0, -.015, 0), headSide); head.add(bevel);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.55, .7, .4, 48).translate(0, -.46, 0), new THREE.MeshStandardMaterial({ color: 0x5e5b55, metalness: .8, roughness: .45 })); hub.castShadow = true; head.add(hub);
}
for (const s of [-1, 1]) { const pin = new THREE.Mesh(new THREE.CylinderGeometry(.055, .065, .1, 16), headSide); pin.position.set(s * 1.7, .04, 0); pin.castShadow = true; head.add(pin); }

const panTex = canvasTex(1024, 256, (g, w, h) => {
  // clean moulded plastic, with only a soft film of dried slip low down
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  const r = mulberry(9);
  if ('filter' in g) g.filter = 'blur(10px)';
  for (let i = 0; i < 40; i++) { const x = r() * w, y = h * (.75 + r() * .3), s = 30 + r() * 80; g.fillStyle = `rgba(196,180,160,${.08 + r() * .1})`; g.beginPath(); g.ellipse(x, y, s * 2, s * .5, 0, 0, TAU); g.fill(); }
  g.filter = 'none';
  const gr = g.createLinearGradient(0, h, 0, h * .55); gr.addColorStop(0, 'rgba(190,172,150,.35)'); gr.addColorStop(1, 'rgba(190,172,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
// the splash pan: a moulded two-piece tub, flat floor, sloped wall and a rolled
// lip, its halves joined by a seam and clipped at the rim
const panMat = new THREE.MeshPhysicalMaterial({ color: 0xa9a7a1, map: panTex, roughness: .55, clearcoat: .2, clearcoatRoughness: .45, side: THREE.DoubleSide });
const panProf = [[.78, -.5], [3.2, -.52], [3.42, -.48], [3.56, -.2], [3.66, .16], [3.7, .26]];
for (let k = 0; k <= 10; k++) { const a = Math.PI * (k / 10); panProf.push([3.76 + Math.sin(a - Math.PI / 2) * -.06 + .06 * Math.sin(a), .26 + .07 * Math.sin(a) + (k / 10) * 0]); }
panProf.push([3.86, .2], [3.84, .02]);
const pan = new THREE.Mesh(new THREE.LatheGeometry(panProf.map(([x, y]) => new THREE.Vector2(x, y)), 180), panMat);
pan.receiveShadow = true; pan.castShadow = true; wheel.add(pan);
{
  const lip = new THREE.Mesh(new THREE.TorusGeometry(3.79, .065, 12, 180).rotateX(Math.PI / 2), panMat); lip.position.y = .27; lip.castShadow = true; pan.add(lip);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(.82, .82, .16, 48, 1, true).translate(0, -.42, 0), panMat); pan.add(collar);
  const clipM = new THREE.MeshStandardMaterial({ color: 0x77756f, roughness: .5, metalness: .3 });
  for (const a of [0, Math.PI]) {
    const clip = new THREE.Mesh(new RoundedBoxGeometry(.2, .22, .36, 2, .04), clipM);
    clip.position.set(Math.cos(a) * 3.84, .24, Math.sin(a) * 3.84); clip.rotation.y = -a; clip.castShadow = true; pan.add(clip);
  }
}
const slurry = new THREE.Mesh(new THREE.RingGeometry(.84, 3.36, 96, 1).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xb3a28e, roughness: .55, clearcoat: .2, clearcoatRoughness: .4, transparent: true, opacity: .45 }));
slurry.position.y = -.495; slurry.receiveShadow = true; wheel.add(slurry);
// the body: a compact powder-coated motor housing under the pan, standing on
// four splayed steel legs with rubber feet; a rocker switch and a speed dial
const powder = new THREE.MeshStandardMaterial({ color: 0x6f6d68, roughness: .5, metalness: .3 });
const cabinet = new THREE.Mesh(new RoundedBoxGeometry(4.4, 1.15, 4.4, 5, .32), powder);
cabinet.position.set(0, -1.15, 0); cabinet.castShadow = true; cabinet.receiveShadow = true; wheel.add(cabinet);
{
  const deck = new THREE.Mesh(new RoundedBoxGeometry(4.6, .1, 4.6, 3, .05), powder); deck.position.set(0, -.6, 0); deck.castShadow = true; wheel.add(deck);
  const steel = new THREE.MeshStandardMaterial({ color: 0x4d4b47, roughness: .4, metalness: .75 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: .9 });
  const legTop = -1.6, legH = legTop - FLOOR_Y;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const top = new THREE.Vector3(sx * 1.85, legTop, sz * 1.85), foot = new THREE.Vector3(sx * 2.25, FLOOR_Y + .08, sz * 2.25);
    const d = foot.clone().sub(top), len = d.length();
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, len, 16), steel);
    leg.position.copy(top).addScaledVector(d, .5); leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); leg.castShadow = true; wheel.add(leg);
    const shoe = new THREE.Mesh(new THREE.CylinderGeometry(.14, .17, .09, 20), rubber); shoe.position.set(foot.x, FLOOR_Y + .045, foot.z); shoe.castShadow = true; wheel.add(shoe);
  }
  // cross brace between the legs at the back
  const brace = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 4.1, 10), steel); brace.rotation.z = Math.PI / 2; brace.position.set(0, legTop - legH * .55, -2.05); wheel.add(brace);
  const sw = new THREE.Mesh(new RoundedBoxGeometry(.34, .2, .1, 2, .03), rubber); sw.position.set(-.9, -1.15, 2.22); wheel.add(sw);
  const rocker = new THREE.Mesh(new THREE.BoxGeometry(.22, .1, .05), new THREE.MeshStandardMaterial({ color: 0x8c2a22, roughness: .5 })); rocker.position.set(-.9, -1.12, 2.28); rocker.rotation.x = .25; wheel.add(rocker);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(.16, .17, .12, 24).rotateX(Math.PI / 2), rubber); dial.position.set(.9, -1.15, 2.26); wheel.add(dial);
  const tickM = new THREE.Mesh(new THREE.BoxGeometry(.025, .1, .02), new THREE.MeshStandardMaterial({ color: 0xdedad2 })); tickM.position.set(.9, -1.08, 2.33); wheel.add(tickM);
}
const pedal = new THREE.Group();
{
  const base = new THREE.Mesh(new RoundedBoxGeometry(1.1, .25, 1.6, 3, .08), new THREE.MeshStandardMaterial({ color: 0x2b2a28, roughness: .7 }));
  const top = new THREE.Mesh(new RoundedBoxGeometry(.9, .1, 1.3, 3, .04), new THREE.MeshStandardMaterial({ color: 0x1a1918, roughness: .95 }));
  top.position.set(0, .2, .05); top.rotation.x = -.14; pedal.add(base, top); base.castShadow = top.castShadow = true;
  pedal.position.set(2.4, FLOOR_Y + .13, 3.9); pedal.rotation.y = -.25; wheel.add(pedal);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(2.3, FLOOR_Y + .1, 3.1), new THREE.Vector3(2, FLOOR_Y + .03, 2.5), new THREE.Vector3(1.4, FLOOR_Y + .05, 2.2), new THREE.Vector3(1.3, -2.4, 2.1), new THREE.Vector3(1.4, -1.4, 2.22)]), 40, .03, 6), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .6 }));
  wheel.add(cable);
}
{ // bucket of water on the floor
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(.95, .78, 1.7, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xdedad2, roughness: .45, side: THREE.DoubleSide }));
  bucket.position.set(-4.8, FLOOR_Y + .85, 2.3); bucket.castShadow = true; bucket.receiveShadow = true; wheel.add(bucket);
  const water = new THREE.Mesh(new THREE.CircleGeometry(.9, 40).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x6b5a48, roughness: .05, clearcoat: 1 }));
  water.position.set(-4.8, FLOOR_Y + 1.4, 2.3); wheel.add(water);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.95, .025, 6, 40, Math.PI), headSide); handle.position.set(-4.8, FLOOR_Y + 1.7, 2.3); handle.rotation.y = .5; wheel.add(handle);
}
const spinner = new THREE.Group(); scene.add(spinner);     // turns with the wheel; the pot lives in it
const wob = new THREE.Group(); spinner.add(wob);

/* embers rising from the fire */
const EMB = 320;
const embers = (() => {
  const g = new THREE.BufferGeometry(), p = new Float32Array(EMB * 3), s = new Float32Array(EMB);
  for (let i = 0; i < EMB; i++) { const a = rnd() * TAU, r = .4 + rnd() * 3; p[i * 3] = Math.cos(a) * r; p[i * 3 + 1] = rr(-1, 7); p[i * 3 + 2] = Math.sin(a) * r; s[i] = rnd(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, heat: { value: 0 }, px: { value: DPR } },
    vertexShader: `attribute float seed; uniform float time, heat, px; varying float vA;
      void main(){ vec3 p = position; float t = time*(.3 + seed*.6);
        p.y = mod(p.y + t*2.4 + 1., 9.) - 1.; p.x += sin(t*3. + seed*30.)*.3; p.z += cos(t*2.3 + seed*20.)*.3;
        vA = heat * smoothstep(-1., .2, p.y) * smoothstep(7.5, 3., p.y) * (.5 + .5*sin(time*9. + seed*90.));
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = (1.2 + seed*2.4) * px * 10. / -mv.z; }`,
    fragmentShader: `varying float vA; void main(){ float a = smoothstep(.5,0.,length(gl_PointCoord-.5)); gl_FragColor = vec4(vec3(1.,.5,.15)*a*vA*2., 1.); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.visible = false; scene.add(pts); return pts;
})();

/* =============================================================================
   THE FIRE — the glaze firing happens right where the pot sits: flames come
   up round it on the wheel, then smoke, and it comes out finished.
   ========================================================================== */
const pit = new THREE.Group(); scene.add(pit);
const fireLight = new THREE.PointLight(0xff8030, 0, 14, 1.4); fireLight.position.set(.4, .8, 2.6); pit.add(fireLight);
const fireLight2 = new THREE.PointLight(0xff5a10, 0, 12, 1.4); fireLight2.position.set(-1, 2.5, -1.4); pit.add(fireLight2);
/* one tongue of flame: a narrow teardrop whose edges are eaten by rising
   noise, so it licks, splits and tears at the tip. White-yellow where it is
   hottest at the base, cooling through orange to a dull red at the ragged top */
const flameMat = new THREE.ShaderMaterial({
  // phones: one octave less of flame noise (the finest, barely visible at that size)
  defines: { OCT: matchMedia('(pointer: coarse)').matches ? 4 : 5 },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { time: { value: 0 }, amt: { value: 0 }, seed: { value: 0 }, life: { value: 1 } },
  vertexShader: `attribute float fs; varying vec2 vUv; varying float vFs; void main(){ vUv = uv; vFs = fs; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float time, amt, seed, life; varying vec2 vUv; varying float vFs;
    float h(vec2 p){ p = fract(p*vec2(.1031,.103)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<OCT;i++){ s+=a*n(p); p*=2.07; a*=.5; } return s; }
    void main(){
      vec2 uv = vUv; float y = uv.y, T = time + seed*13.;
      float sway = (n(vec2(T*1.1, seed*7.)) - .5)*.25*y*y;
      float x = uv.x - .5 - sway;
      float wdt = .46*(.5 + .5*smoothstep(0., .18, y))*pow(max(0., 1. - y), .5)*(.8 + .2*life);
      // flame-shaped noise: stretched upward, carried up fast and curled by a warp
      vec2 q = vec2(x*3.2 + seed, y*1.5 - T*2.1);
      vec2 w = vec2(fbm(q*1.1 + vec2(0., -T*.9)), fbm(q*1.1 + vec2(3.7, -T*1.2))) - .5;
      vec2 qw = q + w*vec2(1.7, .9)*(.4 + y);
      float turb = fbm(qw*vec2(1.6, 1.));
      float d = abs(x + w.x*.14*y)/max(wdt, 1e-3);
      float dens = (1. - d)*1.15 + (turb - .5)*2.5*(.35 + y*1.35) - y*y*(1.3 - life*.4) - .08;
      // thin bright folds of the burning sheet, licking upward and curling
      float r1 = 1. - abs(2.*n(qw*vec2(3.4, 1.3) + vec2(0., -T*1.6)) - 1.);
      float r2 = 1. - abs(2.*n(qw*vec2(6.5, 2.4) + vec2(5., -T*2.6)) - 1.);
      float fil = pow(1. - abs(2.*n(qw*vec2(1.6, .7) + vec2(2., -T*1.2)) - 1.), 5.)*.35;   // only the odd broad fold
      float body = smoothstep(.0, .6, dens);
      // the outline glows where the sheet turns edge-on, broken up so it never reads as a stroke
      float edge = exp(-pow((dens - .02)/.14, 2.))*smoothstep(.45, .85, n(qw*vec2(3., 1.6) + 9.));
      float inside = smoothstep(-.12, .25, dens);
      float f = (body*.95 + fil*inside*.6 + edge*.1)*smoothstep(0., .06, y)*smoothstep(.5, .28, abs(uv.x - .5))*smoothstep(1., .7, y);
      // colour by heat: pale gold core, amber body, red wisps at the tips
      float heat = clamp(dens*.9 - y*.3 + .1, 0., 1.);
      vec3 c = mix(vec3(.55,.06,.01), vec3(1.,.34,.05), smoothstep(.0, .3, heat));
      c = mix(c, vec3(1.,.6,.2), smoothstep(.3, .6, heat));
      c = mix(c, vec3(1.,.9,.68), smoothstep(.62, .95, heat));
      c += vec3(.1,.18,.6)*smoothstep(.14, 0., y)*(1. - d)*.7;          // blue at the roots
      f *= smoothstep(.6, 1.5, vFs);   // fade where the tongue points at the eye: foreshortened it would squash into streaks
      gl_FragColor = vec4(c*f*amt*.42, 1.);
    }`,
});
/* each tongue is a ribbon laid along a spiral round the pot (rebuilt every
   frame), so the flames twist up and round it instead of standing straight */
const FSEG = 60;
const flames = [];
for (let i = 0; i < 16; i++) {
  const a = i / 16 * TAU + rnd() * .3;
  const g = new THREE.BufferGeometry(), pos = new Float32Array((FSEG + 1) * 2 * 3), uv = new Float32Array((FSEG + 1) * 2 * 2), idx = [];
  for (let k = 0; k <= FSEG; k++) { uv[k * 4] = 0; uv[k * 4 + 1] = k / FSEG; uv[k * 4 + 2] = 1; uv[k * 4 + 3] = k / FSEG; if (k < FSEG) { const q = k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('fs', new THREE.BufferAttribute(new Float32Array((FSEG + 1) * 2).fill(1), 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, flameMat.clone()); m.frustumCulled = false;
  m.material.uniforms.seed.value = rnd() * 50;
  m.userData = { a, r: 1 + rnd() * .35, w: 1.2 + rnd() * .8, h: 1.6 + rnd() * 2.6, ph: rnd() * 9, sp: .7 + rnd() * .8, tw: 1.4 + rnd() * 1.4 };
  m.renderOrder = 3; m.visible = false; pit.add(m); flames.push(m);
}
/* shells of fire that wrap all the way round the pot: a tapered open tube
   whose surface is flame, in its own angle and height, so the pot is inside
   the fire from every side, not behind a few flat sprites */
const shellMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { time: { value: 0 }, amt: { value: 0 }, seed: { value: 0 }, gain: { value: 1 } },
  vertexShader: `varying vec2 vUv; varying float vF;
    void main(){ vUv = uv; vec4 wp = modelMatrix*vec4(position,1.); vec3 n = normalize(mat3(modelMatrix)*normal);
      vF = abs(dot(n, normalize(cameraPosition - wp.xyz)));
      gl_Position = projectionMatrix*viewMatrix*wp; }`,
  fragmentShader: `uniform float time, amt, seed, gain; varying vec2 vUv; varying float vF;
    float h(vec2 p){ p = fract(p*vec2(.1031,.103)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    // noise that wraps round the tube: x is periodic in 'per' cells
    float nw(vec2 p, float per){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); float i0=mod(i.x,per), i1=mod(i.x+1.,per);
      return mix(mix(h(vec2(i0,i.y)),h(vec2(i1,i.y)),f.x), mix(h(vec2(i0,i.y+1.)),h(vec2(i1,i.y+1.)),f.x), f.y); }
    float fbm(vec2 p, float per){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*nw(p, per); p*=2.; per*=2.; a*=.5; } return s; }
    void main(){
      float y = vUv.y;
      // a vortex: the fire twists as it climbs and the whole column turns
      float sx = fract(vUv.x + y*.55 + y*y*.25 + time*.11);
      vec2 q = vec2(sx*12., y*3.2 - time*2.6 + seed*7.);
      vec2 warp = vec2(fbm(q*.7 + vec2(0., -time*.6), 8.4), fbm(q*.7 + vec2(5.2, 1.3 - time*.8), 8.4));
      float f1 = fbm(q + warp*1.6, 12.);
      float f2 = fbm(vec2(sx*24., y*6. - time*4.1 + seed*3.) + warp, 24.);
      float reach = .25 + amt*.95;                                   // how high the fire climbs
      float body = smoothstep(reach, 0., y) * (.55 + .45*amt);
      float f = clamp((body*1.25 - (f1*.75 + f2*.4) + .18) * 3.2, 0., 1.); f *= f;
      f *= smoothstep(0., .06, y)*smoothstep(1., .72, y);              // fade out well before the open top edge: no line at the rim of the tube
      f *= mix(.35, 1., smoothstep(.0, .45, vF));                    // soft at the silhouette, no hard tube edge
      vec3 c = mix(vec3(.35,.02,0.), vec3(.95,.25,.02), smoothstep(.0,.35,f));
      c = mix(c, vec3(1.,.62,.18), smoothstep(.35,.75,f));
      c = mix(c, vec3(1.,.9,.65), smoothstep(.8,1.,f));
      gl_FragColor = vec4(c*f*gain*amt, 1.);
    }`,
});
const fireShells = [];
{
  const prof = []; for (let i = 0; i <= 16; i++) { const y = i / 16; prof.push(new THREE.Vector2(1 - .55 * Math.pow(y, 1.4), y)); }
  const geo = new THREE.LatheGeometry(prof, 96, 0, TAU);
  for (const [r, s, g] of [[1, 0, .42], [1.25, 3.7, .3], [.88, 8.1, .3]]) {
    const m = new THREE.Mesh(geo, shellMat.clone()); m.material.uniforms.seed.value = s; m.material.uniforms.gain.value = g;
    m.userData.r = r; m.visible = false; m.renderOrder = 3; pit.add(m); fireShells.push(m);
  }
}
/* a bed of coals glowing round the foot of the pot */
const coalMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { time: { value: 0 }, amt: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float time, amt; varying vec2 vUv;
    float h(vec2 p){ p = fract(p*vec2(.1031,.103)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    void main(){ vec2 c = vUv - .5; float r = length(c)*2.;
      float k = n(vUv*7. + time*.25)*.65 + n(vUv*16. - time*.5)*.35;
      float ring = smoothstep(1., .5, r) * smoothstep(.25, .5, r);
      float f = ring * (.35 + .65*smoothstep(.2, .9, k)) * amt * .7;
      gl_FragColor = vec4(mix(vec3(.6,.06,0.), vec3(1.,.55,.15), k) * f * 1.4, 1.); }`,
});
const coals = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), coalMat); coals.position.y = .02; coals.visible = false; coals.renderOrder = 2; pit.add(coals);
const smokeMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { time: { value: 0 } },
  vertexShader: `attribute float life; attribute float seed; varying float vL; varying float vS; varying vec2 vUv;
    void main(){ vUv = uv; vL = life; vS = seed; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float time; varying float vL; varying float vS; varying vec2 vUv;
    float h(vec2 p){ p = fract(p*vec2(.1031,.103)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    void main(){ vec2 c = vUv - .5; float d = length(c);
      float k = n(vUv*4. + vS*20. + time*.3)*.6 + n(vUv*9. - vS*7.)*.4;
      float a = smoothstep(.5, .1, d + (k - .5)*.35) * sin(vL*3.14159) * .2;
      gl_FragColor = vec4(vec3(.52,.48,.45)*(.8+k*.4), a); }`,
});
const SMOKE = 22;
const smoke = new THREE.Group(); pit.add(smoke);
const smokeP = [];
for (let i = 0; i < SMOKE; i++) {
  const g = new THREE.PlaneGeometry(1, 1);
  g.setAttribute('life', new THREE.BufferAttribute(new Float32Array(4), 1)); g.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(4).fill(rnd()), 1));
  const m = new THREE.Mesh(g, smokeMat); m.visible = false; m.renderOrder = 4; smoke.add(m); smokeP.push({ m, t: 0, life: 0, x: 0, z: 0, vy: 0, s: 1 });
}
/* =============================================================================
   MATERIALS — clay bodies and glazes (colours in sRGB)
   raw: how the unfired glaze looks (chalky); thin / thick: fired colour where
   the glaze breaks thin over edges and where it pools deep; vari: the colour
   its streaks and variegation run to.
   ========================================================================== */
const CLAYS = [
  { id: 'stoneware', wet: '#968a80', dry: '#c6bdb1', bisque: '#dbd3c8', fired: '#d3b99c', flash: '#b98c62', speck: 0, speckCol: '#6a5241' },
].map(c => ({ ...c, wetC: hx(c.wet), dryC: hx(c.dry), bisqueC: hx(c.bisque), firedC: hx(c.fired), flashC: hx(c.flash), speckC: hx(c.speckCol) }));

const GLAZES = [
  { id: 'Milk White', name: 'Milk', raw: '#f1eee7', thin: '#c9a77c', thick: '#f3efe6', vari: '#d9d3cb', varAmt: .3, opacity: .85, rough: .2, gloss: .8, flow: .55, depth: .7 },
  { id: 'Celadon', name: 'Celadon', raw: '#d0d5c9', thin: '#c9d8bd', thick: '#6f9e86', vari: '#4f8571', varAmt: .3, opacity: .3, rough: .05, gloss: 1, flow: .95, depth: 1 },
  { id: 'Moss', name: 'Moss', raw: '#c9c9a6', thin: '#b69a4a', thick: '#5d6a24', vari: '#8a9a3a', varAmt: .55, opacity: .7, rough: .08, gloss: .95, flow: .9, depth: .9, speck: 1 },
  { id: 'Sky Blue', name: 'Sky', raw: '#c9d8e8', thin: '#8ea3b3', thick: '#5d93c8', vari: '#a9cde8', varAmt: .55, opacity: .72, rough: .08, gloss: .95, flow: 1.25, depth: 1 },
  { id: 'Indigo Float', name: 'Indigo', raw: '#bdb9c2', thin: '#5f6a7a', thick: '#1f4a86', vari: '#5f9fd0', varAmt: .7, opacity: .72, rough: .06, gloss: 1, flow: 1.3, depth: .9, crystal: .6, crystalC: '#8fc3e6' },
  { id: 'Plum', name: 'Plum', raw: '#c9bccb', thin: '#9a7a8a', thick: '#4e2b5e', vari: '#8a5aa2', varAmt: .4, opacity: .85, rough: .05, gloss: 1, flow: 1, depth: .85 },
  { id: 'Honey Amber', name: 'Honey', raw: '#dccaa6', thin: '#e6b45a', thick: '#7c3f10', vari: '#3f7c72', varAmt: .55, opacity: .35, rough: .05, gloss: 1, flow: 1.15, depth: 1, crystal: 1, crystalC: '#f7d48a' },
  { id: 'Raspberry Pink', name: 'Pink', raw: '#e6c9d3', thin: '#e8a8bd', thick: '#b0245e', vari: '#d98cc0', varAmt: .6, opacity: .65, rough: .06, gloss: 1, flow: 1.1, depth: .9 },
  { id: 'Copper Red', name: 'Copper', raw: '#adbaad', thin: '#d6b2a0', thick: '#7a0e1c', vari: '#b5243a', varAmt: .4, opacity: .5, rough: .05, gloss: 1, flow: 1.25, depth: 1 },
  { id: 'Tenmoku', name: 'Tenmoku', raw: '#9b8270', thin: '#a8551c', thick: '#160c08', vari: '#6a3212', varAmt: .45, opacity: .9, rough: .05, gloss: 1, flow: .9, depth: .75 },
].map(g => {
  // unfired glaze reads as a chalky pastel of what it will become
  const thinC = hx(g.thin), thickC = hx(g.thick), variC = hx(g.vari), mid = mix3(mix3(thinC, thickC, .62), variC, .15);
  const l = .3 * mid[0] + .59 * mid[1] + .11 * mid[2], des = mix3(mid, [l, l, l], .12);
  const rawC = mix3(mix3(des, [.93, .91, .87], .3), hx(g.raw), .1);
  return { crystal: 0, speck: 0, crystalC: '#ffe0a0', ...g, rawC, thinC, thickC, variC, crystalCC: hx(g.crystalC || '#ffe0a0') };
});
const G = GLAZES.length;

/* =============================================================================
   THE POT — a surface of revolution.
   R[i]: outer radius at N evenly spaced heights from the foot to the rim
   H: height, T: wall thickness, F: floor thickness, depth: how far the
   opening goes down, open: how wide it has opened, dome: height of the top
   of the unopened lump.
   ========================================================================== */
const N = 72, RIM = 16, INNER = 64, FIL = 8, FLOORN = 10;
const P = 1 + N + RIM + INNER + FIL + FLOORN;
const K = 160;
const FOOT = .035, TMIN = .035;
const pot = { R: new Float32Array(N), H: 1.3, T: .45, F: .3, depth: 0, open: 0, dome: .6, wob: 1, irr: 1, V0: 0, lump: 0, rimWave: 1 };
const pr = new Float32Array(P), py = new Float32Array(P), pnr = new Float32Array(P), pny = new Float32Array(P), PV = new Float32Array(P);
const SEG = { outer0: 1, rim0: 1 + N, inner0: 1 + N + RIM, fil0: 1 + N + RIM + INNER, floor0: 1 + N + RIM + INNER + FIL };
{ // static v for each profile point: outer 1%–46%, rim to 54%, inner to 90%, fillet, floor
  let j = 0; PV[j++] = 0;
  for (let i = 0; i < N; i++) PV[j++] = .01 + .45 * i / (N - 1);
  for (let k = 0; k < RIM; k++) PV[j++] = .46 + .08 * (k + .5) / RIM;
  for (let m = 0; m < INNER; m++) PV[j++] = .54 + .36 * m / (INNER - 1);
  for (let k = 0; k < FIL; k++) PV[j++] = .90 + .04 * (k + .5) / FIL;
  for (let k = 0; k < FLOORN; k++) PV[j++] = .94 + .06 * (k + 1) / FLOORN;
}
const hOf = i => FOOT + i / (N - 1) * (pot.H - FOOT);
function Rat(y) { const f = clamp((y - FOOT) / (pot.H - FOOT), 0, 1) * (N - 1); const i = Math.min(N - 2, Math.floor(f)); return lerp(pot.R[i], pot.R[i + 1], f - i); }
const innerR = y => Math.max(Rat(y) - pot.T, 0) * pot.open;

function buildProfile() {
  const { R, H } = pot; let n = 0;
  const push = (r, y) => { pr[n] = r; py[n] = y; n++; };
  const depth = pot.depth, q = smooth(0, .2, depth / Math.max(H - pot.F, .01));
  push(R[0] * .93, 0);
  for (let i = 0; i < N; i++) push(R[i], hOf(i));
  const Rt = R[N - 1], Rit = innerR(H);
  const cx = lerp(0, (Rt + Rit) / 2, q), rx = lerp(Rt, (Rt - Rit) / 2, q);
  // an opened rim is compressed by the fingers: a flattish top with rounded
  // edges, sloping a little down toward the inside — not a round tube
  const ry = lerp(pot.dome, Math.min((Rt - Rit) / 2, .45) * .5, smooth(0, 1, q)), aEnd = Math.PI * (.5 + .5 * q);
  const ex2 = 2 / (2 + 1.6 * q), tilt = q * Math.min(.1, (Rt - Rit) * .22);
  const rimPt = a => { const c = Math.cos(a), s = Math.sin(a), cc = Math.sign(c) * Math.pow(Math.abs(c), ex2), ss = Math.pow(Math.abs(s), ex2); return [cx + rx * cc, H + ry * ss - tilt * (1 - cc) / 2]; };
  for (let k = 0; k < RIM; k++) { const [x, y] = rimPt(aEnd * (k + .5) / RIM); push(x, y); }
  const [ex, ey] = rimPt(aEnd);
  const floorY = H - depth;
  const rb = innerR(floorY + .16);
  const fr = Math.max(0, Math.min(.16, rb * .6, depth * .45));
  const corr = ex - innerR(ey);
  let rl = 0;
  for (let m = 0; m < INNER; m++) { const s = m / (INNER - 1), y = lerp(ey, floorY + fr, s); rl = innerR(y) + corr * (1 - s) * (1 - s); push(rl, y); }
  const fcx = rl - fr, fcy = floorY + fr;
  for (let k = 0; k < FIL; k++) { const a = Math.PI / 2 * (k + .5) / FIL; push(fcx + fr * Math.cos(a), fcy - fr * Math.sin(a)); }
  const x0 = Math.max(0, fcx);
  for (let k = 0; k < FLOORN; k++) { const s = (k + 1) / FLOORN; push(x0 * (1 - s), floorY); }
  for (let j = 0; j < P; j++) {
    const a = Math.max(j - 1, 0), b = Math.min(j + 1, P - 1);
    const tx = pr[b] - pr[a], ty = py[b] - py[a], l = Math.hypot(tx, ty);
    if (l < 1e-6) { pnr[j] = 0; pny[j] = 1; } else { pnr[j] = ty / l; pny[j] = -tx / l; }
  }
}

const potGeo = new THREE.BufferGeometry();
const VC = P * (K + 1);
const posA = new Float32Array(VC * 3), nrmA = new Float32Array(VC * 3), uvA = new Float32Array(VC * 2);
const SIN = new Float32Array(K + 1), COS = new Float32Array(K + 1), LUMP = new Float32Array(VC), RIMW = new Float32Array(K + 1);
for (let k = 0; k <= K; k++) {
  const t = k / K * TAU; SIN[k] = Math.sin(t); COS[k] = Math.cos(t);
  // the rim is never level: a slow wave plus little dips where fingers pulled it
  RIMW[k] = Math.sin(t * 2 + .7) * .45 + Math.sin(t * 3 + 2.1) * .25 + (fbm(COS[k] * 3 + 2, SIN[k] * 3, 4.2, 3) - .5) * 1.6;
}
{
  const idx = [];
  for (let j = 0; j < P; j++) for (let k = 0; k <= K; k++) {
    const v = j * (K + 1) + k; uvA[v * 2] = k / K; uvA[v * 2 + 1] = PV[j];
    LUMP[v] = (fbm(COS[k] * 1.4 + 9, SIN[k] * 1.4, PV[j] * 5, 3) - .5) * .32 + (fbm(COS[k] * 4, SIN[k] * 4 + 5, PV[j] * 12, 2) - .5) * .1;
    if (j < P - 1 && k < K) { const a = j * (K + 1) + k, b = a + 1, c = a + K + 2, d = a + K + 1; idx.push(a, b, d, c, d, b); }
  }
  potGeo.setIndex(idx);
  potGeo.setAttribute('position', new THREE.BufferAttribute(posA, 3).setUsage(THREE.DynamicDrawUsage));
  potGeo.setAttribute('normal', new THREE.BufferAttribute(nrmA, 3).setUsage(THREE.DynamicDrawUsage));
  potGeo.setAttribute('uv', new THREE.BufferAttribute(uvA, 2));
}
const RIMWT = new Float32Array(P);   // how much each profile point follows the rim wave
/* an uncentred lump: noise on a sphere round the lump's middle pushes the clay
   in and out in every direction (the top too), and it slumps a little to one
   side. Sampled by direction, so the top of the dome never tears */
const LT = 48, LP = 96, LUMPS = new Float32Array(LT * LP);
for (let t = 0; t < LT; t++) for (let q = 0; q < LP; q++) {
  const th = (t + .5) / LT * Math.PI, ph = q / LP * TAU, dx = Math.sin(th) * Math.sin(ph), dy = Math.cos(th), dz = Math.sin(th) * Math.cos(ph);
  LUMPS[t * LP + q] = (fbm(dx * 1.1 + 4, dy * 1.1, dz * 1.1 + 2, 2) - .5) * .42 + (fbm(dx * 2.6, dy * 2.6 + 7, dz * 2.6, 2) - .5) * .07;
}
function lumpAt(dx, dy, dz) {
  const th = Math.acos(clamp(dy, -1, 1)) / Math.PI * LT - .5, ph = ((Math.atan2(dx, dz) / TAU) % 1 + 1) % 1 * LP;
  const t0 = clamp(Math.floor(th), 0, LT - 1), t1 = Math.min(LT - 1, t0 + 1), ft = clamp(th - t0, 0, 1);
  const q0 = Math.floor(ph) % LP, q1 = (q0 + 1) % LP, fq = ph - Math.floor(ph);
  const a = LUMPS[t0 * LP + q0] * (1 - fq) + LUMPS[t0 * LP + q1] * fq, b = LUMPS[t1 * LP + q0] * (1 - fq) + LUMPS[t1 * LP + q1] * fq;
  return a * (1 - ft) + b * ft;
}
function updatePotGeometry() {
  buildProfile();
  const irr = pot.irr + .035, q = smooth(0, .25, pot.depth / Math.max(pot.H - pot.F, .01)), H = pot.H;
  for (let j = 0; j < P; j++) RIMWT[j] = (j >= SEG.rim0 && j < SEG.inner0 ? 1 : smooth(H - .35, H, py[j]) * (j < SEG.rim0 || j < SEG.inner0 + INNER * .3 ? 1 : 0)) * smooth(.5, 1, q);
  // the rim's wobble scales with its size and evens out as you work it
  const amp = (.03 + .015 * Math.min(1, H / 3)) * pot.rimWave * clamp(pot.R[N - 1] / 1.4, .35, 1);
  for (let j = 0; j < P; j++) {
    const r0 = pr[j], y = py[j], nr = pnr[j], ny = pny[j], wt = RIMWT[j] * amp;
    for (let k = 0; k <= K; k++) {
      const v = j * (K + 1) + k, o = v * 3;
      const r = r0 * (1 + irr * LUMP[v]);
      posA[o] = r * SIN[k]; posA[o + 1] = y + wt * RIMW[k]; posA[o + 2] = r * COS[k];
      if (pot.lump > .005) {
        const cy = H * .3, px = posA[o], py_ = posA[o + 1] - cy, pz = posA[o + 2], L = Math.hypot(px, py_, pz) || 1;
        const f = 1 + pot.lump * lumpAt(px / L, py_ / L, pz / L) * Math.min(1, (posA[o + 1] + .05) / .4) * (1 - .55 * Math.max(0, py_ / L));
        const hy = Math.max(0, posA[o + 1]) / H;
        posA[o] = px * f + pot.lump * .06 * hy * hy; posA[o + 1] = cy + py_ * f; posA[o + 2] = pz * f + pot.lump * .03 * hy;
      }
      nrmA[o] = nr * SIN[k]; nrmA[o + 1] = ny; nrmA[o + 2] = nr * COS[k];
    }
  }
  potGeo.computeVertexNormals();
  // weld the seam: average the normals where k = 0 meets k = K
  for (let j = 0; j < P; j++) { const a = j * (K + 1) * 3, b = (j * (K + 1) + K) * 3; for (let c = 0; c < 3; c++) { const m = (nrmA[a + c] + nrmA[b + c]) / 2; nrmA[a + c] = nrmA[b + c] = m; } }
  potGeo.attributes.position.needsUpdate = true; potGeo.attributes.normal.needsUpdate = true;
  potGeo.computeBoundingSphere();
  bottomDisc.scale.setScalar(pot.R[0] * .93);
}

/* volume of clay, and the wall thickness that conserves it */
function volume(T) {
  const dh = (pot.H - FOOT) / (N - 1); let v = 0;
  for (let i = 0; i < N; i++) { const r = pot.R[i]; let a = r * r; if (hOf(i) > pot.F) { const ri = Math.max(r - T, 0); a -= ri * ri; } v += a * dh; }
  return Math.PI * v;
}
function solveT() {
  let T = pot.T; const dh = (pot.H - FOOT) / (N - 1);
  for (let it = 0; it < 6; it++) {
    const V = volume(T); let dV = 0;
    for (let i = 0; i < N; i++) if (hOf(i) > pot.F) dV += 2 * Math.max(pot.R[i] - T, 0) * dh;
    dV *= Math.PI; if (dV < 1e-5) break;
    T = clamp(T - (V - pot.V0) / dV, .04, .9);
  }
  return T;
}

/* =============================================================================
   SURFACE GRID — clay and glaze live on a SW × SH grid over the pot's (u,v).
   ========================================================================== */
const SW = 384, SH = 256, CELLS = SW * SH;
const amt = new Float32Array(CELLS * G);     // glaze of each kind in each cell
const tot = new Float32Array(CELLS);         // total glaze
const mob = new Float32Array(CELLS);         // of which still liquid
const wetG = new Float32Array(CELLS);        // freshly applied sheen
const nBlot = new Float32Array(CELLS), nStreak = new Float32Array(CELLS), nStreak2 = new Float32Array(CELLS), nFine = new Float32Array(CELLS), speckF = new Float32Array(CELLS), crystF = new Float32Array(CELLS);
const featherF = new Float32Array(CELLS), ridgeBase = new Float32Array(CELLS), ridgeAmp = new Float32Array(SH), smoothRow = new Float32Array(SH), latF = new Int8Array(CELLS);
const rowR = new Float32Array(SH), rowY = new Float32Array(SH), rowDs = new Float32Array(SH), rowGv = new Float32Array(SH);
const rowWax = new Uint8Array(SH), rowStop = new Uint8Array(SH);
let speckSeed = 0;
{
  const r = mulberry(99);
  let phase = 0; const rph = new Float32Array(SH);
  for (let j = 0; j < SH; j++) { const v = (j + .5) / SH; phase += (v < .46 ? 1 / 3.2 : v < .54 ? 0 : v < .9 ? 1 / 3 : 1 / 2.6) * (.7 + .6 * vnoise(j * .13, 3, 7)); rph[j] = phase; }
  for (let j = 0; j < SH; j++) {
    const v = (j + .5) / SH;
    for (let i = 0; i < SW; i++) {
      const c = j * SW + i, a = i / SW * TAU, cx = Math.cos(a), sy = Math.sin(a);
      nBlot[c] = fbm(cx * 1.6 + 3, sy * 1.6, v * 7, 4);
      nStreak[c] = fbm(cx * 3 + 11, sy * 3, v * 11, 3);
      nStreak2[c] = fbm(cx * 6, sy * 6 + 4, v * 20 + 9, 2);
      nFine[c] = r();
      const sp = r(); speckF[c] = sp > .994 ? 1 : sp > .988 ? .5 : 0;
      crystF[c] = Math.pow(smooth(.62, .8, fbm(cx * 14, sy * 14, v * 60 + 3, 2)), 2);
      ridgeBase[c] = (Math.sin(TAU * rph[j] + a + (nBlot[c] - .5) * 1.6) * .65 + Math.sin(TAU * rph[j] * .31 - a + 1.3) * .5)   /* whole turns only round the pot: a half-turn here left a seam */ * (.45 + .9 * fbm(cx * 2.5 + 7, sy * 2.5, v * 9, 2));
      featherF[c] = fbm(cx * 9 + 1, sy * 9, v * 30, 3) * .7 + fbm(cx * 4, sy * 4 + 3, v * 13, 2) * .3;
      const l = fbm(cx * 30, sy * 30, v * 4, 2); latF[c] = l > .62 ? 1 : l < .38 ? -1 : 0;
    }
    ridgeAmp[j] = .35 + .3 * vnoise(j * .05, 8, 1);
  }
}
/* the painted design: colour + coverage, and a softened copy for after the firing */
const decoC = new Float32Array(CELLS * 3), decoA = new Float32Array(CELLS), decoS = new Float32Array(CELLS * 4);
let decoOn = false;
const colData = new Uint8Array(CELLS * 4), surfData = new Uint8Array(CELLS * 4), coatData = new Uint8Array(CELLS * 4);
const mkTex = (d, srgb) => { const t = new THREE.DataTexture(d, SW, SH, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
const colTex = mkTex(colData, true), surfTex = mkTex(surfData, false), coatTex = mkTex(coatData, false);

const potMat = new THREE.MeshPhysicalMaterial({
  map: colTex, roughnessMap: surfTex, bumpMap: surfTex, bumpScale: 2.2, clearcoatMap: coatTex, clearcoatRoughnessMap: coatTex,
  roughness: 1, metalness: 0, clearcoat: 1, clearcoatRoughness: 1, envMapIntensity: 1, emissive: 0x000000,
});
/* clay grain: fine noise mixed into the bump and the colour, scaled by the
   grain amount in surfTex.b (raw clay is gritty, glaze covers it) */
/* wet throwing lines, far finer than the grid: long scratchy streaks round
   the pot where fingers and sponge dragged slip, each catching the light */
const wetU = { value: 1 }, hardU = { value: -1 };
potMat.onBeforeCompile = sh => {
  sh.uniforms.wetK = wetU; sh.uniforms.hardF = hardU;
  const noise = `
    float gHash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
    float gNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(gHash(i), gHash(i+vec2(1,0)), f.x), mix(gHash(i+vec2(0,1)), gHash(i+vec2(1,1)), f.x), f.y); }
    // the same noise, repeating every P cells along x. Everything drawn in the pot's uv space must
    // repeat round it (u = 0 and u = 1 are the same place), or the two ends meet as a seam
    float gNoiseP(vec2 p, float P){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      float a = mod(i.x, P), b = mod(i.x + 1., P);
      return mix(mix(gHash(vec2(a, i.y)), gHash(vec2(b, i.y)), f.x), mix(gHash(vec2(a, i.y + 1.)), gHash(vec2(b, i.y + 1.)), f.x), f.y); }
    float grainN(vec2 uv, float k){ float P = floor(1100.*k + .5), P2 = floor(P*2.3 + .5);
      return gNoiseP(vec2(uv.x*P, uv.y*760.*k), P)*.6 + gNoiseP(vec2(uv.x*P2 + 7., uv.y*1748.*k + 7.), P2)*.4; }
    uniform float wetK, hardF;
    // streaks: stretched noise, long round the pot (u) and very thin up it (v)
    float streakN(vec2 uv){ float a = gNoiseP(vec2(uv.x*22., uv.y*1400.), 22.), b = gNoiseP(vec2(uv.x*55. + 3., uv.y*2600.), 55.), c = gNoiseP(vec2(uv.x*9. + 7., uv.y*520.), 9.);
      return (a*.5 + b*.3 + c*.2); }
    float wetMask(vec2 uv){ return wetK * smoothstep(.46, .4, uv.y); }`;
  sh.fragmentShader = sh.fragmentShader
    .replace('vec2 dHdxy_fwd()', `${'float grainH(vec2 uv){ vec4 t = texture2D(bumpMap, uv); return t.x + (grainN(uv, 1.) - .5) * t.z * .035 + (streakN(uv) - .5) * .04 * wetMask(uv) * min(1., t.z * 3.); }'}
vec2 dHdxy_fwd()`)
    .replace(/texture2D\( bumpMap, (vBumpMapUv[^)]*)\)\.x/g, 'grainH( $1 )')
    .replace('#include <common>', '#include <common>\n' + noise)
    .replace('#include <map_fragment>', '#include <map_fragment>\n\t{ float ga = texture2D(bumpMap, vMapUv).z; diffuseColor.rgb *= 1. + (grainN(vMapUv, .12) - .5) * .06 * ga; float sk = streakN(vMapUv); diffuseColor.rgb *= 1. + (sk - .5) * .1 * wetMask(vMapUv) * min(1., ga * 3.); \n  // iron specks like a speckled stoneware glaze: two sizes in loose clusters,\n  // each dark spot soft-edged with a warm halo where it bleeds into the glaze,\n  // the odd pale fleck, and fewer where the glaze pools thick\n  float spA = texture2D(bumpMap, vMapUv).a;\n  if (spA > .01) {\n    float cl = gNoiseP(vMapUv * vec2(26., 19.), 26.) * .7 + gNoiseP(vMapUv * vec2(70., 50.), 70.) * .3;\n    vec3 col = diffuseColor.rgb;\n    for (int L = 0; L < 2; L++) {\n      vec2 F = L == 0 ? vec2(260., 185.) : vec2(720., 510.);\n      float dens = L == 0 ? .035 : .07, rad = L == 0 ? .2 : .26;\n      vec2 sp = vMapUv * F, ip = floor(sp), fp = fract(sp);\n      float fade = clamp(1.5 - fwidth(sp.x) * 3., 0., 1.);\n      float h = gHash(ip + float(L) * 17.);\n      if (h > 1. - dens * (.2 + 1.8 * cl)) {\n        vec2 c = .25 + .5 * vec2(gHash(ip + 3.1), gHash(ip + 7.7));\n        float r = rad * (.45 + .9 * gHash(ip + 1.3));\n        float d = length((fp - c) * vec2(1., 1. + .3 * (gHash(ip + 5.5) - .5))) / r;\n        float dark = smoothstep(1., .45, d), halo = smoothstep(2.6, 1., d) * (1. - dark);\n        float pale = step(.88, gHash(ip + 9.2));\n        col = mix(col, col * vec3(.8, .68, .55), halo * .5 * spA * fade * (1. - pale));\n        col = mix(col, mix(vec3(.19, .11, .05), vec3(.9, .86, .78), pale), dark * spA * fade * mix(.95, .7, pale));\n      }\n    }\n    diffuseColor.rgb = col;\n  }\n  // frosty, frothy feathering where two glazes meet, fine enough to stay crisp\n  float fA = texture2D(clearcoatMap, vMapUv).a;\n  if (fA > .01) {\n    vec2 q = vMapUv * vec2(760., 540.);\n    float n = gNoiseP(q, 760.) * .45 + gNoiseP(vec2(vMapUv.x * 281. + 5., q.y * .37 + 5.), 281.) * .35 + gNoiseP(vMapUv * vec2(160., 110.), 160.) * .2;\n    float fade = clamp(1.6 - fwidth(q.x) * 1.2, 0., 1.);\n    float froth = mix(.4, smoothstep(.36, .8, n + (fA - .5) * .4), fade);\n    vec3 pale = mix(diffuseColor.rgb, vec3(.93, .91, .94), .55);\n    diffuseColor.rgb = mix(diffuseColor.rgb, pale, froth * fA * .75);\n  } }')
    // hardening: a warm glow band sweeps up the outside and the inside as the clay sets
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\t{ float hv = vMapUv.y < .5 ? vMapUv.y / .46 : (1. - vMapUv.y) / .46; hv += (gNoiseP(vec2(vMapUv.x*14., hv*6.), 14.) - .5) * .06; float gl = exp(-pow((hv - hardF) / .085, 2.)); totalEmissiveRadiance += vec3(1., .66, .38) * gl * 1.4 * step(-.5, hardF); }')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\t{ float sk = streakN(vMapUv); roughnessFactor = mix(roughnessFactor, roughnessFactor * (.55 + .9 * (1. - smoothstep(.45, .75, sk))), wetMask(vMapUv)); }');
};
const potMesh = new THREE.Mesh(potGeo, potMat); potMesh.castShadow = true; potMesh.receiveShadow = true; potMesh.frustumCulled = false;
wob.add(potMesh);
const bottomDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6b4a3a, roughness: .9 }));
bottomDisc.position.y = .001; wob.add(bottomDisc);

/* row geometry for the glaze fluid: radius, height, length and downhill
   direction of every grid row, read off the finished profile */
function computeRowGeom() {
  buildProfile(); let a = 0;
  for (let j = 0; j < SH; j++) {
    const v = (j + .5) / SH;
    while (a < P - 2 && PV[a + 1] < v) a++;
    const dv = Math.max(PV[a + 1] - PV[a], 1e-6), t = clamp((v - PV[a]) / dv, 0, 1);
    rowR[j] = lerp(pr[a], pr[a + 1], t); rowY[j] = lerp(py[a], py[a + 1], t);
    const dr = (pr[a + 1] - pr[a]) / dv, dy = (py[a + 1] - py[a]) / dv, l = Math.hypot(dr, dy);
    rowDs[j] = Math.max(l / SH, 1e-4); rowGv[j] = l > 1e-6 ? -dy / l : 0;
    rowWax[j] = v < .46 && rowY[j] < .012 ? 1 : 0;
    rowStop[j] = v < .46 && rowY[j] < .03 ? 1 : 0;
  }
}

/* ---------- glaze actions ---------- */
function depositCell(c, g, a, forceMobile = 0) {
  const j = (c / SW) | 0; if (rowWax[j]) return;
  amt[c * G + g] += a + forceMobile;
  const fixedNow = tot[c] - mob[c];
  tot[c] += a + forceMobile;
  const fx = Math.min(a, Math.max(0, 1.15 - fixedNow));
  mob[c] += a - fx + forceMobile; wetG[c] = 1; glazeLive = true;
}
function splat(u, v, rad, g, amount, mobileFrac = 0) {
  const jc = clamp(Math.round(v * SH - .5), 0, SH - 1);
  const j0 = v * SH - .5, span = Math.ceil(rad / rowDs[jc]) + 1;
  for (let j = Math.max(0, jc - span); j <= Math.min(SH - 1, jc + span); j++) {
    const dy = (j - j0) * rowDs[j]; if (Math.abs(dy) > rad) continue;
    const colW = TAU * Math.max(rowR[j], .02) / SW;
    const half = Math.min(SW / 2, Math.sqrt(rad * rad - dy * dy) / colW);
    const i0 = u * SW - .5;
    for (let i = Math.ceil(i0 - half); i <= Math.floor(i0 + half); i++) {
      const dx = (i - i0) * colW, w = Math.exp(-(dx * dx + dy * dy) / (rad * rad * .4));
      const c = j * SW + ((i % SW) + SW) % SW;
      const a = amount * w * (.7 + .6 * nFine[c]);
      depositCell(c, g, a * (1 - mobileFrac), a * mobileFrac);
    }
  }
}
/* a bubble popping on the pot leaves a playful splatter: a soft ring with a
   faint film inside, and little droplets flung out around it. It sets where it
   lands and never runs, however thick the glaze underneath already is */
function stain(c, g, a) {
  const j = (c / SW) | 0; if (rowWax[j]) return;
  amt[c * G + g] += a; tot[c] += a; wetG[c] = Math.max(wetG[c], .18); glazeLive = true;
}
function dab(u, v, rad, g, amount, ringy) {
  const jc = clamp(Math.round(v * SH - .5), 0, SH - 1), j0 = v * SH - .5, R2 = rad * (ringy ? 1.3 : 1.6), span = Math.ceil(R2 / rowDs[jc]) + 1;
  for (let j = Math.max(0, jc - span); j <= Math.min(SH - 1, jc + span); j++) {
    const dy = (j - j0) * rowDs[j]; if (Math.abs(dy) > R2) continue;
    const colW = TAU * Math.max(rowR[j], .02) / SW, half = Math.min(SW / 2, Math.sqrt(R2 * R2 - dy * dy) / colW), i0 = u * SW - .5;
    // never thinner than about one and a half cells, so it lands soft, not as broken pixels
    const sig = Math.max(.14, 1.5 * Math.max(colW, rowDs[j]) / rad);
    for (let i = Math.ceil(i0 - half); i <= Math.floor(i0 + half); i++) {
      const dx = (i - i0) * colW, d = Math.sqrt(dx * dx + dy * dy) / rad, c = j * SW + ((i % SW) + SW) % SW;
      const w = ringy ? Math.exp(-(((d - 1) / sig) ** 2)) * (.12 / sig + .2) + .16 * smooth(1.05, .8, d)
                      : smooth(1 + sig, 1 - sig, d);
      if (w > .02) stain(c, g, amount * w * (.8 + .4 * nBlot[c]));
    }
  }
}
function ring(u, v, rad, g, amount) {
  dab(u, v, rad, g, amount, true);
  const n = 6 + (rnd() * 6 | 0), a0 = rnd() * TAU;
  for (let k = 0; k < n; k++) {
    const a = a0 + k / n * TAU + (rnd() - .5) * .7, d = rad * (1.35 + rnd() * 1.1), rr0 = rad * (.08 + rnd() * .16);
    const j = clamp(Math.round(v * SH - .5), 0, SH - 1), colW = TAU * Math.max(rowR[j], .02);
    const du = Math.cos(a) * d / colW, dv = Math.sin(a) * d / (rowDs[j] * SH);
    if (v + dv > .02 && v + dv < .985 && (v < .46) === (v + dv < .46)) dab(u + du, v + dv, Math.max(rr0, 1.2 * rowDs[j]), g, amount * .9, false);
  }
}
function kiss(u, v, rad, g, amount) {
  dab(u, v, rad * .85, g, amount * .55, false);
  dab(u, v, rad, g, amount * .45, true);
}
function wipe(u, v, rad, k) {
  const jc = clamp(Math.round(v * SH - .5), 0, SH - 1), j0 = v * SH - .5, span = Math.ceil(rad / rowDs[jc]) + 1;
  for (let j = Math.max(0, jc - span); j <= Math.min(SH - 1, jc + span); j++) {
    const dy = (j - j0) * rowDs[j]; if (Math.abs(dy) > rad) continue;
    const colW = TAU * Math.max(rowR[j], .02) / SW, half = Math.min(SW / 2, Math.sqrt(rad * rad - dy * dy) / colW), i0 = u * SW - .5;
    for (let i = Math.ceil(i0 - half); i <= Math.floor(i0 + half); i++) {
      const c = j * SW + ((i % SW) + SW) % SW, f = 1 - k * Math.exp(-(((i - i0) * colW) ** 2) / (rad * rad * .5));
      for (let g = 0; g < G; g++) amt[c * G + g] *= f;
      tot[c] *= f; mob[c] *= f; wetG[c] = Math.max(wetG[c], .6);
    }
  }
}

/* ---------- the fluid: liquid glaze runs downhill, gathers into drips,
   leaves a little of itself behind as it goes and slowly sets ---------- */
let glazeLive = false;
const FLOW = GLAZES.map(g => g.flow);
function flowCell(c, tc, j, dt, K) {
  const m = mob[c]; if (m < .002) return;
  const t = tot[c], base = c * G; let fl = 0;
  for (let g = 0; g < G; g++) fl += amt[base + g] * FLOW[g];
  fl /= t;
  const rate = K * fl * Math.abs(rowGv[j]) * m * (.3 + m) * dt;
  const dm = Math.min(m * .9, rate); if (dm < 1e-5) return;
  const frac = dm / t, tb = tc * G;
  for (let g = 0; g < G; g++) { const x = amt[base + g] * frac; amt[base + g] -= x; amt[tb + g] += x; }
  tot[c] -= dm; mob[c] -= dm; tot[tc] += dm;
  mob[tc] += dm * (1 - (.05 + .05 * nFine[tc]) / (.4 + m)); wetG[tc] = Math.max(wetG[tc], wetG[c] * .98);
}
function target(j, i, tj) {
  // drift toward the heavier neighbour so streams gather into drips
  const row = j * SW, l = row + (i + SW - 1) % SW, r = row + (i + 1) % SW;
  let ti = i; const ml = mob[l], mr = mob[r], mc = mob[row + i];
  if (ml > mc * 1.25 && ml > mr) ti = i - 1; else if (mr > mc * 1.25) ti = i + 1; else ti = i + latF[row + i];
  return tj * SW + ((ti % SW) + SW) % SW;
}
function flowStep(dt, K = 26, setRate = .55) {
  let any = false;
  for (let j = 1; j < SH; j++) {                 // outer wall: downhill is toward v = 0
    if (rowGv[j] >= -.05 || rowStop[j]) continue;
    const tj = j - 1, row = j * SW;
    for (let i = 0; i < SW; i++) { const c = row + i; if (mob[c] > .002) { any = true; flowCell(c, target(j, i, tj), j, dt, K); } }
  }
  for (let j = SH - 2; j >= 0; j--) {            // inside: downhill is toward the floor
    if (rowGv[j] <= .05) continue;
    const tj = j + 1, row = j * SW;
    for (let i = 0; i < SW; i++) { const c = row + i; if (mob[c] > .002) { any = true; flowCell(c, target(j, i, tj), j, dt, K); } }
  }
  const k = Math.exp(-dt * setRate);
  for (let c = 0; c < CELLS; c++) { if (mob[c] > 0) { mob[c] *= k; if (mob[c] < .003) mob[c] = 0; } if (wetG[c] > 0) { any = true; wetG[c] -= dt * .22; if (wetG[c] < 0) wetG[c] = 0; } }
  return any;
}
/* molten glaze spreads sideways a little as well as down, so runs merge into
   soft curtains instead of thin stripes */
function spreadRows(k) {
  const tmp = new Float32Array(SW);
  for (let j = 0; j < SH; j++) {
    const row = j * SW;
    for (let g = 0; g < G; g++) {
      let any = false; for (let i = 0; i < SW; i++) { const a = amt[(row + i) * G + g]; tmp[i] = a; if (a > 0) any = true; }
      if (!any) continue;
      for (let i = 0; i < SW; i++) amt[(row + i) * G + g] = tmp[i] * (1 - 2 * k) + k * (tmp[(i + SW - 1) % SW] + tmp[(i + 1) % SW]);
    }
    for (const A of [tot, mob]) { for (let i = 0; i < SW; i++) tmp[i] = A[row + i]; for (let i = 0; i < SW; i++) A[row + i] = tmp[i] * (1 - 2 * k) + k * (tmp[(i + SW - 1) % SW] + tmp[(i + 1) % SW]); }
  }
}
/* in the fire: the thick parts melt and become liquid again */
function melt(dt, over) {
  for (let c = 0; c < CELLS; c++) {
    const t = tot[c]; if (t < .3) continue;
    const base = c * G; let fl = 0; for (let g = 0; g < G; g++) fl += amt[base + g] * FLOW[g]; fl /= t;
    const hold = lerp(.82, .5, over) / (.55 + .45 * fl);
    if (t > hold) mob[c] = Math.max(mob[c], (t - hold) * Math.min(1, dt * 3) * (.6 + .4 * fl));
  }
}

/* ---------- shading every cell ---------- */
const look = { wet: 1, bisque: 0, fired: 0, clay: CLAYS[0] };
let texDirty = true;
const _c = [0, 0, 0];
function compose() {
  const cl = look.clay, wet = look.wet, bis = look.bisque, fz = look.fired;
  const wc = cl.wetC, dc = cl.dryC, bc = cl.bisqueC, fc = cl.firedC, flc = cl.flashC, sc = cl.speckC;
  const dryness = 1 - wet;
  for (let j = 0; j < SH; j++) {
    const ra = ridgeAmp[j], v = (j + .5) / SH, outer = v < .46;
    for (let i = 0; i < SW; i++) {
      const c = j * SW + i, o = c * 4;
      const blot = nBlot[c] - .5, ridge = ridgeBase[c] * ra;
      // the clay body: wet → dry → bisque → fired
      let br = lerp(wc[0], dc[0], dryness), bg = lerp(wc[1], dc[1], dryness), bb = lerp(wc[2], dc[2], dryness);
      br = lerp(br, bc[0], bis); bg = lerp(bg, bc[1], bis); bb = lerp(bb, bc[2], bis);
      let fr = fc[0], fg = fc[1], fb = fc[2];
      const fl = smooth(.45, .75, nBlot[c] + (outer ? .08 : -.1)) * .65; fr = lerp(fr, flc[0], fl); fg = lerp(fg, flc[1], fl); fb = lerp(fb, flc[2], fl);
      br = lerp(br, fr, fz); bg = lerp(bg, fg, fz); bb = lerp(bb, fb, fz);
      // dry clay: chalky and even, a little paler on the ridges where it dried
      // first, a soft cloudy variation, darker low down where it stays damp longest
      const low = smooth(.3, 0, v) * (outer ? 1 : 0) * (1 - bis);
      const vary = 1 + blot * lerp(.16, .06, dryness) + ridge * .05 * dryness - low * .07 * dryness * (1 - fz);
      br *= vary; bg *= vary; bb *= vary;
      // wet slip collects, pale and creamy, in the grooves between the rings
      const slip = wet * (smooth(.1, -.6, ridge) * .18 + smooth(.55, .8, nStreak[c] * .6 + nBlot[c] * .4) * .35) * (1 - fz);
      br = lerp(br, br * 1.22 + .05, slip); bg = lerp(bg, bg * 1.2 + .045, slip); bb = lerp(bb, bb * 1.16 + .04, slip);
      let rough = lerp(.58, lerp(.97, .85, fz), dryness), coat = wet * (.22 + .2 * slip), ccr = .38, bump = .5 + ridge * (.16 - .04 * dryness), grain = lerp(.35, .22, dryness) * (1 - .3 * fz) * (1 - .85 * smoothRow[j]);
      let R = br, Gc = bg, B = bb, frostV = 0;
      const t = tot[c];
      if (t > .004) {
        const inv = 1 / t, base = c * G;
        // unfired: chalky pastel; fresh glaze glistens until it soaks in
        let rr0 = 0, rg0 = 0, rb0 = 0;
        for (let g = 0; g < G; g++) { const f = amt[base + g] * inv; if (f > .001) { const q = GLAZES[g].rawC; rr0 += f * q[0]; rg0 += f * q[1]; rb0 += f * q[2]; } }
        const cover = smooth(0, .3, t), w = wetG[c];
        const dk = 1 - .2 * w;
        let gr = lerp(R, rr0 * dk * (1 + blot * .05), cover), gg = lerp(Gc, rg0 * dk * (1 + blot * .05), cover), gb = lerp(B, rb0 * dk * (1 + blot * .05), cover);
        let grough = lerp(rough, lerp(.93, .3, w), cover), gcoat = lerp(coat, w * .85, cover), gccr = lerp(ccr, .12, cover);
        let gbump = .5 + ridge * .28 * (1 - cover * .4) + Math.min(t, 2) * .2, ggr = lerp(grain, .14, cover);
        if (fz > 0) {
          fired(c, t, inv, base, ridge, fr, fg, fb, sp, cl); frostV = _f.frost * fz;
          gr = lerp(gr, _c[0], fz); gg = lerp(gg, _c[1], fz); gb = lerp(gb, _c[2], fz);
          grough = lerp(grough, _f.rough, fz); gcoat = lerp(gcoat, _f.coat, fz); gccr = lerp(gccr, .1, fz);
          gbump = lerp(gbump, _f.bump, fz); ggr = lerp(ggr, .03, fz * cover);
        }
        R = gr; Gc = gg; B = gb; rough = grough; coat = gcoat; ccr = gccr; bump = gbump; grain = ggr;
      }
      if (decoOn) {
        // the painted design: chalky while raw, melted soft and rich after the fire
        const a0 = decoA[c], a1 = decoS[c * 4 + 3], a = lerp(a0, a1, fz);
        if (a > .004) {
          const q = c * 3, q4 = c * 4;
          let dr = lerp(decoC[q], decoS[q4], fz), dg = lerp(decoC[q + 1], decoS[q4 + 1], fz), db = lerp(decoC[q + 2], decoS[q4 + 2], fz);
          const l = .3 * dr + .59 * dg + .11 * db;
          const chalk = .28 * (1 - fz);
          dr = lerp(dr, l * .4 + .6, chalk); dg = lerp(dg, l * .4 + .58, chalk); db = lerp(db, l * .4 + .55, chalk);
          if (fz > 0) { const br2 = 1 + (nStreak[c] - .5) * .22 * fz + (featherF[c] - .5) * .18 * fz - ridge * .08 * fz; dr *= br2; dg *= br2; db *= br2; }
          const k = a * (1 - .15 * fz * smooth(.3, .9, featherF[c]));
          R = lerp(R, dr, k); Gc = lerp(Gc, dg, k); B = lerp(B, db, k);
          rough = lerp(rough, lerp(.9, Math.max(.12, rough), fz), k); grain = lerp(grain, .05, k * fz);
          coat = lerp(coat, Math.max(coat, fz * .7), k * fz);
        }
      }
      colData[o] = clamp(R, 0, 1) * 255; colData[o + 1] = clamp(Gc, 0, 1) * 255; colData[o + 2] = clamp(B, 0, 1) * 255; colData[o + 3] = 255;
      surfData[o] = clamp(bump, 0, 1) * 255; surfData[o + 1] = clamp(rough, 0, 1) * 255; surfData[o + 2] = clamp(grain, 0, 1) * 255; surfData[o + 3] = 255 * clamp(fz * smooth(.02, .3, tot[c]) * (1 - .65 * smooth(.8, 1.7, tot[c])), 0, 1);
      coatData[o] = clamp(coat, 0, 1) * 255; coatData[o + 1] = clamp(ccr, 0, 1) * 255; coatData[o + 3] = 255 * clamp(frostV, 0, 1);
    }
  }
  colTex.needsUpdate = surfTex.needsUpdate = coatTex.needsUpdate = true;
  texDirty = false;
}
/* fired glaze: thin where it breaks over ridges and rims, deep where it
   pools, streaked, crystalline, opalescent where two glazes overlap, and
   see-through to the clay where the glaze is transparent */
const _f = { rough: 0, coat: 0, bump: 0, frost: 0 };
function fired(c, t, inv, base, ridge, br, bg, bb, sp, cl) {
  const j = (c / SW) | 0, v = (j + .5) / SH;
  const rimB = smooth(.4, .455, v) * smooth(.59, .54, v);      // glaze thins as it breaks over the rim
  const te = t * (1 - .22 * ridge) * (1 - .5 * rimB);
  const fe = featherF[c];
  let r = 0, g = 0, b = 0, ro = 0, gl = 0, op = 0, cry = 0, maxf = 0;
  const st = nStreak[c], st2 = nStreak2[c];
  for (let k = 0; k < G; k++) {
    const f = amt[base + k] * inv; if (f < .002) continue;
    const z = GLAZES[k]; if (f > maxf) maxf = f;
    const d = smooth(.05, .95 * z.depth, te);
    let cr = lerp(z.thinC[0], z.thickC[0], d), cg = lerp(z.thinC[1], z.thickC[1], d), cb = lerp(z.thinC[2], z.thickC[2], d);
    const vv = smooth(.35, .8, st * .75 + fe * .45 - .08 + (st2 - .5) * .35) * z.varAmt * (.4 + .6 * d);
    cr = lerp(cr, z.variC[0], vv); cg = lerp(cg, z.variC[1], vv); cb = lerp(cb, z.variC[2], vv);
    // stippled mottling: the paler colour floats up through the deep one in fine spots
    const stip = smooth(.5, .7, fe * .8 + (st - .5) * .4 + (nBlot[c] - .5) * .3) * (.35 + .65 * z.varAmt) * smooth(.2, .8, d) * .7;
    cr = lerp(cr, z.variC[0] * 1.05, stip); cg = lerp(cg, z.variC[1] * 1.05, stip); cb = lerp(cb, z.variC[2] * 1.05, stip);
    r += f * cr; g += f * cg; b += f * cb; ro += f * z.rough; gl += f * z.gloss; op += f * z.opacity; cry += f * z.crystal;
  }
  const m = 1 - maxf;
  if (m > .1) {   // overlap: milky, opalescent streaks where glazes mingle
    const o = smooth(.1, .45, m) * (.35 + .9 * smooth(.35, .75, st2)) * .35;
    const lum = .3 * r + .59 * g + .11 * b;
    r = lerp(r, r * .45 + .5 * (.55 + lum * .6), o); g = lerp(g, g * .45 + .6 * (.55 + lum * .6), o); b = lerp(b, b * .45 + .78 * (.55 + lum * .6), o);
  }
  if (cry > 0) {
    let cr = 0, cg = 0, cb = 0; for (let k = 0; k < G; k++) { const f = amt[base + k] * inv * GLAZES[k].crystal; if (f > 0) { cr += f * GLAZES[k].crystalCC[0]; cg += f * GLAZES[k].crystalCC[1]; cb += f * GLAZES[k].crystalCC[2]; } }
    cr /= cry; cg /= cry; cb /= cry;
    const k = crystF[c] * cry * smooth(.4, 1, te) * .85; r = lerp(r, cr, k); g = lerp(g, cg, k); b = lerp(b, cb, k);
  }
  // fired glaze comes out of the kiln far more vivid than its chalky raw coat
  { const l = .3 * r + .59 * g + .11 * b, k = 1 + .22 * Math.min(1, gl / Math.max(maxf, .3)); r = clamp(l + (r - l) * k, 0, 1); g = clamp(l + (g - l) * k, 0, 1); b = clamp(l + (b - l) * k, 0, 1); }
  // where the glaze breaks thin on the rim it goes amber, like iron in the clay coming through
  if (rimB > 0) { const k = rimB * .7 * (1 - smooth(.6, 1.6, t)); r = lerp(r, .4, k); g = lerp(g, .24, k); b = lerp(b, .12, k); }
  // the throwing lines show through as darker breaks where the glaze runs thin over them
  { const k = smooth(.2, .65, ridge) * .28 * (1 - smooth(.8, 1.8, t)); r = lerp(r, r * .55 + .1, k); g = lerp(g, g * .5 + .06, k); b = lerp(b, b * .45 + .03, k); }
  // iron specks from the clay bleeding up through the glaze
  // transparency: thin or clear glaze takes the colour of the clay under it
  const bl = (.3 * br + .59 * bg + .11 * bb) / .8;
  const tr = 1 - op;
  r = lerp(r, r * br / Math.max(bl, .2) * .95, tr * .8); g = lerp(g, g * bg / Math.max(bl, .2) * .95, tr * .8); b = lerp(b, b * bb / Math.max(bl, .2) * .95, tr * .8);
  const cover = smooth(0, lerp(.7, .14, op), te);
  const pool = 1 - .22 * smooth(.9, 1.9, t) * tr;
  r = lerp(br, r * pool, cover); g = lerp(bg, g * pool, cover); b = lerp(bb, b * pool, cover);
  if (sp > 0 && cl.speck > .3) { const k = sp * .8 * (1 - .4 * op); r = lerp(r, cl.speckC[0] * .8, k); g = lerp(g, cl.speckC[1] * .7, k); b = lerp(b, cl.speckC[2] * .6, k); }
  _c[0] = r; _c[1] = g; _c[2] = b;
  // where one glaze meets another the boundary goes frosty: drawn fine in the shader
  // only along the edge where one layer stops over another: compare the mix of
  // glazes a few rows above and below
  let edge = 0;
  { const up = j + 4 < SH ? c + 4 * SW : c, dn = j - 4 >= 0 ? c - 4 * SW : c, tu = tot[up], td = tot[dn];
    if (tu > .02 && td > .02) for (let k = 0; k < G; k++) { const f = amt[base + k] * inv; edge += Math.abs(f - amt[up * G + k] / tu) + Math.abs(f - amt[dn * G + k] / td); }
    edge *= .5; }
  _f.frost = smooth(.12, .5, edge) * cover * (.55 + .45 * smooth(.3, .7, st2));
  _f.rough = lerp(.8, Math.max(ro, .14), cover); _f.coat = gl * cover; _f.bump = .5 + ridge * .28 * (1 - cover * .75) + Math.min(t, 2) * .16;
}
function clearGlaze() { amt.fill(0); tot.fill(0); mob.fill(0); wetG.fill(0); glazeLive = false; texDirty = true; }


/* ---------- putting a painted design onto the pot ----------
   wrap: the image is a band that goes all the way round (x = around, y = top→foot)
   panel: the image is placed once, on the side facing you (u0), at true scale */
const decoTA = new Float32Array(CELLS), decoOrd = new Float32Array(CELLS);
function setDesign(img, mode, u0) {
  const w = img.width, h = img.height, data = img.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const H = pot.H, top = H - .1, foot = .14, span = top - foot;
  let rmean = 0, n = 0; for (let j = 0; j < SH; j++) if ((j + .5) / SH < .46 && rowY[j] > foot && rowY[j] < top) { rmean += rowR[j]; n++; } rmean /= Math.max(n, 1);
  const panelH = span * .92, panelW = panelH * w / h;
  for (let j = 0; j < SH; j++) {
    const v = (j + .5) / SH, outer = v < .46, y = rowY[j];
    for (let i = 0; i < SW; i++) {
      const c = j * SW + i; decoTA[c] = 0;
      let du = (i + .5) / SW - u0; du -= Math.round(du);
      decoOrd[c] = Math.abs(du) * 2;
      if (!outer || y < foot - .04 || y > top + .04) continue;
      let px, py;
      if (mode === 'panel') {
        const x = du * TAU * rowR[j];
        px = (x / panelW + .5) * w; py = ((top - span * .04 - y) / panelH) * h;
        if (px < 0 || px >= w || py < 0 || py >= h) continue;
      } else {
        // a band: keep the painting at its own scale on fat and thin parts alike
        px = ((((i + .5) / SW - u0) % 1 + 1) % 1) * w * (rowR[j] / rmean) ** .35; px %= w;
        py = clamp((top - y) / span, 0, .999) * h;
      }
      const o = ((py | 0) * w + (px | 0)) * 4, a = data[o + 3] / 255;
      if (a < .01) continue;
      decoTA[c] = a * smooth(foot - .04, foot + .06, y) * smooth(top + .04, top - .04, y);
      decoC[c * 3] = srgbToLin(data[o]); decoC[c * 3 + 1] = srgbToLin(data[o + 1]); decoC[c * 3 + 2] = srgbToLin(data[o + 2]);
    }
  }
  // what it becomes in the fire: the colour bleeds a little and runs downhill
  const S2 = decoS; S2.fill(0);
  for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
    let r = 0, g = 0, b = 0, a = 0, wsum = 0;
    for (let dj = -2; dj <= 3; dj++) {
      const jj = clamp(j + dj, 0, SH - 1);
      for (let di = -2; di <= 2; di++) {
        const c = jj * SW + ((i + di) % SW + SW) % SW, wt = Math.exp(-(di * di) / 2.5 - (dj * dj) / (dj > 0 ? 5 : 2)) ;
        const al = decoTA[c] * wt; r += decoC[c * 3] * al; g += decoC[c * 3 + 1] * al; b += decoC[c * 3 + 2] * al; a += al; wsum += wt;
      }
    }
    const c = j * SW + i, q = c * 4;
    if (a > 1e-4) { S2[q] = r / a; S2[q + 1] = g / a; S2[q + 2] = b / a; }
    S2[q + 3] = Math.min(1, a / wsum * 1.05);
  }
  decoA.fill(0); decoOn = true; texDirty = true;
}
/* reveal the design as a brush sweep around the pot: k from 0 to 1 */
function revealDeco(k) {
  for (let c = 0; c < CELLS; c++) { const t = smooth(decoOrd[c] - .08, decoOrd[c], k * 1.08); decoA[c] = decoTA[c] * t; }
  texDirty = true;
}
function clearDeco() { decoA.fill(0); decoTA.fill(0); decoS.fill(0); decoOn = false; texDirty = true; }
function srgbToLin(x) { return x / 255; }   // the grid stores sRGB-encoded values like the rest of compose()

/* ---------- the shelf of finished work: pieces this wheel could make, thrown
   shapes dipped in the same glazes, with the same pooling, breaks, drips and
   mottling. The shelf is then photographed once from where you stand, softened
   and hazed to match the room photo, and shown as part of the backdrop; the
   real shelf stays behind it, invisible, to cast its shadow on the floor ---------- */
function shelfSkin(a, b, seed) {
  const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'), r = mulberry(seed), blur = 'filter' in x;
  const A = GLAZES[a], B = b != null ? GLAZES[b] : null;
  const rgba = (h, al) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${al})`; };
  const wrap = f => { for (const dx of [-W, 0, W]) f(dx); };
  x.fillStyle = CLAYS[0].fired; x.fillRect(0, 0, W, H);                  // toasted bare clay at the foot
  const dip = H * (.86 + r() * .06), ph = r() * 9;
  const edgeY = (xx, base, amp) => base + Math.sin(xx / W * TAU * 2 + ph) * amp + Math.sin(xx / W * TAU * 5 + ph * 2) * amp * .4;
  const fill = (top, bot, g, ampTop, ampBot) => {
    x.beginPath(); for (let xx = 0; xx <= W; xx += 8) x.lineTo(xx, edgeY(xx, top, ampTop));
    for (let xx = W; xx >= 0; xx -= 8) x.lineTo(xx, edgeY(xx, bot, ampBot)); x.closePath();
    const gr = x.createLinearGradient(0, top, 0, bot); gr.addColorStop(0, g.thin); gr.addColorStop(.15, g.vari); gr.addColorStop(.55, g.thick); gr.addColorStop(1, g.thick);
    x.fillStyle = gr; x.fill();
  };
  if (blur) x.filter = 'blur(1.5px)';
  fill(0, dip, A, 0, 3);
  // cloudy mottling, round blobs, never streaks
  if (blur) x.filter = 'blur(6px)';
  for (let k = 0; k < 40; k++) { const cx = r() * W, cy = r() * dip, rr0 = 6 + r() * 22, col = r() < .6 ? A.vari : A.thick, al = .1 + r() * .2; wrap(dx => { x.fillStyle = rgba(col, al); x.beginPath(); x.ellipse(cx + dx, cy, rr0 * 1.3, rr0, 0, 0, TAU); x.fill(); }); }
  if (A.speck) { x.filter = 'none'; for (let k = 0; k < 260; k++) { x.fillStyle = `rgba(60,40,25,${.3 + r() * .5})`; x.beginPath(); x.arc(r() * W, r() * dip, .35 + r() * .5, 0, TAU); x.fill(); } }
  if (B) {                                                              // a second glaze dipped over the top, with a few soft drips
    const low = H * (.3 + r() * .25);
    if (blur) x.filter = 'blur(2px)';
    fill(0, low, B, 0, 6);
    for (let k = 0; k < 7; k++) { const dx0 = r() * W, len = 10 + r() * 45, wdt = 4 + r() * 6, y0 = edgeY(dx0, low, 6) - 2;
      wrap(dx => { x.fillStyle = rgba(B.thick, .85); x.beginPath(); x.moveTo(dx0 + dx - wdt, y0); x.quadraticCurveTo(dx0 + dx - wdt * .8, y0 + len, dx0 + dx, y0 + len + wdt * .6); x.quadraticCurveTo(dx0 + dx + wdt * .8, y0 + len, dx0 + dx + wdt, y0); x.fill(); }); }
    if (blur) x.filter = 'blur(7px)';
    // where the two glazes mingle they go milky and pale
    const gr = x.createLinearGradient(0, low - 16, 0, low + 22); gr.addColorStop(0, 'rgba(225,228,235,0)'); gr.addColorStop(.5, 'rgba(225,228,235,.35)'); gr.addColorStop(1, 'rgba(225,228,235,0)');
    x.fillStyle = gr; x.fillRect(0, low - 16, W, 38);
  }
  // the glaze breaks thin and ambers over the rim
  if (blur) x.filter = 'blur(2px)';
  const rim = x.createLinearGradient(0, 0, 0, 10); rim.addColorStop(0, 'rgba(120,70,36,.75)'); rim.addColorStop(1, 'rgba(120,70,36,0)'); x.fillStyle = rim; x.fillRect(0, 0, W, 10);
  x.filter = 'none';
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const shelfCard = { done: false, mesh: null };
{
  const G_ = id => GLAZES.findIndex(g => g.id === id);
  const prof = {
    bowl: [[0, 0], [.32, 0], [.36, .05], [.62, .3], [.8, .56], [.84, .62]],
    cup: [[0, 0], [.34, 0], [.38, .06], [.4, .5], [.43, .95], [.45, 1.0]],
    vase: [[0, 0], [.32, 0], [.38, .08], [.56, .55], [.5, .95], [.28, 1.28], [.25, 1.45], [.3, 1.55]],
    jar: [[0, 0], [.4, 0], [.46, .1], [.62, .5], [.6, .85], [.45, 1.08], [.42, 1.18], [.46, 1.22]],
    tall: [[0, 0], [.3, 0], [.34, .06], [.38, .8], [.36, 1.5], [.4, 1.75], [.42, 1.8]],
  };
  // combinations like the finished pieces in the references
  const pieces = [
    ['jar', 'Tenmoku', 'Plum'], ['bowl', 'Indigo Float', null], ['cup', 'Celadon', null], ['vase', 'Sky Blue', null], ['cup', 'Tenmoku', 'Sky Blue'],
    ['bowl', 'Raspberry Pink', 'Sky Blue'], ['tall', 'Moss', null], ['jar', 'Indigo Float', 'Milk White'], ['cup', 'Tenmoku', 'Raspberry Pink'], ['bowl', 'Celadon', null],
    ['vase', 'Tenmoku', 'Indigo Float'], ['cup', 'Milk White', null], ['jar', 'Copper Red', null], ['tall', 'Sky Blue', 'Milk White'], ['bowl', 'Honey Amber', 'Moss'],
  ];
  const lv = shelfUnit.userData.levels, W = shelfUnit.userData.W, r = mulberry(123);
  let pi = 0;
  for (let s = 0; s < 3; s++) {
    let x = -W / 2 + .45;
    while (pi < pieces.length) {
      const [shape, ga, gb] = pieces[pi], pr = prof[shape], sc = .95 + r() * .3;
      const wdt = Math.max(...pr.map(p => p[0])) * sc;
      if (x + wdt * 2 > W / 2 - .3) break;
      const glossy = (GLAZES[G_(ga)].gloss ?? .9);
      const m = new THREE.Mesh(new THREE.LatheGeometry(pr.map(([a, b]) => new THREE.Vector2(a, b)), 64),
        new THREE.MeshPhysicalMaterial({ map: shelfSkin(G_(ga), gb ? G_(gb) : null, 200 + pi * 7), roughness: lerp(.6, .12, glossy), clearcoat: glossy, clearcoatRoughness: .2, side: THREE.DoubleSide }));
      m.scale.setScalar(sc); m.position.set(x + wdt, lv[s] + .08, (r() - .5) * .3); m.rotation.y = r() * TAU; m.castShadow = true; m.receiveShadow = true; shelfUnit.add(m);
      x += wdt * 2 + .3 + r() * .45; pi++;
    }
  }
}
function bakeShelf() {
  if (shelfCard.done || !scene.environment || !roomSky) return;
  shelfCard.done = true;
  const S = 1024, mk = () => new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType });
  const rtA = mk(), rtB = mk();
  const centre = shelfUnit.localToWorld(new THREE.Vector3(0, 4.1, 0));
  const eye = new THREE.Vector3(0, 5.2, 9.5), d = eye.distanceTo(centre), half = 6.4;
  const cam = new THREE.PerspectiveCamera(2 * Math.atan(half / d) * 180 / Math.PI, 1, .5, 100);
  cam.position.copy(eye); cam.lookAt(centre); cam.updateMatrixWorld();
  // photograph the shelf alone, lit by the room
  const vis = []; scene.traverse(o => { if (o.isMesh || o.isPoints || o.isSprite || o.isLine) { vis.push([o, o.visible]); o.visible = false; } });
  shelfUnit.traverse(o => { if (o.isMesh) o.visible = true; });
  const bg = scene.background, fog = scene.fog; scene.background = null; scene.fog = null;
  const prevRT = renderer.getRenderTarget(), cc = new THREE.Color(); renderer.getClearColor(cc); const ca = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rtA); renderer.clear(); renderer.render(scene, cam);
  scene.background = bg; scene.fog = fog; for (const [o, v] of vis) o.visible = v;
  // soften it like the photo (premultiplied, so the edges blur too) and lift it into the room's haze
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { src: { value: null }, dir: { value: new THREE.Vector2() }, haze: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D src; uniform vec2 dir; uniform float haze; varying vec2 vUv;
      void main(){ vec4 s = vec4(0.); float wt = 0.;
        for (int i = -6; i <= 6; i++) { float w = exp(-float(i*i) / 12.); s += texture2D(src, vUv + dir * float(i)) * w; wt += w; }
        s /= wt;
        float l = dot(s.rgb, vec3(.3,.59,.11));
        s.rgb = mix(s.rgb, vec3(l) * vec3(1.02, 1., .97), .18 * haze);
        s.rgb = mix(s.rgb, vec3(.9, .88, .85) * s.a, .14 * haze);
        gl_FragColor = s; }`,
    depthTest: false, depthWrite: false,
  }));
  const qs = new THREE.Scene(); qs.add(quad); const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
  quad.material.uniforms.src.value = rtA.texture; quad.material.uniforms.dir.value.set(1.1 / S, 0); quad.material.uniforms.haze.value = 0;
  renderer.setRenderTarget(rtB); renderer.clear(); renderer.render(qs, oc);
  quad.material.uniforms.src.value = rtB.texture; quad.material.uniforms.dir.value.set(0, 1.1 / S); quad.material.uniforms.haze.value = 1;
  renderer.setRenderTarget(rtA); renderer.clear(); renderer.render(qs, oc);
  renderer.toneMapping = tm; renderer.setRenderTarget(prevRT); renderer.setClearColor(cc, ca);
  rtB.dispose(); quad.material.dispose();
  // the card: square to that viewpoint, filling exactly its view
  const card = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, 2 * half), new THREE.MeshBasicMaterial({ map: rtA.texture, transparent: true, premultipliedAlpha: true, depthWrite: false, fog: false }));
  card.position.copy(centre); card.quaternion.copy(cam.quaternion); card.renderOrder = 0; scene.add(card); shelfCard.mesh = card;
  // the real shelf now only casts its shadow
  shelfUnit.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.colorWrite = false; o.material.depthWrite = false; o.receiveShadow = false; } });
}
/* =============================================================================
   PARTICLES — slip flung off the wheel, water, glaze droplets, sparks
   ========================================================================== */
const PMAX = 600;
const parts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshPhysicalMaterial({ roughness: .25, clearcoat: 1, clearcoatRoughness: .1 }), PMAX);
parts.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PMAX * 3), 3);
parts.frustumCulled = false; parts.count = 0; scene.add(parts);
const plist = [];
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s3 = new THREE.Vector3(), _p3 = new THREE.Vector3(), _col = new THREE.Color();
function spawn(o) { if (plist.length >= PMAX) plist.shift(); o.life ??= 2; o.g ??= 1; o.col = _col.setRGB(...o.c, THREE.SRGBColorSpace).clone(); plist.push(o); }
function updateParticles(dt) {
  for (let i = plist.length - 1; i >= 0; i--) {
    const p = plist[i]; p.life -= dt;
    p.vy -= 9.8 * p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.floor !== undefined && p.y < p.floor) { if (p.onFloor) p.onFloor(p); plist.splice(i, 1); continue; }
    if (p.life <= 0) plist.splice(i, 1);
  }
  const n = plist.length;
  for (let i = 0; i < n; i++) {
    const p = plist[i], s = p.s * Math.min(1, p.life * 3);
    _p3.set(p.x, p.y, p.z); _s3.set(s, s * (p.stretch ? 1 + Math.min(2.5, Math.abs(p.vy) * .25) : 1), s);
    _m4.compose(_p3, _q, _s3); parts.setMatrixAt(i, _m4); parts.setColorAt(i, p.col);
  }
  parts.count = n; parts.instanceMatrix.needsUpdate = true; parts.instanceColor.needsUpdate = true;
}

/* glaze bubbles: blown from a wand, they drift onto the pot and pop, leaving
   a ring of glaze behind */
const BMAX = 60;
/* soap film: almost nothing in the middle, a bright rim of swirling thin-film
   colour, and the window and the lamp caught as small glints */
const bubbleMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { time: { value: 0 }, L1: { value: new THREE.Vector3(-6.5, 8, -13).normalize() }, L2: { value: new THREE.Vector3(5.5, 6.5, -5).normalize() } },
  vertexShader: `varying vec3 vN, vP, vC, vL; varying float vS;
    void main(){ mat4 m = modelMatrix * instanceMatrix; vec4 wp = m * vec4(position, 1.);
      vN = normalize(mat3(m) * normal); vP = wp.xyz; vL = position;
      vC = vec3(1.);
      #ifdef USE_INSTANCING_COLOR
      vC = instanceColor;
      #endif
      vS = float(gl_InstanceID) * 1.618;
      gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `uniform float time; uniform vec3 L1, L2; varying vec3 vN, vP, vC, vL; varying float vS;
    float h(vec3 p){ p = fract(p*.3183 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
      return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
                 mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
    void main(){
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
      float c = abs(dot(N, V)), f = 1. - c;
      // the film thins at the top and swirls as it drains
      float swirl = n(vL*2.2 + vec3(0., time*.35, vS)) + .5*n(vL*4.5 - vec3(time*.2, 0., vS));
      float th = f*1.6 + swirl*.9 - vL.y*.35 + time*.08 + vS;
      vec3 irid = .5 + .5*cos(6.2831*(th + vec3(0., .33, .67)));
      vec3 col = mix(vec3(1.), irid, .85) * mix(vec3(1.), vC, .25);
      vec3 R = reflect(-V, N);
      float g1 = pow(max(dot(R, L1), 0.), 90.) * 2.2 + pow(max(dot(R, L1), 0.), 12.) * .25;
      float g2 = pow(max(dot(R, L2), 0.), 140.) * 1.4;
      float a = .03 + pow(f, 2.6) * .8 + (g1 + g2) * .9;
      gl_FragColor = vec4(col * (.25 + pow(f, 1.5)) + vec3(1., .97, .92) * (g1 + g2), clamp(a, 0., 1.));
    }`,
});
const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 32, 24), bubbleMat, BMAX);
bubbles.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BMAX * 3), 3);
bubbles.frustumCulled = false; bubbles.count = 0; bubbles.renderOrder = 2; scene.add(bubbles);
const blist = [];
function updateBubbles(dt) {
  for (let i = blist.length - 1; i >= 0; i--) {
    const b = blist[i]; b.t += dt / b.dur; const k = clamp(b.t, 0, 1);
    // drifts in on a soft wobbly path, slows as it arrives, squishes and pops
    const e = ease.inOut(k);
    b.p.lerpVectors(b.from, b.to, e);
    const wig = Math.sin(k * Math.PI) * b.wob;
    b.p.addScaledVector(b.side, Math.sin(time * 2.6 + b.ph) * wig); b.p.y += Math.sin(k * Math.PI) * (b.arc ?? .35) + Math.sin(time * 3.3 + b.ph) * wig * .5;
    b.s = b.t < 0 ? 0 : b.r * (.3 + .7 * ease.out(Math.min(1, b.t * 3)));
    b.squish = smooth(.88, 1, k);
    if (b.t >= 1) { b.pop(); blist.splice(i, 1); }
  }
  for (let i = 0; i < blist.length; i++) {
    const b = blist[i], w = 1 + Math.sin(time * 5 + b.ph) * .06 + Math.sin(time * 11 + b.ph * 2) * .03, sq = 1 + (b.squish || 0) * .35;
    _s3.set(b.s * w * sq, b.s / w / sq, b.s * w * sq); _m4.compose(b.p, _q, _s3); bubbles.setMatrixAt(i, _m4); bubbles.setColorAt(i, b.col);
  }
  bubbleMat.uniforms.time.value = time;
  bubbles.count = blist.length; bubbles.instanceMatrix.needsUpdate = true; bubbles.instanceColor.needsUpdate = true;
}

/* =============================================================================
   STATE
   ========================================================================== */
let stage = 'none', stageT = 0, time = 0, frameN = 0;
let S = {};
let spin = 0, wheelV = 0, wheelTarget = 0, wheelLam = 1.6;
let geoDirty = true, sq = 0, sqv = 0, fogBase = .0035;
const rig = { ty: .4, dist: 15.5, yaw: -.38, pitch: .5, c: { ty: .4, dist: 15.5, yaw: -.38, pitch: .5 }, shake: 0, lam: 1.6 };
const input = { down: false, id: null, x: innerWidth / 2, y: innerHeight / 2, x0: 0, y0: 0, px: 0, py: 0 };
const tweens = [];
function tween(dur, fn, done, e = ease.inOut) { const tw = { t: 0, dur, fn, done, e }; tweens.push(tw); return tw; }
const wait = (sec, fn) => tween(sec, () => { }, fn);
function runTweens(dt) { for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.fn(tw.e(k), k); if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); } } }
const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch { } };

/* geometry helpers */
const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2(), _plane = new THREE.Plane(), _hit = new THREE.Vector3(), _n = new THREE.Vector3(), _right = new THREE.Vector3();
function camRight() { _n.set(camera.position.x, 0, camera.position.z).normalize(); _right.set(_n.z, 0, -_n.x); return _right; }
function potPlanePoint(cx, cy) {
  _ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); _ray.setFromCamera(_ndc, camera);
  camRight(); _plane.set(_n, 0);
  if (!_ray.ray.intersectPlane(_plane, _hit)) return null;
  return { x: _hit.dot(_right), y: _hit.y - wob.position.y };
}
function rayPot(cx, cy) {
  _ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); _ray.setFromCamera(_ndc, camera);
  const h = _ray.intersectObject(potMesh, false)[0];
  return h ? { u: h.uv.x, v: h.uv.y, point: h.point.clone(), normal: h.face ? h.face.normal.clone().transformDirection(potMesh.matrixWorld) : null } : null;
}
const _sp = new THREE.Vector3();
function sp(x, y) { camRight(); _sp.copy(_right).multiplyScalar(x); _sp.y = y + wob.position.y + spinner.position.y; _sp.project(camera); return { x: (_sp.x * .5 + .5) * innerWidth, y: (-_sp.y * .5 + .5) * innerHeight }; }
function fitDist(h, w) { const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2); return Math.max(h / (2 * t), w / (2 * t * camera.aspect)) * 1.12; }
function maxR() { let m = 0; for (let i = 0; i < N; i++) m = Math.max(m, pot.R[i]); return m; }
function frame(ty, h, w, pitch, yaw = 0, k = 1) { rig.ty = ty; lastFit = [h, w, k]; rig.dist = fitDist(h, w) * k; rig.pitch = pitch; rig.yaw = yaw; }
// the fit depends on the window's shape: refit the distance when it changes, so a rotated
// phone or a resized window never leaves the pot cropped by the old aspect
let lastFit = null;
addEventListener('resize', () => { if (lastFit) rig.dist = fitDist(lastFit[0], lastFit[1]) * lastFit[2]; });
/* the u on the pot's surface that currently faces the camera */
function frontU() { const yaw = Math.atan2(camera.position.x, camera.position.z); return (((yaw - spinner.rotation.y) / TAU) % 1 + 1) % 1; }

/* =============================================================================
   UI
   ========================================================================== */
const STEP_ICONS = [
  // throw: hands round a lump on the wheel
  '<path d="M7.5 16.5c0-4 2-7.5 4.5-7.5s4.5 3.5 4.5 7.5"/><path d="M4 18.5h16"/><path d="M5 13.5c-.6-1.8.2-3.6 1.8-4.3M19 13.5c.6-1.8-.2-3.6-1.8-4.3"/>',
  // glaze: a drop
  '<path d="M12 3.5c3.2 4.2 5.8 7.2 5.8 10.4a5.8 5.8 0 0 1-11.6 0c0-3.2 2.6-6.2 5.8-10.4z"/><path d="M9.3 14.5a2.8 2.8 0 0 0 2.2 2.6"/>',
  // fire: flame
  '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.4 3.6-8.3.4 1.6 1.4 2.7 2.4 3.2C11.9 6.6 13.4 4.2 15 3c-.3 2.6.6 4.4 2 6.4 1 1.4 1.5 3 1.5 4.9C18.5 18.2 15.9 21 12 21z"/>',
];
// three steps: shape, glaze, fire; the drying time-lapse is the way from shaping into glazing
const STAGE_STEP = { throw: 0, dry: 1, glaze: 1, fire: 2, done: 3 };
const stepsEl = $('#steps');
stepsEl.innerHTML = STEP_ICONS.map((s, i) => (i ? '<b></b>' : '') + `<i><svg viewBox="0 0 24 24">${s}</svg><svg class="ck" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M7.6 12.4l3 3 5.8-6.4"/></svg></i>`).join('');
/* a finished step turns into a filled seal with a check, and the line to the next one fills in */
function updateSteps() { const n = STAGE_STEP[stage] ?? 0; stepsEl.classList.toggle('dark', stage === 'fire'); [...stepsEl.querySelectorAll('i')].forEach((el, i) => { el.classList.toggle('done', i < n); el.classList.toggle('now', i === n); }); [...stepsEl.querySelectorAll('b')].forEach((el, i) => el.classList.toggle('done', i < n)); }
const show = (el, on) => el.classList.toggle('hide', !on);

const TOOLS = [
  // dip: a bucket of glaze
  { id: 'dip', icon: '<path d="M7 8.2a5 5 0 0 1 10 0"/><path d="M4.8 8.2h14.4"/><path d="M6 8.2l1.3 10.3a1.7 1.7 0 0 0 1.7 1.5h6a1.7 1.7 0 0 0 1.7-1.5L18 8.2"/><path d="M10 8.2v3.1a1 1 0 0 0 2 0V8.2"/>' },
  // brush: a pointed liner brush
  { id: 'brush', icon: '<path d="M19.5 3.5l1.2 1.2-7.4 8.2-2-2z"/><path d="M10.9 11.3c-2.6-.6-5 1-5 4 0 1.9-1.4 3.4-2 4 3 .6 6.6 0 8-2 1.2-1.7 1-3.8-1-6z"/>' },
  // bubbles
  { id: 'bubbles', icon: '<circle cx="9" cy="14" r="5"/><circle cx="17" cy="7.5" r="3"/><circle cx="18" cy="16" r="1.8"/><path d="M6.5 12.2a2.6 2.6 0 0 1 2-1.4"/>' },
];
const toolsEl = $('#tools'), jarsEl = $('#jars');
TOOLS.forEach(t => { const b = document.createElement('button'); b.className = 'tool'; b.dataset.id = t.id; b.setAttribute('aria-label', t.id); b.title = t.id; b.innerHTML = `<svg viewBox="0 0 24 24">${t.icon}</svg>`; b.onclick = () => { setTool(t.id); sfx.tok(); }; toolsEl.appendChild(b); });
/* each swatch is painted as a small fired test tile, glazed edge to edge:
   the glaze breaking thin at its wavy edge with a couple of soft drips, fine
   streaks where it ran down, gentle mottling, a deeper pool at the foot and a
   faint glossy highlight */
function tileImage(g, i) {
  const W = 78, H = 90, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), r = mulberry(70 + i * 13), blur = 'filter' in x;
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgba = (h, a) => `rgba(${hex(h).join(',')},${a})`;
  x.fillStyle = '#dccbb2'; x.fillRect(0, 0, W, H);
  // the glaze body, edge wavy with two soft drips
  const top = -6, drips = [];                                      // glaze fills the whole tile
  const edge = xx => { let y = top + Math.sin(xx * .19 + i) * 1.6 + Math.sin(xx * .07 + i * 2) * 2.2; for (const [dx, dl] of drips) y += dl * Math.exp(-(((xx - dx) / 3.4) ** 2)); return y; };
  const body = new Path2D(); body.moveTo(0, H); body.lineTo(0, edge(0)); for (let xx = 0; xx <= W; xx += 2) body.lineTo(xx, edge(xx)); body.lineTo(W, H); body.closePath();
  const gr = x.createLinearGradient(0, top, 0, H); gr.addColorStop(0, g.thin); gr.addColorStop(.16, g.vari); gr.addColorStop(.62, g.thick); gr.addColorStop(1, g.thick);
  if (blur) x.filter = 'blur(.6px)'; x.fillStyle = gr; x.fill(body);
  x.save(); x.clip(body);
  // fine run streaks, long and thin, slightly wavering
  if (blur) x.filter = 'blur(.9px)';
  for (let k = 0; k < 46; k++) {
    const sx = r() * W, sy = top + r() * H * .35, len = H * (.15 + r() * .55), light = r() < .5;
    x.strokeStyle = light ? rgba(g.vari, .1 + r() * .18) : rgba(g.thick, .12 + r() * .2); x.lineWidth = .8 + r() * 1.8;
    x.beginPath(); x.moveTo(sx, sy); x.bezierCurveTo(sx + (r() - .5) * 3, sy + len * .4, sx + (r() - .5) * 3, sy + len * .7, sx + (r() - .5) * 2, sy + len); x.stroke();
  }
  // gentle mottling
  if (blur) x.filter = 'blur(2px)';
  for (let k = 0; k < 18; k++) { const mx = r() * W, my = top + 10 + r() * (H - top - 10), mr = 3 + r() * 7; x.fillStyle = rgba(r() < .6 ? g.vari : g.thick, .1 + r() * .14); x.beginPath(); x.ellipse(mx, my, mr, mr * 1.4, 0, 0, TAU); x.fill(); }
  // pooled deeper at the foot
  x.filter = 'none';
  const pool = x.createLinearGradient(0, H * .7, 0, H); pool.addColorStop(0, rgba(g.thick, 0)); pool.addColorStop(1, 'rgba(20,10,5,.22)'); x.fillStyle = pool; x.fillRect(0, H * .7, W, H * .3);
  // a soft glossy highlight
  if (blur) x.filter = 'blur(3px)';
  const hl = x.createLinearGradient(0, 0, W, 0); hl.addColorStop(.12, 'rgba(255,255,255,0)'); hl.addColorStop(.24, 'rgba(255,255,255,.2)'); hl.addColorStop(.34, 'rgba(255,255,255,0)');
  x.fillStyle = hl; x.fillRect(0, top + 6, W, H);
  x.restore(); x.filter = 'none';
  return c.toDataURL();
}
GLAZES.forEach((g, i) => {
  const b = document.createElement('button'); b.className = 'jar'; b.setAttribute('aria-label', g.id); b.title = g.id;
  b.style.background = `url(${tileImage(g, i)}) center/cover`;
  b.onclick = () => { setGlaze(i); sfx.plip(.7 + i * .06); };
  jarsEl.appendChild(b);
});
const GS = { tool: 'dip', g: 3, active: false, last: null, dipY: null, sweep: null, spinning: false, used: {}, bubT: 0 };
function setTool(id) { GS.tool = id; [...toolsEl.children].forEach(b => b.classList.toggle('on', b.dataset.id === id)); }
function setGlaze(i) { GS.g = i; dipPrevMat.color.setRGB(...GLAZES[i].rawC, THREE.SRGBColorSpace); [...jarsEl.children].forEach((b, k) => b.classList.toggle('on', k === i)); dipLine.material.color.setRGB(...GLAZES[i].rawC, THREE.SRGBColorSpace); }
const nextBtn = $('#next');
nextBtn.onclick = () => { sfx.tok(); if (stage === 'throw') setStage('dry'); else if (stage === 'glaze') setStage('fire'); };
$('#sound').onclick = e => { sfx.init(); const on = sfx.toggle(); e.currentTarget.setAttribute('aria-pressed', on); };
$('#home').onclick = () => { sfx.tok(); newPot(); };
// placeholder until the gallery exists: marks the piece as entered and lets
// anything listening know (window 'clay:leaderboard')
$('#board').onclick = () => { const b = $('#board'); if (b.classList.contains('on')) return; b.classList.add('on'); sfx.chime?.(1); buzz(15); window.dispatchEvent(new CustomEvent('clay:leaderboard')); };
$('#photo').onclick = () => { sfx.tok(); S.download = true; };
const veil = $('#veil'), flash = $('#flash'), ghost = $('#ghost');
const setVeil = (o, s = 1.2) => { veil.style.transitionDuration = s + 's'; veil.style.opacity = o; };

/* words → a painted design, by whatever model is connected (ClayDesign).
   There is no text box on screen; call window.paintDesign('a swan') while
   glazing to paint one */
let designBusy = false;
async function paintDesign(text) {
  text = String(text || '').trim(); if (!text || designBusy || stage !== 'glaze') return false;
  designBusy = true;
  try {
    const { canvas: img, mode } = await ClayDesign.generate(text);
    if (stage !== 'glaze') return false;
    setDesign(img, mode, frontU()); GS.used.design = true; S.interacted = true;
    wheelTarget = .25; sfx.brush(.7); GS.revealing = true;
    tween(2.2, k => revealDeco(k), () => { sfx.brush(0); GS.revealing = false; wheelTarget = .9; }, ease.inOut);
    return true;
  } catch (err) { console.warn(err); return false; }
  finally { designBusy = false; }
}
window.paintDesign = paintDesign;

/* dip line */
/* while the ring is dragged, the band that will be dipped shows as raw glaze */
// the dip preview is the pot's own surface, puffed out a touch and cut off at
// the ring, so it covers every bump and wobble exactly as the glaze will
const dipClip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const dipPrevMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .75, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, clippingPlanes: [dipClip] });
dipPrevMat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed += objectNormal * .018;'); };
renderer.localClippingEnabled = true;
const dipPrev = new THREE.Mesh(potGeo, dipPrevMat); dipPrev.visible = false; dipPrev.renderOrder = 1; dipPrev.frustumCulled = false;
let dipPrevY = -1;
const _dw = new THREE.Vector3();
function updateDipPreview(y) {
  dipPrevY = y;
  dipPrev.updateWorldMatrix(true, false); _dw.set(0, y, 0).applyMatrix4(dipPrev.matrixWorld);
  dipClip.constant = -_dw.y;                                       // keep everything above the ring
}
const dipLine = new THREE.Mesh(new THREE.TorusGeometry(1, .025, 8, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false }));
dipLine.visible = false; scene.add(dipLine);
wob.add(dipPrev);

/* =============================================================================
   STAGES
   ========================================================================== */
const STUDIO_KEY = key.position.clone();
function setStage(s) {
  stage = s; stageT = 0; S = { interacted: false, idle: 0 };
  updateSteps();
  show($('#glazeUI'), s === 'glaze'); show($('#revealUI'), s === 'done');
  show(stepsEl, true);
  show(nextBtn, false);
  // the next button names where it goes: the next step's icon, then the arrow
  { const to = s === 'throw' ? STEP_ICONS[1] : s === 'glaze' ? STEP_ICONS[2] : null;
    nextBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12h13.5"/><path d="M13 6.5l5.5 5.5-5.5 5.5"/></svg>' + (to ? `<svg class="to" viewBox="0 0 24 24">${to}</svg>` : '');
    nextBtn.setAttribute('aria-label', s === 'throw' ? 'Next: glaze' : s === 'glaze' ? 'Next: fire' : 'Next'); }
  ENTER[s] && ENTER[s]();
}

function resetPot() {
  pot.T = .45; pot.F = .3; pot.depth = 0; pot.open = 0; pot.wob = 0; pot.irr = .2; pot.lump = 1; pot.rimWave = 1;
  moundProfile(0);
  for (let j = 0; j < SH; j++) ridgeAmp[j] = .08 + .1 * vnoise(j * .05, 8, 1); smoothRow.fill(0);
  clearGlaze(); clearDeco(); look.wet = 1; look.bisque = 0; look.fired = 0; look.clay = CLAYS[0];
  potMat.emissive.setRGB(0, 0, 0); wob.position.set(0, 0, 0); wob.rotation.set(0, 0, 0); wob.scale.set(1, 1, 1);
  spinner.rotation.set(0, 0, 0); spinner.position.set(0, 0, 0);
  bottomDisc.material.color.setRGB(...look.clay.wetC, THREE.SRGBColorSpace);
  potMesh.visible = true; bottomDisc.visible = true;
  geoDirty = true; texDirty = true;
}
function moundProfile(c) {
  const up = Math.max(c, 0);
  // a freshly slapped-down ball: low, wide and gently domed, a little
  // flared where it squashed onto the head; centring cones it up taller
  pot.H = 1.12 * (1 + 1.1 * up);
  const sc = 1 / Math.sqrt(1 + 1.1 * up);
  for (let i = 0; i < N; i++) { const h = i / (N - 1); pot.R[i] = 1.22 * sc * (1 - .06 * h * h) * (1 + .05 * Math.exp(-h * 9)); }
  pot.dome = .5 * sc;
}

function useStudio() {
  hardU.value = -1;
  if (shelfCard.mesh) shelfCard.mesh.material.color.setScalar(1);
  studio.visible = true; wheel.visible = true; embers.visible = false; for (const f of flames) f.visible = false; for (const sh of fireShells) sh.visible = false; coals.visible = false; for (const s of smokeP) { s.m.visible = false; s.life = 0; } fireLight.intensity = fireLight2.intensity = 0;
  scene.environmentIntensity = LIGHT.env; if (roomSky) roomSky.material.color.setScalar(1); scene.background.set(0xb9a994); scene.fog.color.set(0xc9bba8); fogBase = .0035;
  key.intensity = LIGHT.key; key.color.set(LIGHT.keyCol); key.position.copy(STUDIO_KEY); key.target.position.set(0, .6, 0);
  rim.intensity = LIGHT.rim; rim2.intensity = LIGHT.rim2; hemi.intensity = LIGHT.hemi; bounce.intensity = LIGHT.bounce; lampLight.intensity = 0; sun.intensity = LIGHT.sun; skyFill.intensity = LIGHT.sky; sunBeams[0].material.uniforms.k.value = 1;
  sfx.roar(0); sfx.squelch(0); sfx.brush(0);
  dust.visible = true; bloom.enabled = true; bloom.strength = BLOOM_BASE; grade.uniforms.heat.value = 0; grade.uniforms.warm.value = 0; renderer.toneMappingExposure = 1;
  potMat.emissive.setRGB(0, 0, 0);
}

const ENTER = {
  throw() {
    tweens.length = 0; useStudio(); resetPot(); paintHead(look.clay.wetC);
    wheelTarget = 7.5; S.phase = 'open'; S.k = 0; S.depthT = 0;
    S.R0 = Float32Array.from(pot.R); S.H0 = pot.H; S.dome0 = pot.dome;
    frame(1.1, 3.8, 6.2, .62, 0);
    updatePotGeometry(); compose();
  },
  dry() {
    // cut off with a wire, then a time-lapse: the window light swings across
    // the room, the pot dries pale and leather-hard, then bone-hard bisque
    wheelTarget = 0; sfx.zip(); buzz(20);
    const a0 = Math.atan2(STUDIO_KEY.z, STUDIO_KEY.x), r = Math.hypot(STUDIO_KEY.x, STUDIO_KEY.z);
    frame(pot.H * .5, pot.H + 2.2, maxR() * 2 + 3, .42, 0);
    wait(.4, () => {
      sfx.drySettle();
      tween(2.6, (k, raw) => {
        if (raw > .2 && rnd() < .08) sfx.tick();
        const day = Math.sin(raw * Math.PI);
        // the glow climbs from the foot to the rim and the clay sets behind it
        hardU.value = lerp(-.12, 1.15, smooth(.04, .9, raw));
        look.wet = 1 - smooth(.08, .8, raw); look.bisque = smooth(.45, .95, raw); texDirty = true;
        bloom.strength = BLOOM_BASE + .12 * Math.sin(Math.PI * smooth(.04, .95, raw));
        key.position.set(Math.cos(a0 + day * 1.5) * r, STUDIO_KEY.y - day * 3, Math.sin(a0 + day * 1.5) * r);
        key.intensity = LIGHT.key * (1 - .5 * day);
        key.color.setRGB(1, lerp(.96, .7, day), lerp(.92, .5, day));
        
        S.wind = 1 + day * 5;
      }, () => {
        key.position.copy(STUDIO_KEY); key.color.set(LIGHT.keyCol); key.intensity = LIGHT.key; hardU.value = -1; bloom.strength = BLOOM_BASE;
        bottomDisc.material.color.setRGB(...look.clay.bisqueC, THREE.SRGBColorSpace);
        setStage('glaze');
      }, k => k);
    });
  },
  glaze() {
    useStudio();
    wheelTarget = .9; wheelLam = .7; setTool(GS.tool); setGlaze(GS.g); GS.used = {}; GS.sweep = null;
    computeRowGeom();
    frame(pot.H * .5, pot.H + 1.6, maxR() * 2 + 2.4, .46, 0);
  },
  fire() {
    wheelTarget = 0; sfx.ignite(); sfx.roar(.2);
    for (const s of smokeP) { s.m.visible = false; s.life = 0; }
    embers.visible = true; bloom.enabled = true;
    frame(pot.H * .6, pot.H + 3.6, maxR() * 2 + 4, .34, 0);
    rig.yaw = -.25;
    S.ready = true; S.t = 0;
  },
  done() {
    $('#board').classList.remove('on', 'busy'); { const l = $('#board span'); if (l) l.textContent = 'Add to Shelf'; } SHF.shelvedPot = false;
    useStudio(); wheelTarget = 0; wheelV = 0;
    potMat.emissive.setRGB(0, 0, 0); sfx.roar(0);
    bottomDisc.material.color.setRGB(...look.clay.firedC, THREE.SRGBColorSpace);
    look.fired = 1; texDirty = true; compose();
    S.vel = 0;
    frame(pot.H * .5, pot.H + 2.2, maxR() * 2 + 3, .36, 0, 1);
    rig.yaw = -.2;
    sfx.swell();
  },
};

function newPot() {
  setVeil(1, .6);
  wait(.65, () => { setStage('throw'); setVeil(0, 1.2); });
}

/* ---------- per-stage updates ---------- */
const UPDATE = {
  throw(dt) {
    if (S.phase === 'open') openStep(dt); else shapeStep(dt);
    if (S.phase === 'shape') show(nextBtn, S.shaped && stageT > 1 && !input.down && !S.leaving);
  },
  dry(dt) { },
  glaze(dt) { glazeStep(dt); show(nextBtn, stageT > 2 && !GS.active && !designBusy && (Object.keys(GS.used).length > 0 || stageT > 8)); },
  fire(dt) { fireStep(dt); },
  done(dt) {
    if (input.down) { S.vel = (input.x - input.px) / Math.max(dt, .001) * .004; input.px = input.x; }
    else S.vel = damp(S.vel, .25, 1.2, dt);
    spin += S.vel * dt; spinner.rotation.y = spin; head.rotation.y = spin;
  },
};

/* ---------- opening: press into the top of the lump. The clay moulds from
   the shape it has, exactly as far as you press, with nothing automatic; let
   go once there's a hollow and you're shaping ---------- */
function openStep(dt) {
  const k0 = S.k;
  if (input.down) {
    const p = potPlanePoint(input.x, input.y);
    if (p && Math.abs(p.x) < pot.R[N - 1] + 1) { S.interacted = true; S.pressing = true; const top = S.H0 + S.dome0; S.depthT = Math.max(S.depthT, clamp((top - p.y) / (top - pot.F - .3), 0, 1)); }
  }
  S.k = damp(S.k, S.depthT, 10, dt);                              // follows the finger closely, never runs ahead
  applyOpen(S.k);
  const dk = S.k - k0;
  sfx.squelch(clamp(dk * 40, 0, 1), 400 + S.k * 500);
  if (!input.down && S.pressing) {
    S.pressing = false;
    if (S.k > .3) {                                                // a hollow: carry on shaping from exactly this shape
      sfx.squelch(0); buzz(15);
      pot.V0 = volume(pot.T); S.phase = 'shape'; S.mode = null; S.ridgeT = 0; S.interacted = false; stageT = 0;
      frame(pot.H * .5 + .1, pot.H + 1.6, maxR() * 2 + 1.8, .38, 0);
    }
  }
}
function applyOpen(k) {
  // the top flattens into a rim as the hollow goes in; the outside keeps its own
  // shape and its lumps, which only even out slowly as you press
  const f = smooth(0, .8, k);
  pot.dome = lerp(S.dome0, .28, f);
  pot.H = S.H0 + (S.dome0 - pot.dome) * .75;
  pot.T = lerp(.5, .44, k);
  pot.depth = clamp(k * 1.06, 0, 1) * (pot.H - pot.F);
  pot.open = smooth(0, .55, k);
  for (let i = 0; i < N; i++) pot.R[i] = S.R0[i] * (1 - .04 * f);
  pot.irr = lerp(.2, .13, f); pot.lump = 1 - .55 * f;
  geoDirty = true;
}

/* ---------- throwing: the silhouette follows your finger ---------- */
const prevR = new Float32Array(N);
function shapeStep(dt) {
  pot.irr = damp(pot.irr, .08, .3, dt);
  if (input.down && S.mode) pot.lump = damp(pot.lump, 0, 1.6, dt); else pot.lump = damp(pot.lump, 0, .15, dt);
  if (!input.down || !S.mode) { sfx.squelch(0); return; }
  const p = potPlanePoint(input.x, input.y); if (!p) return;
  prevR.set(pot.R); const prevH = pot.H, prevT = pot.T;
  S.held += dt; const decay = Math.max(0, 1 - S.held / .45);
  const ax = Math.abs(p.x);
  let fi;
  if (S.mode === 'rim') {
    const Ht = clamp(S.H0 + (p.y - S.y0), .9, 4.6);
    pot.H = damp(pot.H, Ht, 5, dt);
    // from inside, pressing back toward the middle builds the wall up on its
    // inner side: the outside stays put and the wall grows thicker
    S.thicken = 0;
    if (S.inside) { const d = ax - (S.ax ?? ax); if (d < 0) { S.off += d; S.thicken = -d; } }
    const rt = clamp(ax - S.off * (S.inside ? 1 : decay), pot.T + .1, 2.4);
    S.pull = rt - pot.R[N - 1];
    const k = 1 - Math.exp(-6 * dt);
    for (let i = 0; i < N; i++) { const w = Math.exp(-(((N - 1 - i) / (N * .17)) ** 2)); pot.R[i] += (rt - pot.R[i]) * w * k; }
    fi = N - 1;
  } else {
    const y = clamp(p.y, 0, pot.H);
    fi = (y - FOOT) / (pot.H - FOOT) * (N - 1);
    const rt = clamp(ax - S.off * decay, pot.T + .1, 2.4);
    S.pull = rt - pot.R[clamp(Math.round(fi), 0, N - 1)];
    const k = 1 - Math.exp(-7 * dt), sig = N * .11;
    for (let i = 0; i < N; i++) { const w = Math.exp(-(((i - fi) / sig) ** 2)); pot.R[i] += (rt - pot.R[i]) * w * k; }
  }
  const R = pot.R;
  for (let it = 0; it < 2; it++) for (let i = 1; i < N - 1; i++) R[i] += .12 * (R[i - 1] + R[i + 1] - 2 * R[i]);
  const maxd = (pot.H - FOOT) / (N - 1) * 2.4;
  for (let i = 1; i < N; i++) R[i] = clamp(R[i], R[i - 1] - maxd, R[i - 1] + maxd);
  for (let i = N - 2; i >= 0; i--) R[i] = clamp(R[i], R[i + 1] - maxd, R[i + 1] + maxd);
  R[0] = clamp(R[0], .55, 2.1);
  for (let i = 1; i < N; i++) R[i] = clamp(R[i], pot.T + .1, 2.4);
  // the wall's thickness only changes from inside the opening: pulling out
  // draws it thin, pressing back in toward the middle builds it up again.
  // Pushing in from outside, lifting or lowering the rim never change it
  let T = pot.T;
  if (S.mode === 'rim' && S.inside) {
    const out = Math.max(0, ax - (S.ax ?? ax));
    // about a second of steady pulling takes it to the thinnest; a quick pull goes a bit faster
    const drive = Math.min(1.6, out / Math.max(dt, .001) / .6 + Math.max(0, S.pull) * 2);
    if (drive > 0) T = TMIN + (T - TMIN) * Math.exp(-3.8 * drive * dt);
    if (S.thicken > 0) T = Math.min(T + S.thicken * .9, .5, pot.R[N - 1] - .12);
  }
  S.ax = ax;
  pot.T = Math.max(TMIN, T); pot.V0 = volume(pot.T);
  for (let i = 1; i < N; i++) if (R[i] < pot.T + .1) R[i] = pot.T + .1;
  pot.depth = pot.H - pot.F;
  let moved = Math.abs(pot.H - prevH) * 3; for (let i = 0; i < N; i++) moved += Math.abs(pot.R[i] - prevR[i]);
  if (moved > .004) S.shaped = true;
  sfx.squelch(clamp(.25 + moved * 6, 0, 1), 450 + clamp(moved * 3000, 0, 900));
  const side = p.x < 0 ? -1 : 1, ry = S.mode === 'rim' ? pot.H : clamp(p.y, .05, pot.H), rx = Rat(ry);
  // fingers leave throwing rings where they pass
  const vRow = (.01 + .45 * fi / (N - 1)) * SH;
  // pressing in or out leaves throwing rings; a light touch that barely moves
  // the clay smooths that band instead, like a rib or a sponge
  const press = clamp(Math.abs(S.pull) * 6 + moved * 8, 0, 1);
  if (S.mode === 'rim') {
    // working the rim trues it up; a light touch polishes it smooth
    pot.rimWave = damp(pot.rimWave, press > .35 ? .12 : 0, press > .35 ? 1.5 : 4, dt);
    for (let it = 0; it < 2; it++) for (let i = N - 12; i < N - 1; i++) R[i] += .25 * (R[i - 1] + R[i + 1] - 2 * R[i]);
  }
  for (let j = Math.max(0, Math.floor(vRow - 12)); j < Math.min(SH, vRow + 12); j++) {
    const w = Math.exp(-(((j - vRow) / 6) ** 2));
    if (press > .35) { ridgeAmp[j] = Math.min(1.1, ridgeAmp[j] + dt * .5 * w * press); smoothRow[j] = Math.max(0, smoothRow[j] - dt * .4 * w); }
    else { ridgeAmp[j] = Math.max(0, ridgeAmp[j] * (1 - dt * 2.6 * w)); smoothRow[j] = Math.min(1, smoothRow[j] + dt * 1.8 * w); }
  }
  S.ridgeT += dt; if (S.ridgeT > .12) { S.ridgeT = 0; texDirty = true; }
  geoDirty = true;
}
function shapeDown() {
  const p = potPlanePoint(input.x, input.y); if (!p) return;
  const ax = Math.abs(p.x), top = pot.H;
  S.mode = null; S.held = 0;
  if (p.y > top * .8 - .05 && p.y < top + 1.6 && ax < pot.R[N - 1] + 1.3) { S.mode = 'rim'; S.off = ax - pot.R[N - 1]; S.inside = ax < pot.R[N - 1] - pot.T * .5; S.ax = ax; }
  else if (p.y > -.9 && p.y < top && Math.abs(ax - Rat(clamp(p.y, 0, top))) < 1.3) { S.mode = 'wall'; S.off = ax - Rat(clamp(p.y, 0, top)); S.inside = false; }
  if (S.mode) { S.interacted = true; S.H0 = pot.H; S.y0 = p.y; }
}

/* ---------- glazing ---------- */
function glazeDown() {
  if (GS.tool === 'dip') { GS.used.dip = true; S.interacted = true; const p = potPlanePoint(input.x, input.y); if (p && !GS.sweep) { GS.dipY = clamp(p.y, .01, pot.H + .1); dipLine.visible = true; } return; }
  const h = rayPot(input.x, input.y);
  if (h) { GS.active = true; GS.last = h; GS.bubT = 0; GS.used[GS.tool] = true; S.interacted = true; if (GS.tool === 'bubbles') { GS.bubD = 0; GS.bx = input.x; GS.by = input.y; for (let i = 0; i < 5; i++) blowBubble(i * .04, 1.3); sfx.blow(); } }
  else GS.spinning = true;
}
function glazeUp() {
  if (GS.tool === 'dip' && GS.dipY != null && !GS.sweep) startDip(GS.dipY);
  GS.dipY = null; dipLine.visible = false; GS.active = false; GS.spinning = false; sfx.squelch(0);
}
/* the dip brush floods the pot from the line down (or, if you set the line
   high, the band above it), all the way round, the way a pot dipped into a
   bucket comes out with a slightly uneven edge that runs */
function startDip(y) {
  let jr = 0; while (jr < SH - 1 && (jr + .5) / SH < .46) jr++;
  let jl = 0; for (let j = 0; j < jr; j++) if (rowY[j] < y) jl = j;
  GS.sweep = { t: 0, jr, jl, g: GS.g, done: new Uint8Array(SH) };
  sfx.shloop(); buzz(15);
}
function coatRow(j, g, jl) {
  const v = (j + .5) / SH, outer = v < .46, nearLine = outer && j - jl < 5;
  for (let i = 0; i < SW; i++) {
    const c = j * SW + i;
    let a = .55 * (.88 + .24 * nBlot[c]), m = 0;
    if (nearLine) m = (.02 + .7 * Math.pow(nStreak2[c], 7) * 4) * (1 - (j - jl) / 5);
    if (v > .93) m += .25;
    depositCell(c, g, a, m);
  }
}
/* bubbles come out of the pointer: each one is blown along the ray under the
   cursor and lands just behind it, so a drag leaves a trail of little kisses */
function blowBubble(delay = 0, spread = 1) {
  const h = GS.last; if (!h || blist.length >= BMAX) return;
  const g = GS.g, col = new THREE.Color().setRGB(...mix3(GLAZES[g].rawC, [1, 1, 1], .35), THREE.SRGBColorSpace);
  const toCam = camera.position.clone().sub(h.point).normalize();
  const side = new THREE.Vector3().crossVectors(toCam, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(side, toCam);
  const r = rr(.035, .1);
  const to = h.point.clone().addScaledVector(side, rr(-.07, .07) * spread).addScaledVector(up, rr(-.07, .07) * spread).addScaledVector(toCam, r * .5);
  const from = h.point.clone().addScaledVector(toCam, h.point.distanceTo(camera.position) * rr(.28, .4)).addScaledVector(side, rr(-.04, .04)).addScaledVector(up, rr(-.04, .04));
  const b = { from, to, p: from.clone(), t: -delay, dur: rr(.38, .55), r, s: 0, ph: rnd() * 9, col, side, wob: rr(.02, .06), toCam, arc: .08 };
  b.pop = () => {
    // print where the bubble actually touched, even though the pot has turned
    _sp.copy(b.to).project(camera);
    const hh = rayPot((_sp.x * .5 + .5) * innerWidth, (-_sp.y * .5 + .5) * innerHeight);
    if (hh) { kiss(hh.u, clamp(hh.v, .02, .985), r * rr(.9, 1.2), g, rr(.16, .26)); texDirty = true; }
    sfx.pop(r * 8);
    for (let i = 0, n = 1 + (rnd() * 3 | 0); i < n; i++) { const a = rnd() * TAU, sp = rr(.2, .45); spawn({ x: b.to.x, y: b.to.y, z: b.to.z, vx: Math.cos(a) * sp + toCam.x * .3, vy: Math.sin(a) * sp * .6 + .25, vz: rr(-.15, .15) + toCam.z * .3, s: rr(.003, .007), c: GLAZES[g].rawC, g: .05, life: rr(.25, .4) }); }
  };
  blist.push(b);
}
function glazeStep(dt) {
  if (!GS.spinning && !designBusy && wheelTarget !== .25) wheelTarget = .9;
  if (GS.dipY != null && input.down) {
    const p = potPlanePoint(input.x, input.y); if (p) GS.dipY = clamp(p.y, .01, pot.H + .1);
    const r = Rat(Math.min(GS.dipY, pot.H)) * (1 + pot.irr * .3) + .1; dipLine.position.y = GS.dipY; dipLine.scale.set(r, 1, r);
    dipLine.material.opacity = .6 + .25 * Math.sin(time * 6);
    updateDipPreview(GS.dipY); dipPrev.visible = true; dipPrevMat.opacity = damp(dipPrevMat.opacity, .82, 12, dt);
  }
  if (dipPrev.visible && !(GS.dipY != null && input.down)) { dipPrevMat.opacity = damp(dipPrevMat.opacity, 0, 3.5, dt); if (dipPrevMat.opacity < .02) { dipPrev.visible = false; dipPrevY = -1; } }
  if (GS.sweep) {
    const sw = GS.sweep; sw.t += dt / .85; const s = ease.inOut(Math.min(1, sw.t));
    const jo = Math.round(lerp(sw.jr - 1, sw.jl, s)), ji = Math.round(lerp(sw.jr, SH - 1, s));
    for (let j = sw.jr - 1; j >= jo; j--) if (!sw.done[j]) { sw.done[j] = 1; coatRow(j, sw.g, sw.jl); }
    for (let j = sw.jr; j <= ji; j++) if (!sw.done[j]) { sw.done[j] = 1; coatRow(j, sw.g, sw.jl); }
    texDirty = true; if (sw.t >= 1) GS.sweep = null;
  }
  if (GS.spinning && input.down) { wheelV = clamp(wheelV + (input.x - input.px) * .02, -9, 9); input.px = input.x; }
  if (GS.active && input.down) {
    const h = rayPot(input.x, input.y), g = GS.g;
    if (GS.tool === 'brush' && h) {
      let du = h.u - GS.last.u; if (du > .5) du -= 1; if (du < -.5) du += 1;
      const dv = h.v - GS.last.v, steps = Math.min(12, 1 + Math.floor(Math.hypot(du * 6, dv * 4) * 40));
      for (let s = 1; s <= steps; s++) { const k = s / steps; splat((GS.last.u + du * k + 1) % 1, GS.last.v + dv * k, .09, g, (.9 * dt + .02) / steps * 3, 0); }
      sfx.brush(clamp(.3 + Math.hypot(du, dv) / Math.max(dt, .001) * .5, 0, 1));
    } else if (GS.tool === 'bubbles' && h) {
      GS.bubT += dt; GS.bubD = (GS.bubD || 0) + Math.hypot(input.x - (GS.bx ?? input.x), input.y - (GS.by ?? input.y));
      let n = 0; while (GS.bubD > 9 && n < 6) { GS.bubD -= 9; n++; }
      if (n) { GS.bubT = 0; GS.last = h; for (let i = 0; i < n; i++) blowBubble(i * .02, 1.7); if (rnd() < .3) sfx.blow(); }
      else if (GS.bubT > .2) { GS.bubT = 0; GS.last = h; blowBubble(0, 1.2); blowBubble(.08, 1.2); }
      GS.bx = input.x; GS.by = input.y;
    }
    if (h) GS.last = h;
  } else if (stage === 'glaze') { sfx.squelch(0); if (!GS.revealing) sfx.brush(0); }
  if (glazeLive) { glazeLive = flowStep(dt); if (frameN % 2 === 0) texDirty = true; }
}

/* ---------- colour of hot things ---------- */
const BB = [[0, [.2, .01, 0]], [.25, [.7, .06, .005]], [.48, [1, .22, .02]], [.72, [1, .36, .06]], [1, [1, .55, .16]]];
const _bb = new THREE.Color();
function blackbody(tc) {
  const t = clamp((tc - 500) / 900, 0, 1);
  for (let i = 1; i < BB.length; i++) if (t <= BB[i][0]) { const [a, ca] = BB[i - 1], [b, cb] = BB[i], k = (t - a) / (b - a); return _bb.setRGB(lerp(ca[0], cb[0], k), lerp(ca[1], cb[1], k), lerp(ca[2], cb[2], k)); }
  return _bb.setRGB(1, .55, .16);
}
/* ---------- the fire: the glazed pot is engulfed where it sits, then smoke ---------- */
const FIRE_T = 7.2;
function fireStep(dt) {
  if (!S.ready) return;
  S.t += dt; const t = S.t;
  const amt = smooth(.1, 1.3, t) * smooth(5.6, 4.4, t);          // the flames
  const glowK = smooth(1, 3.8, t) * smooth(6.6, 4.6, t);          // the pot glowing
  const R0 = maxR() + .35, H0 = pot.H + 2.6;
  for (const sh of fireShells) sh.visible = false;
  coalMat.uniforms.time.value = time; coalMat.uniforms.amt.value = smooth(0, .8, t) * smooth(6.8, 5, t);
  coals.scale.setScalar(R0 + .9); coals.visible = coalMat.uniforms.amt.value > .01;
  const fl = .75 + .25 * Math.sin(time * 13) * Math.sin(time * 7.3 + 1) + .1 * (rnd() - .5);
  fireLight.intensity = amt * 16 * fl; fireLight2.intensity = amt * 10 * (1.4 - fl * .5);
  fireLight.color.copy(blackbody(1100 + 150 * fl)); fireLight2.color.copy(blackbody(980));
  const cq = camera.quaternion;
  const toCam = new THREE.Vector3(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3();
  const camR = new THREE.Vector3(1, 0, 0).applyQuaternion(cq), camU = new THREE.Vector3(0, 1, 0).applyQuaternion(cq);
  const spinA = time * .9, mR = maxR();                           // the whole fire turns round the pot
  for (const f of flames) {
    // each tongue flares and dies on its own cycle, in waves running round the pot,
    // so there are always gaps where the pot shows through
    const u = f.userData;
    const wave = .5 + .5 * Math.sin(time * 1.7 * u.sp + u.a * 3 + u.ph);
    const life = Math.pow(wave, 1.6) * (.75 + .25 * Math.sin(time * 6.3 + u.ph * 3));
    // tongues are sized from the pot: most climb past the rim, whatever its height
    const hh = (pot.H * (.75 + .45 * life) + u.h * (.25 + .85 * life)) * amt;
    f.visible = amt > .01 && hh > .05; if (!f.visible) continue;
    const half = u.w * (.85 + .3 * life) * (.6 + .4 * amt) * .5 * (.65 + .35 * maxR());
    const pa = f.geometry.attributes.position.array, fa = f.geometry.attributes.fs.array;
    // cap the spiral so a tongue's sideways travel stays well under its height: on a wide,
    // squat pot an uncapped twist laid the flames nearly flat and they smeared into lines
    const tw = Math.min(u.tw * (.6 + .4 * life), .55 * hh / Math.max(.5, (mR + .18) * u.r));
    const pathAt = (sv, out) => {
      const y = sv * hh;
      const curl = smooth(pot.H * .8, pot.H + 1.6, y);              // above the rim the flames lean in over the mouth
      // a softened outline of the pot, so the path never kinks at the rim or the foot
      const yc = t => Rat(clamp(t, .02, pot.H));
      // hug an outer envelope (mostly the widest part), so a narrow waist never
      // bends the tongues sideways and smears them into streaks
      const rad = (lerp((yc(y - .35) + yc(y) * 2 + yc(y + .35)) * .25, mR, .75) + .18) * u.r * (1 - .55 * curl);
      // stay inside the splash pan: on a wide plate the tongues otherwise start beyond its wall,
      // and the wall slices every base off along one straight line. Soft limit, leaning out as
      // they rise past the lip, so the path never kinks
      const lim = 3.2 + 1.1 * Math.max(0, y - .05), sk = .3;
      const radC = .5 * (rad + lim - Math.sqrt((rad - lim) * (rad - lim) + sk * sk));   // smooth min
      const ang = u.a + spinA * u.sp * .5 + sv * tw
        + Math.sin(time * 3.1 * u.sp + sv * 5 + u.ph) * .12 * sv;       // flutter
      return out.set(Math.cos(ang) * radC, y, Math.sin(ang) * radC);
    };
    let plen = 0; pathAt(0, P1);
    for (let k = 1; k <= 12; k++) { pathAt(k / 12, P0); plen += P0.distanceTo(P1); P1.copy(P0); }
    for (let k = 0; k <= FSEG; k++) {
      const sv = k / FSEG;
      pathAt(sv, P0); pathAt(Math.min(1, sv + 1 / FSEG), P1);
      tan.subVectors(P1, P0); if (k === FSEG) { pathAt(sv - 1 / FSEG, P1); tan.subVectors(P0, P1); }
      // the width always lies along the screen's horizontal, so neighbouring cross-sections stay
      // parallel and can never cross into fans. Where the tongue runs sideways on screen (little
      // rise for its width) it would squash into horizontal streaks, so it fades out there
      tan.normalize();
      fa[k * 2] = fa[k * 2 + 1] = Math.abs(tan.dot(camU)) * plen / (2 * half);
      side.copy(camR).multiplyScalar(half);
      const o = k * 6; pa[o] = P0.x - side.x; pa[o + 1] = P0.y - side.y; pa[o + 2] = P0.z - side.z; pa[o + 3] = P0.x + side.x; pa[o + 4] = P0.y + side.y; pa[o + 5] = P0.z + side.z;
    }
    // soften the fade along the tongue so it never shows as a hard band
    for (let pass = 0; pass < 3; pass++) for (let k = 1; k < FSEG; k++) { const v = Math.min(fa[k * 2], (fa[k * 2 - 2] + fa[k * 2] * 2 + fa[k * 2 + 2]) * .25); fa[k * 2] = fa[k * 2 + 1] = v; }
    f.geometry.attributes.position.needsUpdate = true; f.geometry.attributes.fs.needsUpdate = true;
    f.position.set(0, 0, 0); f.quaternion.identity(); f.scale.set(1, 1, 1);
    const mu = f.material.uniforms; mu.time.value = time; mu.amt.value = amt * (.35 + .65 * life); mu.life.value = life;
  }
  // the glaze melts and runs while the pot is red hot
  look.fired = smooth(1.4, 4.2, t);
  if (t > 1.6 && t < 4.6) { if (frameN % 2 === 0) { melt(dt * 1.2, .15); spreadRows(.22); } flowStep(dt, 10, .4); }
  if (frameN % 3 === 0) texDirty = true;   // the melt changes slowly: ~20 redraws a second is plenty
  potMat.emissive.copy(blackbody(950 + 250 * glowK)).multiplyScalar(glowK * .55);
  embers.material.uniforms.heat.value = amt;
  // smoke as the flames die down
  if (t > 3.6 && t < 6.6 && rnd() < dt * (t < 4.4 ? 1 : 3)) {
    const s = smokeP.find(s => s.life <= 0), hot = t < 4.2;
    if (s) { s.t = 0; s.life = rr(2.4, 3.4); s.x = rr(-.9, .9); s.z = rr(-.9, .9); s.y = hot ? pot.H + rr(2.4, 3.6) : pot.H * rr(.3, .9); s.vy = rr(.8, 1.5); s.s = rr(.9, 1.6); s.m.visible = true; }
  }
  for (const s of smokeP) {
    if (s.life <= 0) { s.m.visible = false; continue; }
    s.t += dt; s.y += s.vy * dt; s.x += Math.sin(time * .6 + s.z) * dt * .3;
    const k = s.t / s.life; if (k >= 1) { s.life = 0; s.m.visible = false; continue; }
    s.m.position.set(s.x, s.y, s.z); s.m.quaternion.copy(cq); s.m.scale.setScalar(s.s * (1 + k * 1.6));
    s.m.geometry.attributes.life.array.fill(k); s.m.geometry.attributes.life.needsUpdate = true;
  }
  smokeMat.uniforms.time.value = time;
  bloom.strength = BLOOM_BASE + amt * .06 + glowK * .06;
  grade.uniforms.heat.value = amt * .9; grade.uniforms.warm.value = amt * .5;
  renderer.toneMappingExposure = 1 - amt * .3;
  sfx.roar(amt);
  if (t > 4.8 && t < 6.8 && rnd() < dt * 3) sfx.ping();
  rig.yaw = damp(rig.yaw, -.25 + t * .03, .5, dt);
  // the room goes dim behind the fire and comes back after
  const dim = smooth(0, 1.2, t) * smooth(6.6, 5, t);
  key.intensity = LIGHT.key * (1 - .8 * dim);  hemi.intensity = LIGHT.hemi * (1 - .7 * dim); if (roomSky) roomSky.material.color.setScalar(1 - .72 * dim); if (shelfCard.mesh) shelfCard.mesh.material.color.setScalar(1 - .72 * dim); sun.intensity = LIGHT.sun * (1 - .75 * dim); skyFill.intensity = LIGHT.sky * (1 - .7 * dim); sunBeams[0].material.uniforms.k.value = 1 - .8 * dim;
  rim.intensity = LIGHT.rim * (1 - .8 * dim); rim2.intensity = LIGHT.rim2 * (1 - .8 * dim); bounce.intensity = LIGHT.bounce * (1 - dim);
  scene.environmentIntensity = LIGHT.env * (1 - .75 * dim);
  if (t > FIRE_T && !S.done) {
    S.done = true; setStage('done');
  }
}

/* =============================================================================
   HINTS — a ghost fingertip that shows the gesture, until you've done it
   ========================================================================== */
let ghostOp = 0, hintT = 0, hintType = null;
function currentHint() {
  switch (stage) {
    case 'throw': return S.phase === 'open' ? 'press' : 'shape';
    case 'glaze': return { dip: 'dip', brush: 'brush', bubbles: 'tap' }[GS.tool];
    case 'done': return 'spin';
  }
  return null;
}
function hintPos(type, t) {
  const H = pot.H, cyc = d => (t % d) / d;
  switch (type) {
    case 'heat': {
      const p = sp(0, H * .5), k = cyc(2);
      return { ...p, a: smooth(0, .1, k) * smooth(1, .85, k), s: 1 - .18 * smooth(.08, .25, k), ring: smooth(.2, .35, k) * smooth(.95, .5, k), rs: 1 + k * .9 };
    }
    case 'press': case 'dip': {
      const a = type === 'press' ? sp(0, H + pot.dome + .4) : sp(0, H * .95), b = type === 'press' ? sp(0, H * .35) : sp(0, H * .42), k = cyc(2.4), m = ease.inOut(smooth(.18, .72, k));
      return { x: lerp(a.x, b.x, m), y: lerp(a.y, b.y, m), a: smooth(0, .12, k) * smooth(1, .82, k), s: 1 - .15 * smooth(.08, .18, k), ring: 0 };
    }
    case 'shape': {
      const k = cyc(5.6);
      if (k < .5) {
        const q = k / .5, y = H * .45, r = Rat(y);
        const x = q < .5 ? lerp(r + .5, r * .72, ease.inOut(smooth(.1, .5, q))) : lerp(r * .72, r + .45, ease.inOut(smooth(.5, .9, q)));
        const p = sp(x, y); return { ...p, a: smooth(0, .08, q) * smooth(1, .9, q), s: .85, ring: 0 };
      }
      const q = (k - .5) / .5, r = pot.R[N - 1], m = ease.inOut(smooth(.12, .7, q));
      const p = sp(r + .05, lerp(H - .05, H + .9, m)); return { ...p, a: smooth(0, .1, q) * smooth(1, .85, q), s: .85, ring: 0 };
    }
    case 'brush': {
      const k = cyc(2.4), m = ease.inOut(smooth(.15, .75, k)), a = sp(-.35, H * .72), b = sp(.25, H * .35);
      return { x: lerp(a.x, b.x, m), y: lerp(a.y, b.y, m), a: smooth(0, .1, k) * smooth(1, .8, k), s: .9, ring: 0 };
    }
    case 'tap': {
      const k = cyc(1.4), p = sp(0, H * .55);
      return { ...p, a: smooth(0, .08, k) * smooth(.8, .5, k), s: 1 - .2 * smooth(.05, .15, k), ring: smooth(.1, .2, k) * smooth(.8, .3, k), rs: 1 + k };
    }
    case 'spin': {
      const k = cyc(2.6), m = ease.inOut(smooth(.15, .75, k)), a = sp(-1.3, H * .5), b = sp(1.3, H * .5);
      return { x: lerp(a.x, b.x, m), y: lerp(a.y, b.y, m), a: smooth(0, .1, k) * smooth(1, .8, k), s: .9, ring: 0 };
    }
  }
  return null;
}
function updateHint(dt) {
  const type = currentHint();
  if (type !== hintType) { hintType = type; hintT = 0; }
  hintT += dt;
  const used = stage === 'glaze' ? GS.used[GS.tool] : S.interacted;
  const want = type && stageT > (stage === 'done' ? 4 : .9) && !input.down && (!used || S.idle > 7) && !(stage === 'done' && S.interacted);
  ghostOp = damp(ghostOp, want ? 1 : 0, want ? 2.5 : 8, dt);
  if (ghostOp < .01 || !type) { ghost.style.opacity = 0; return; }
  const h = hintPos(type, hintT); if (!h) return;
  ghost.style.transform = `translate(${h.x}px,${h.y}px) scale(${h.s})`;
  ghost.style.opacity = ghostOp * h.a;
  ghost.style.setProperty('--ring', h.ring || 0); ghost.style.setProperty('--rs', h.rs || 1);
}

/* =============================================================================
   INPUT
   ========================================================================== */
canvas.addEventListener('pointerdown', e => {
  sfx.init();
  if (input.down) return;
  input.down = true; input.id = e.pointerId; input.x = input.x0 = input.px = e.clientX; input.y = input.y0 = input.py = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch { }
  S.idle = 0;
  if (stage === 'throw' && S.phase === 'shape') shapeDown(); else if (stage === 'glaze') glazeDown();
  else if (stage === 'done') S.interacted = true;
});
addEventListener('pointermove', e => {
  if (input.down && e.pointerId === input.id) { if (stage !== 'glaze' && stage !== 'done') input.px = input.x; input.x = e.clientX; input.y = e.clientY; S.idle = 0; }
});
function up(e) {
  if (!input.down || e.pointerId !== input.id) return;
  input.down = false;
  if (stage === 'throw' && S.phase === 'shape') { S.mode = null; frame(pot.H * .5 + .1, pot.H + 1.6, maxR() * 2 + 1.8, .38, 0); }
  if (stage === 'glaze') glazeUp();
}
addEventListener('pointerup', up); addEventListener('pointercancel', up);

/* =============================================================================
   LOOP
   ========================================================================== */
function updateCamera(dt) {
  const c = rig.c, l = rig.lam;
  c.ty = damp(c.ty, rig.ty, l, dt); c.dist = damp(c.dist, rig.dist, l, dt); c.yaw = damp(c.yaw, rig.yaw, l, dt); c.pitch = damp(c.pitch, rig.pitch, l, dt);
  rig.shake = damp(rig.shake, 0, 6, dt);
  const br = Math.sin(time * .31) * .01, br2 = Math.sin(time * .23 + 1) * .008;
  const yaw = c.yaw + br, pitch = c.pitch + br2;
  camera.position.set(Math.sin(yaw) * Math.cos(pitch) * c.dist, c.ty + Math.sin(pitch) * c.dist, Math.cos(yaw) * Math.cos(pitch) * c.dist);
  camera.lookAt(0, c.ty, 0);
  if (studio.visible) scene.fog.density = fogBase * Math.min(1, 15 / c.dist);
  if (rig.shake > .001) { camera.position.x += (rnd() - .5) * rig.shake * .2; camera.position.y += (rnd() - .5) * rig.shake * .2; }
}
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  if (SHF.open && !SHF.saving) { const d = Math.min(.05, (now - last) / 1000); last = now; viewFrame(d); return; }
  const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; qualityTick(raw);
  update(dt);
  composer.render();
  if (S.download) { S.download = false; canvas.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-pot.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }); }
}
function update(dt) {
  if (!shelfCard.done) bakeShelf();
  time += dt; frameN++; wetU.value = look.wet;
  stageT += dt; S.idle = (S.idle || 0) + dt;
  runTweens(dt);
  UPDATE[stage] && UPDATE[stage](dt);
  // the wheel
  if (!(stage === 'glaze' && GS.spinning) && stage !== 'done') wheelV = damp(wheelV, wheelTarget, stage === 'glaze' ? wheelLam : 1.4, dt);
  if (stage === 'throw' || stage === 'glaze' || stage === 'dry') { spin += wheelV * dt; spinner.rotation.y = spin; head.rotation.y = spin; }
  sfx.hum(stage === 'glaze' ? wheelV * .25 : stage === 'throw' ? wheelV : 0);
  // squash and wobble
  sqv += (-140 * sq - 9 * sqv) * dt; sq += sqv * dt;
  const sx = 1 - sq * .55; wob.scale.set(sx, 1 + sq, sx);
  if (geoDirty && potMesh.visible) { updatePotGeometry(); geoDirty = false; }
  if (texDirty && potMesh.visible) compose();
  updateParticles(dt); updateBubbles(dt); updateCamera(dt); updateHint(dt);
  // atmosphere
  if (studio.visible && frameN % 2 === 0) drawGobo(time, stage === 'dry' ? S.wind || 1 : 1);
  dust.material.uniforms.time.value = time; embers.material.uniforms.time.value = time;
  grade.uniforms.time.value = time;
}

/* go */
resize();
setStage('throw');
Object.assign(rig.c, { ty: rig.ty + .6, dist: rig.dist * 1.25, yaw: rig.yaw - .3, pitch: rig.pitch + .1 });
// compile the fire's shaders now, not in the first frame of the fire (a visible hitch on phones)
// (render one real frame through the post chain while the veil still covers the screen: the
// shaders must be built for the offscreen target the game actually draws into)
{ const warm = [...flames, ...fireShells, coals, embers, smokeP[0].m], was = warm.map(o => o.visible);
  warm.forEach(o => o.visible = true); renderer.compile(scene, camera); composer.render(); warm.forEach((o, i) => o.visible = was[i]); }
requestAnimationFrame(t => { last = t; requestAnimationFrame(loop); setVeil(0, 1.8); });
// test hook: advance game time without waiting for frames
window.__clay = {
  rig, camera, renderer, hardU, look, spinner, setStage, surfData, tot, SW, SH, Q, setDpr, qualityTick, rebuild() { geoDirty = true; texDirty = true; updatePotGeometry(); computeRowGeom(); frame(pot.H * .5, pot.H + 1.6, maxR() * 2 + 2.4, .46, 0); }, advance(sec, step = 1 / 30) { for (let t = 0; t < sec; t += step) update(step); }, get stage() { return stage; }, pot, GS, get S() { return S; }, sp, setTool, setGlaze, Rat, maxR, frontU,
  jump(to = 'glaze', H = 2.6, bulge = .45) {
    setStage('throw'); tweens.length = 0;
    pot.H = H; pot.T = .2; pot.F = .3; pot.open = 1; pot.dome = .3; pot.wob = 0; pot.irr = .08; pot.lump = 0; pot.rimWave = .35; pot.depth = pot.H - pot.F;
    for (let i = 0; i < N; i++) { const h = i / (N - 1); pot.R[i] = .95 + bulge * Math.sin(Math.PI * Math.min(1, h * 1.1)) * (1 - h * .3) + (h > .88 ? (h - .88) * 1.5 : 0); }
    pot.V0 = volume(pot.T); look.wet = 0; look.bisque = 1; geoDirty = true; texDirty = true; updatePotGeometry(); computeRowGeom();
    for (let j = 0; j < SH; j++) ridgeAmp[j] = .35 + .3 * vnoise(j * .07, 3, 2); smoothRow.fill(0);
    bottomDisc.material.color.setRGB(...look.clay.bisqueC, THREE.SRGBColorSpace);
    setStage(to); setVeil(0, .01);
  },
};

/* =============================================================================
   THE SHELF: everyone's fired pieces, side by side on oak planks.
   A piece is saved as a turntable: 36 views of the pot all the way round,
   rendered by the same renderer that made it, matted onto transparency
   (once over black, once over white) and packed into one image. Scrolling
   shows a still; opening one lets you turn it by hand. No WebGL is spent on
   the shelf at all, so it stays light on any device.
   Data (artifact db): shelf/<user> {items:[{pid,at,thumb,spin,n,sz}]},
   likes/<user> {pids:[...]}; images go through artifact assets.
   ========================================================================== */
const SPIN_N = 36, SPIN_COLS = 6, SPIN_S = 448;
const SHF = { db: null, assets: null, me: null, people: new Map(), likes: new Map(), mine: [], open: false, sort: 'recent', ready: false, status: 'loading', saving: false, shelvedPot: false, focus: null };
const shelfEl = $('#shelf'), shRows = $('#shRows'), shCount = $('#shCount'), shView = $('#shView');
const ID_OK = /^[A-Za-z0-9_-]{6,80}$/;
// the public site keeps its shelf on a small Cloudflare Worker (pottery/server/); inside a
// Claude artifact the artifact's own database is used instead
const SHELF_API = 'https://clay-shelf.reneedu.workers.dev';
let blobBase = '/_blob/';
const blobURL = id => ID_OK.test(id || '') ? blobBase + id : '';

/* ---------- turntable capture ---------- */
const nextFrame = () => new Promise(r => requestAnimationFrame(r));
// render views of the pot alone, each twice (over black, over white), drawn
// supersampled from the live canvas into 2D canvases, then matted to alpha
async function shootPot(cam, n, cols, FR, angle) {
  // rendered off screen at twice the final size with 4x multisampling, then
  // tone-mapped like the screen and scaled down: sharp at any window size
  const RS = FR * 2;
  const rt = new THREE.WebGLRenderTarget(RS, RS, { type: THREE.HalfFloatType, samples: 4 });
  const out = new THREE.WebGLRenderTarget(RS, RS);
  const op = new OutputPass();
  const px = new Uint8Array(RS * RS * 4), tmp = document.createElement('canvas'); tmp.width = tmp.height = RS;
  const tctx = tmp.getContext('2d'), img = tctx.createImageData(RS, RS);
  const W = FR * cols, Hh = FR * Math.ceil(n / cols);
  const black = document.createElement('canvas'), white = document.createElement('canvas');
  black.width = white.width = W; black.height = white.height = Hh;
  const cb = black.getContext('2d', { willReadFrequently: true }), cw = white.getContext('2d', { willReadFrequently: true });
  for (const c of [cb, cw]) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; }
  const grab = (ctx2, x, y) => {
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
    op.render(renderer, out, rt);
    renderer.readRenderTargetPixels(out, 0, 0, RS, RS, px);
    // rows come bottom-up from the GPU
    for (let r = 0; r < RS; r++) img.data.set(px.subarray((RS - 1 - r) * RS * 4, (RS - r) * RS * 4), r * RS * 4);
    tctx.putImageData(img, 0, 0); ctx2.drawImage(tmp, 0, 0, RS, RS, x, y, FR, FR);
  };
  const spin0 = spinner.rotation.y, bk = new THREE.Color(0, 0, 0), wh = new THREE.Color(1, 1, 1);
  for (let k = 0; k < n; k += 3) {
    await nextFrame();
    const hidden = [];
    scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && o !== potMesh && o !== bottomDisc) { o.visible = false; hidden.push(o); } });
    const bg = scene.background, fog = scene.fog; scene.fog = null;
    const ac = renderer.autoClear; renderer.autoClear = true;
    for (let j = k; j < Math.min(n, k + 3); j++) {
      spinner.rotation.y = spin0 + angle(j); spinner.updateMatrixWorld(true);
      const x = (j % cols) * FR, y = Math.floor(j / cols) * FR;
      scene.background = bk; grab(cb, x, y);
      scene.background = wh; grab(cw, x, y);
    }
    renderer.setRenderTarget(null); renderer.autoClear = ac;
    scene.background = bg; scene.fog = fog; spinner.rotation.y = spin0; spinner.updateMatrixWorld(true);
    for (const o of hidden) o.visible = true;
  }
  rt.dispose(); out.dispose(); op.dispose();
  // difference matte: alpha from how much the background shows through
  const B = cb.getImageData(0, 0, W, Hh), Wd = cw.getImageData(0, 0, W, Hh), b = B.data, w = Wd.data;
  // the white backdrop comes out a little grey after tone mapping: measure it
  const span = Math.max(30, (w[4] - b[4]) + (w[5] - b[5]) + (w[6] - b[6]));
  for (let i = 0; i < b.length; i += 4) {
    const a = Math.min(1, 1 - ((w[i] - b[i]) + (w[i + 1] - b[i + 1]) + (w[i + 2] - b[i + 2])) / span);
    if (a < .004) { b[i] = b[i + 1] = b[i + 2] = b[i + 3] = 0; continue; }
    b[i] = Math.min(255, b[i] / a); b[i + 1] = Math.min(255, b[i + 1] / a); b[i + 2] = Math.min(255, b[i + 2] / a); b[i + 3] = Math.round(a * 255);
  }
  cb.putImageData(B, 0, 0);
  return { canvas: black, data: b, W };
}
function potCam(el, size) {
  const cam = new THREE.PerspectiveCamera(24, 1, .1, 120);
  // aim at the middle of the pot as it really is (its recorded height can disagree with the mesh)
  potMesh.updateMatrixWorld(true); potGeo.computeBoundingBox();
  const ctr = potGeo.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(potMesh.matrixWorld);
  const dir = camera.position.clone().sub(ctr); dir.y = 0; dir.normalize();
  let dist = size * .58 / Math.tan(THREE.MathUtils.degToRad(12));
  const place = () => { cam.position.copy(ctr).addScaledVector(dir, Math.cos(el) * dist); cam.position.y += Math.sin(el) * dist; cam.lookAt(ctr); cam.updateMatrixWorld(true); };
  place();
  // fit to the pot's real surface, not its height and width: seen from a little above, the near
  // edge of a wide base drops below them and used to be cut off. Back off until every sampled
  // point sits inside the frame with a little room
  const pa = potGeo.attributes.position.array, v = new THREE.Vector3(); potMesh.updateMatrixWorld(true);
  for (let it = 0; it < 6; it++) {
    let m = 0;
    for (let i = 0; i < pa.length; i += 3 * 5) { v.set(pa[i], pa[i + 1], pa[i + 2]).applyMatrix4(potMesh.matrixWorld).project(cam); m = Math.max(m, Math.abs(v.x), Math.abs(v.y)); }
    if (m <= .95) break;
    dist *= m / .93; place();
  }
  return cam;
}
async function capturePot() {
  const size = Math.max(pot.H, 2 * maxR() + .2) + .3;
  // the still: from a little above, the way you look at a pot on a shelf at chest height
  const st = await shootPot(potCam(.2, size), 1, 1, 512, () => 0);
  let x0 = 512, x1 = 0, y0 = 512, y1 = 0; const d = st.data;
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) if (d[(y * 512 + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) { x0 = y0 = 0; x1 = y1 = 511; }
  const cw0 = x1 - x0 + 1, ch0 = y1 - y0 + 1;
  const thumb = document.createElement('canvas'); thumb.width = cw0; thumb.height = ch0;
  thumb.getContext('2d').drawImage(st.canvas, x0, y0, cw0, ch0, 0, 0, cw0, ch0);
  const toBlob = c => new Promise(r => c.toBlob(r, 'image/webp', .92));
  return { thumb: await toBlob(thumb), model: await packModel(), sz: size, th: ch0 / 512, ar: cw0 / ch0 };
}
/* the piece itself, so the shelf can show it in 3D with the game's own
   material: its mesh (quantised) and its three glaze maps, gzipped into JSON */
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function packModel() {
  const pos = potGeo.attributes.position.array, nrm = potGeo.attributes.normal.array, uv = potGeo.attributes.uv.array, n = pos.length / 3;
  let sc = 0; for (let i = 0; i < pos.length; i++) sc = Math.max(sc, Math.abs(pos[i])); sc = sc || 1;
  const P16 = new Int16Array(n * 3), N8 = new Int8Array(n * 3 + (n * 3) % 2), U16 = new Uint16Array(n * 2);
  for (let i = 0; i < n * 3; i++) { P16[i] = Math.round(pos[i] / sc * 32767); N8[i] = Math.round(clamp(nrm[i], -1, 1) * 127); }
  for (let i = 0; i < n * 2; i++) U16[i] = Math.round(clamp(uv[i], 0, 1) * 65535);
  const parts = [P16, N8, U16, colData, surfData, coatData].map(a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
  const raw = new Uint8Array(parts.reduce((t, p) => t + p.length, 0)); let o = 0; for (const p of parts) { raw.set(p, o); o += p.length; }
  const gz = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  const bc = bottomDisc.material.color;
  const json = JSON.stringify({ v: 1, n, P, K, SW, SH, sc, disc: [bottomDisc.scale.x, bc.r, bc.g, bc.b], data: b64(gz) });
  return new Blob([json], { type: 'application/json' });
}
async function unpackModel(j) {
  if (!j || j.v !== 1 || j.SW !== SW || j.SH !== SH || !(j.n > 0) || j.n > 400000) throw new Error('model');
  const raw = new Uint8Array(await new Response(new Blob([unb64(j.data)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = j.n, nn = n * 3 + (n * 3) % 2, cells = SW * SH * 4; let o = 0;
  const take = (C, len, bytes) => { const a = new C(raw.slice(o, o + len * bytes).buffer); o += len * bytes; return a; };
  const P16 = take(Int16Array, n * 3, 2), N8 = take(Int8Array, nn, 1), U16 = take(Uint16Array, n * 2, 2);
  const col = take(Uint8Array, cells, 1), surf = take(Uint8Array, cells, 1), coat = take(Uint8Array, cells, 1);
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n * 3; i++) { pos[i] = P16[i] / 32767 * j.sc; nrm[i] = N8[i] / 127; }
  for (let i = 0; i < n * 2; i++) uv[i] = U16[i] / 65535;
  const g = new THREE.BufferGeometry(), idx = [], Kk = j.K;
  for (let r = 0; r < j.P - 1; r++) for (let k = 0; k < Kk; k++) { const a = r * (Kk + 1) + k, b = a + 1, c = a + Kk + 2, d = a + Kk + 1; idx.push(a, b, d, c, d, b); }
  g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { g, col, surf, coat, disc: j.disc };
}

/* ---------- saving ---------- */
async function addToShelf() {
  if (SHF.saving) return;
  if (SHF.shelvedPot) { openShelf(); return; }
  if (!SHF.assets) { shelfFail(); return; }
  SHF.saving = true; const btn = $('#board'), lab = btn.querySelector('span'); btn.classList.add('busy'); if (lab) lab.textContent = 'Adding…';
  try {
    const cap = await capturePot();
    const type = b => b.type === 'image/webp' ? 'image/webp' : 'image/png';
    const [t, m] = await Promise.all([SHF.assets.upload(cap.thumb, { type: type(cap.thumb) }), SHF.assets.upload(cap.model, { type: 'application/json' })]);
    const ref = SHF.db.doc('shelf/' + SHF.me);
    const snap = await ref.get();
    const items = snap.exists ? [...((snap.data() || {}).items || [])] : [];
    const pid = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    items.push({ pid, at: Date.now(), thumb: t.id, model: m.id, sz: +cap.sz.toFixed(2), th: +cap.th.toFixed(3), ar: +cap.ar.toFixed(3) });
    await ref.set({ items });
    SHF.shelvedPot = true; SHF.focus = pid; sfx.chime?.(1); buzz(15);
    btn.classList.remove('busy'); btn.classList.add('on'); if (lab) lab.textContent = 'Added to Shelf';
    openShelf();
  } catch (e) {
    console.warn('shelf', e); btn.classList.remove('on', 'busy'); shelfFail();
  } finally { SHF.saving = false; }
}
// say so when the shelf can't take the piece, then offer the button again
let failT = 0;
function shelfFail() {
  const lab = $('#board span'); if (!lab) return;
  lab.textContent = 'Couldn\u2019t reach the shelf'; clearTimeout(failT);
  failT = setTimeout(() => { if (!SHF.shelvedPot && !SHF.saving) lab.textContent = 'Add to Shelf'; }, 2600);
}

/* ---------- the shelf view ---------- */
function allPieces() {
  const out = [], tally = new Map();
  for (const pids of SHF.likes.values()) for (const p of pids) tally.set(p, (tally.get(p) || 0) + 1);
  for (const [uid, items] of SHF.people) for (const it of items) if (it && ID_OK.test(it.pid || '') && blobURL(it.thumb)) out.push({ ...it, uid, likes: tally.get(it.pid) || 0 });
  if (SHF.sort === 'liked') out.sort((a, b) => b.likes - a.likes || b.at - a.at); else out.sort((a, b) => b.at - a.at);
  return out;
}
const myLikes = () => SHF.likes.get(SHF.me) || [];
let shCache = new Map();
function renderShelf() {
  if (!SHF.open) return;
  const list = allPieces();
  shCount.querySelector('b').textContent = list.length.toLocaleString(); shCount.querySelector('span').textContent = list.length === 1 ? 'piece created' : 'pieces created';
  const cols = Math.max(2, Math.min(6, Math.floor(shRows.clientWidth / 165)));
  const frag = document.createDocumentFragment(), liked = new Set(myLikes());
  const nextCache = new Map();
  for (let r = 0; r < Math.max(3, Math.ceil(list.length / cols)); r++) {
    const row = document.createElement('div'); row.className = 'sh-row';
    const items = document.createElement('div'); items.className = 'sh-items';
    for (const p of list.slice(r * cols, r * cols + cols)) {
      let el = shCache.get(p.pid);
      if (!el) {
        el = document.createElement('div'); el.className = 'pc';
        const b = document.createElement('button'); b.className = 'pc-pot'; b.setAttribute('aria-label', 'Turn this piece');
        const img = document.createElement('img'); img.loading = 'lazy'; img.decoding = 'async'; img.alt = ''; img.src = blobURL(p.thumb);
        img.onerror = () => el.classList.add('gone');
        b.appendChild(img); b.dataset.pid = p.pid; b.onclick = () => openPiece(p.pid);
        const lk = document.createElement('button'); lk.className = 'lk'; lk.setAttribute('aria-label', 'Like');
        lk.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 19.5s-7-4.3-7-9.4A3.9 3.9 0 0 1 12 7.6a3.9 3.9 0 0 1 7 2.5c0 5.1-7 9.4-7 9.4z"/></svg><span></span>';
        lk.onclick = e => { e.stopPropagation(); toggleLike(p.pid); };
        el.append(b, lk);
      }
      const th = clamp(+p.th || .62, .1, 1), h = Math.round(300 * th * clamp(p.sz / 3.6, .6, 1.2));
      const im = el.querySelector('img'); im.style.height = h + 'px'; im.style.aspectRatio = String(clamp(+p.ar || 1, .2, 5));
      el.querySelector('.lk span').textContent = p.likes ? String(p.likes) : '';
      el.querySelector('.lk').classList.toggle('on', liked.has(p.pid));
      el.classList.toggle('new', p.pid === SHF.focus);
      nextCache.set(p.pid, el); items.appendChild(el);
    }
    const plank = document.createElement('div'); plank.className = 'plank';
    row.append(items, plank); frag.appendChild(row);
  }
  shCache = nextCache;
  if (!list.length) {
    const em = document.createElement('div'); em.className = 'sh-empty';
    em.textContent = SHF.status === 'off' ? 'The shelf can\u2019t be reached right now. Try again in a moment.'
      : SHF.status === 'loading' ? 'Loading the shelf\u2026' : 'Nothing on the shelf yet. Finish a piece and add it here.';
    frag.appendChild(em);
  }
  const top = shRows.scrollTop; shRows.replaceChildren(frag); shRows.scrollTop = top;
  if (SHF.focus) { const el = shCache.get(SHF.focus); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => el.classList.remove('new'), 2400); } SHF.focus = null; }
  if (view.pid) updateViewLike();
}
let rsT = 0; addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(renderShelf, 120); });

async function toggleLike(pid) {
  if (!SHF.db || !SHF.me || SHF.likeBusy) return;
  const cur = new Set(myLikes()); cur.has(pid) ? cur.delete(pid) : (cur.add(pid), sfx.pop?.(.5));
  const pids = [...cur].slice(-2000);
  SHF.likes.set(SHF.me, pids); renderShelf();
  SHF.likeBusy = true;
  try { await SHF.db.doc('likes/' + SHF.me).set({ pids }); } catch (e) { console.warn('like', e); } finally { SHF.likeBusy = false; }
}

function openShelf() {
  // open straight away even while it is still loading or the server is unreachable: the shelf
  // says so itself, rather than the button silently doing nothing
  SHF.open = true; shelfEl.classList.remove('hide'); shelfEl.setAttribute('aria-hidden', 'false');
  if (SHF.refresh) SHF.refresh().catch(() => { SHF.status = 'off'; renderShelf(); });
  document.body.classList.add('shelving'); renderShelf();
}
function closeShelf() {
  closePiece(); SHF.open = false; shelfEl.classList.add('hide'); shelfEl.setAttribute('aria-hidden', 'true'); document.body.classList.remove('shelving');
}
$('#shClose').onclick = closeShelf;
$('#shelfBtn').onclick = openShelf;
const shFilter = $('#shFilter'), shMenu = $('#shMenu');
shFilter.onclick = e => { e.stopPropagation(); const open = shMenu.classList.toggle('open'); shFilter.setAttribute('aria-expanded', open); };
for (const b of shMenu.querySelectorAll('[data-sort]')) b.onclick = () => {
  SHF.sort = b.dataset.sort; for (const o of shMenu.querySelectorAll('[data-sort]')) o.setAttribute('aria-checked', o === b);
  shFilter.querySelector('.fl > span').textContent = b.textContent; shMenu.classList.remove('open'); shFilter.setAttribute('aria-expanded', false);
  shRows.scrollTop = 0; renderShelf();
};
shelfEl.addEventListener('click', e => { if (!shMenu.contains(e.target)) { shMenu.classList.remove('open'); shFilter.setAttribute('aria-expanded', false); } });
addEventListener('keydown', e => { if (e.key !== 'Escape' || !SHF.open) return; if (shMenu.classList.contains('open')) { shMenu.classList.remove('open'); shFilter.setAttribute('aria-expanded', false); return; } view.pid ? closePiece() : closeShelf(); });

/* ---------- turning a piece by hand ----------
   The piece is rebuilt in 3D and drawn by the game's own renderer, material
   and lights, turning at the wheel's speed; drag it like the pot on the wheel */
const SPIN_V = .9;
const view = { pid: null, on: false, a: 0, v: SPIN_V, drag: false, x: 0, t: 0, mesh: null, disc: null, tok: 0 };
const vScene = new THREE.Scene(), vCam = new THREE.PerspectiveCamera(30, 1, .1, 200), vGroup = new THREE.Group();
vScene.background = new THREE.Color('#e7ded1'); vScene.add(vGroup);
let vLit = false;
function viewLights() {
  if (vLit) return; vLit = true;
  for (const l of [key, rim, rim2, hemi, bounce]) {
    const c = l.clone(); c.castShadow = false;
    if (l.target) { c.target = new THREE.Object3D(); l.target.getWorldPosition(c.target.position); vScene.add(c.target); }
    l.getWorldPosition(c.position); vScene.add(c);
  }
}
function viewMaterial(col, surf, coat) {
  const m = potMat.clone();
  m.map = mkTex(col, true); m.roughnessMap = m.bumpMap = mkTex(surf, false); m.clearcoatMap = m.clearcoatRoughnessMap = mkTex(coat, false);
  m.emissive.setRGB(0, 0, 0);
  m.onBeforeCompile = sh => { potMat.onBeforeCompile(sh); sh.uniforms.wetK = { value: 0 }; sh.uniforms.hardF = { value: -1 }; };
  m.customProgramCacheKey = () => 'shelf-piece';
  return m;
}
function disposeView() {
  if (view.mesh) { const m = view.mesh.material; for (const t of [m.map, m.roughnessMap, m.clearcoatMap]) t && t.dispose(); m.dispose(); view.mesh.geometry.dispose(); vGroup.remove(view.mesh); view.mesh = null; }
  if (view.disc) { vGroup.remove(view.disc); view.disc.material.dispose(); view.disc = null; }
}
async function openPiece(pid) {
  const p = allPieces().find(q => q.pid === pid); if (!p) return;
  const tok = ++view.tok;
  view.pid = pid; view.a = 0; view.v = SPIN_V; view.drag = false;
  // the card opens on the photo; the live canvas only comes forward, already clipped to the
  // card, once the 3D piece has drawn a frame, and then the photo fades into it
  clearTimeout(view.closeT); finishClose();
  shView.classList.add('loading'); shView.classList.remove('hide');
  const still = $('#shStill'); still.src = blobURL(p.thumb);
  updateViewLike(); setDel(p);
  shView.classList.remove('nomodel');
  // no 3D model (or it fails to load): show the photo instead of spinning forever
  const noModel = () => { if (tok === view.tok) { shView.classList.add('nomodel'); shView.classList.remove('loading'); } };
  if (!blobURL(p.model)) return noModel();
  try {
    const res = await fetch(blobURL(p.model)); if (!res.ok) throw new Error('model ' + res.status);
    const j = await res.json();
    const md = await unpackModel(j);
    if (tok !== view.tok) { md.g.dispose(); return; }
    disposeView(); viewLights();
    vScene.environment = scene.environment; vScene.environmentRotation.copy(scene.environmentRotation);
    view.mesh = new THREE.Mesh(md.g, viewMaterial(md.col, md.surf, md.coat)); vGroup.add(view.mesh);
    const [dr, cr, cg, cb] = md.disc || [1, .42, .29, .23];
    view.disc = new THREE.Mesh(bottomDisc.geometry, new THREE.MeshStandardMaterial({ color: new THREE.Color(cr, cg, cb), roughness: .9 }));
    view.disc.scale.setScalar(dr); view.disc.position.y = .001; vGroup.add(view.disc);
    // frame it the way the finished pot is framed on the wheel
    md.g.computeBoundingBox(); const bb = md.g.boundingBox, h = bb.max.y - bb.min.y, w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
    const size = Math.max(h * 1.15, w * .95) + .6, cy = bb.min.y + h * .5;
    view.frame = { size, cy, h };
    // compile its shaders off the main thread first, so the first frame doesn't hitch
    try { if (renderer.compileAsync) await renderer.compileAsync(vScene, vCam); } catch (e) { }
    if (tok !== view.tok) return;
    view.on = true; clipToCard(); document.body.classList.add('viewing');
    // let it settle for a few frames behind the card before it fades in, so it appears already turning smoothly
    let fr = 0; const settle = () => { if (tok !== view.tok) return; if (++fr < 6) requestAnimationFrame(settle); else shView.classList.remove('loading'); }; requestAnimationFrame(settle);
  } catch (e) { console.warn('piece', e); noModel(); }
}
function clipToCard() {
  const r = shCard.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  const cp = `inset(${r.top}px ${W - r.right}px ${H - r.bottom}px ${r.left}px round 24px)`;
  if (canvas.style.clipPath !== cp) canvas.style.clipPath = cp;
  return r;
}
// the card fades out with the piece still turning in it; the canvas goes back once it has gone
function finishClose() {
  view.on = false; disposeView(); document.body.classList.remove('viewing'); canvas.style.clipPath = '';
}
function closePiece() {
  // just close: no fade, no waiting
  view.tok++; view.pid = null; shView.classList.add('hide'); clearTimeout(view.closeT); finishClose();
}
/* called by the main loop while the shelf is open */
const _rp = composer.passes[0];
function viewFrame(dt) {
  if (!view.on) return false;
  if (!view.drag) view.v = damp(view.v, SPIN_V, wheelLam, dt);
  if (!view.drag) view.a += view.v * dt; vGroup.rotation.y = view.a;
  // the piece shows in a popup card: clip the canvas to the card, frame the pot to fit it
  const r = clipToCard(), W = innerWidth, H = innerHeight;
  const f = view.frame, el = .3;
  const dist = f.size * .8 / Math.tan(THREE.MathUtils.degToRad(15)) / Math.max(.2, Math.min(r.height, r.width) / H);
  vCam.position.set(0, f.cy + Math.sin(el) * dist, Math.cos(el) * dist); vCam.lookAt(0, f.cy - f.h * .04, 0);
  vCam.aspect = W / H; vCam.updateProjectionMatrix();
  const sc = _rp.scene, ca = _rp.camera, bl = bloom.enabled; _rp.scene = vScene; _rp.camera = vCam; bloom.enabled = false;   // bloom is the heaviest pass and barely shows on one lit pot
  composer.render();
  _rp.scene = sc; _rp.camera = ca; bloom.enabled = bl;
  return true;
}
function updateViewLike() {
  const p = allPieces().find(q => q.pid === view.pid); if (!p) return;
  const b = $('#shLike'); b.classList.toggle('on', myLikes().includes(p.pid)); b.querySelector('span').textContent = p.likes ? String(p.likes) : '';
}
/* deleting: your own pieces, or any piece if you own the shelf. Two taps: the first asks */
const shDel = $('#shDel');
function setDel(p) {
  const may = !!(SHF.db && p && (p.uid === SHF.me || SHF.owner));
  shDel.hidden = !may; shDel.classList.remove('ask'); shDel.querySelector('span').textContent = '';
  shDel.dataset.pid = may ? p.pid : ''; shDel.dataset.uid = may ? p.uid : '';
}
shDel.onclick = async e => {
  e.stopPropagation(); const pid = shDel.dataset.pid, uid = shDel.dataset.uid; if (!pid || shDel.classList.contains('busy')) return;
  if (!shDel.classList.contains('ask')) {
    shDel.classList.add('ask'); shDel.querySelector('span').textContent = 'Delete';
    clearTimeout(shDel._t); shDel._t = setTimeout(() => { shDel.classList.remove('ask'); shDel.querySelector('span').textContent = ''; }, 3500);
    return;
  }
  clearTimeout(shDel._t); shDel.classList.add('busy');
  try {
    const ref = SHF.db.doc('shelf/' + uid), snap = await ref.get();
    const items = (snap.exists ? (snap.data() || {}).items || [] : []).filter(it => it && it.pid !== pid);
    await ref.set({ items });
    SHF.people.set(uid, items); closePiece(); renderShelf();
  } catch (err) { console.warn('delete', err); shDel.querySelector('span').textContent = 'Couldn’t delete'; }
  finally { shDel.classList.remove('busy'); }
};
$('#shLike').onclick = e => { e.stopPropagation(); view.pid && toggleLike(view.pid); };
$('#shViewClose').onclick = e => { e.stopPropagation(); closePiece(); };
// drag the piece just as the pot is dragged on the wheel
const shCard = $('#shCard');
// a click on the dimmed shelf around the card closes it
shView.addEventListener('pointerdown', e => { if (e.target === shView) closePiece(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && view.pid) closePiece(); });
shCard.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; view.drag = true; view.x = e.clientX; view.t = performance.now(); shCard.setPointerCapture(e.pointerId); });
shCard.addEventListener('pointermove', e => {
  if (!view.drag) return; const now = performance.now(), dt = Math.max(.001, (now - view.t) / 1000), dx = e.clientX - view.x;
  view.x = e.clientX; view.t = now; view.v = dx / dt * .004; view.a += dx * .004;
});
const endDrag = () => { view.drag = false; view.v = clamp(view.v, -9, 9); };
shCard.addEventListener('pointerup', endDrag); shCard.addEventListener('pointercancel', endDrag);

/* ---------- the public shelf: the same db/assets shape, over the Worker's HTTP API ----------
   Each browser keeps a random secret; the Worker only knows its fingerprint, which is the
   public id that marks which pieces are yours. The shelf's owner can remove any piece after
   opening the page once as pottery/#admin=<key> (kept in this browser, never shown) */
async function publicShelf(api) {
  const b64 = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let key = ''; try { key = localStorage.getItem('clay.key') || ''; } catch (e) { }
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(key)) { key = b64(crypto.getRandomValues(new Uint8Array(24))); try { localStorage.setItem('clay.key', key); } catch (e) { } }
  const m = location.hash.match(/^#admin=([A-Za-z0-9_-]{16,200})$/);
  if (m) { try { localStorage.setItem('clay.admin', m[1]); } catch (e) { } history.replaceState(null, '', location.pathname + location.search); }
  let admin = ''; try { admin = localStorage.getItem('clay.admin') || ''; } catch (e) { }
  const hex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
  const me = (await hex('clay:' + key)).slice(0, 32);
  const H = (x = {}) => ({ 'X-Clay-Key': key, ...(admin ? { 'X-Clay-Admin': admin } : {}), ...x });
  const call = async (method, path, body, type) => {
    const r = await fetch(api + path, { method, headers: H(type ? { 'Content-Type': type } : body ? { 'Content-Type': 'application/json' } : {}), body: type ? body : body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error(method + ' ' + path + ' ' + r.status); return r.json();
  };
  let st = { pieces: [], likes: [], admin: false }; const subs = [];
  const snap = (id, v) => ({ id, exists: v !== undefined, data: () => v });
  const docsOf = col => {
    if (col === 'shelf') { const by = new Map(); for (const p of st.pieces) { if (!by.has(p.uid)) by.set(p.uid, []); by.get(p.uid).push(p); } return [...by].map(([u, items]) => snap(u, { items })); }
    // likes: my own list, plus everyone else's folded into one list of repeated ids (only counts matter)
    const others = []; for (const p of st.pieces) for (let i = (p.likes || 0) - (st.likes.includes(p.pid) ? 1 : 0); i > 0; i--) others.push(p.pid);
    return [snap(me, { pids: st.likes }), snap('_others', { pids: others })];
  };
  const emit = () => { for (const s of subs) s.cb({ docs: docsOf(s.col) }); };
  const refresh = async () => { const j = await call('GET', '/pieces'); st = { pieces: j.pieces || [], likes: j.likes || [], admin: !!j.admin }; SHF.owner = st.admin; emit(); };
  const db = {
    collection: col => ({ onSnapshot(cb, err) { subs.push({ col, cb }); refresh().catch(e => err && err(e)); return () => { }; } }),
    doc: path => {
      const [col, id] = path.split('/');
      return {
        get: async () => col === 'shelf' ? snap(id, st.pieces.some(p => p.uid === id) ? { items: st.pieces.filter(p => p.uid === id) } : undefined) : snap(id, id === me ? { pids: st.likes } : undefined),
        set: async v => {
          if (col === 'shelf') {
            const before = st.pieces.filter(p => p.uid === id), want = (v && v.items) || [];
            for (const it of want) if (!before.some(b => b.pid === it.pid)) await call('POST', '/pieces', { pid: it.pid, thumb: it.thumb, model: it.model, sz: it.sz, th: it.th, ar: it.ar });
            for (const b of before) if (!want.some(w => w.pid === b.pid)) await call('DELETE', '/pieces/' + b.pid);
          } else if (col === 'likes' && id === me) await call('PUT', '/likes', { pids: (v && v.pids) || [] });
          await refresh();
        },
      };
    },
  };
  const assets = { upload: async (blob, o) => { const j = await call('POST', '/blob', blob, (o && o.type) || blob.type); return { id: j.id, url: api + '/blob/' + j.id }; } };
  // keep it fresh while the page is open and visible
  setInterval(() => { if (!document.hidden && SHF.open) refresh().catch(() => { }); }, 30000);
  SHF.refresh = refresh;
  return { db, assets, me };
}

/* ---------- connecting to the shared shelf ---------- */
$('#board').onclick = addToShelf;
(async () => {
  const use = window.claude && window.claude.use;
  if (!use) {
    // the public site: the Worker backend
    try {
      blobBase = SHELF_API + '/blob/';
      const { db, assets, me } = await publicShelf(SHELF_API);
      SHF.db = db; SHF.assets = assets; SHF.me = me;
      const t = setTimeout(() => { SHF.ready = true; if (SHF.status === 'loading') { SHF.status = 'off'; renderShelf(); } }, 10000);
      db.collection('shelf').onSnapshot(qs => { clearTimeout(t); SHF.ready = true; SHF.status = 'ok'; SHF.people.clear(); for (const d of qs.docs) SHF.people.set(d.id, d.data().items || []); renderShelf(); }, e => { clearTimeout(t); SHF.ready = true; SHF.status = 'off'; renderShelf(); console.warn('shelf read', e); });
      db.collection('likes').onSnapshot(qs => { SHF.likes.clear(); for (const d of qs.docs) SHF.likes.set(d.id, d.data().pids || []); renderShelf(); }, () => { });
      $('#shelfBtn').classList.remove('hide'); document.body.classList.add('can-shelve');
    } catch (e) { console.warn('shelf off', e); }
    return;
  }
  try {
    const [db, user, assets] = await Promise.all([use('db'), use('user'), use('assets').catch(() => null)]);
    if (!db) return;
    SHF.db = db; SHF.assets = assets;
    SHF.me = user ? await user.id().catch(() => null) : null;
    // the artifact's owner may take any piece down; everyone else only their own
    SHF.owner = user && user.isOwner ? !!(await user.isOwner().catch(() => false)) : false;
    const t = setTimeout(() => { SHF.ready = true; if (SHF.status === 'loading') { SHF.status = 'off'; renderShelf(); } }, 10000);
    db.collection('shelf').onSnapshot(qs => {
      clearTimeout(t); SHF.ready = true; SHF.status = 'ok'; SHF.people.clear();
      for (const d of qs.docs) { const v = d.data() || {}; SHF.people.set(d.id, Array.isArray(v.items) ? v.items : []); }
      renderShelf();
    }, e => { clearTimeout(t); SHF.ready = true; SHF.status = 'off'; renderShelf(); console.warn('shelf read', e); });
    db.collection('likes').onSnapshot(qs => {
      SHF.likes.clear();
      for (const d of qs.docs) { const v = d.data() || {}; SHF.likes.set(d.id, Array.isArray(v.pids) ? v.pids.filter(p => typeof p === 'string') : []); }
      renderShelf();
    }, e => console.warn('likes read', e));
    SHF.ready = true;
    $('#shelfBtn').classList.remove('hide');
    if (SHF.assets && SHF.me) document.body.classList.add('can-shelve');
  } catch (e) { console.warn('shelf off', e); }
})();
window.__clay && (window.__clay.capture = capturePot);
