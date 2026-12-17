/* =============================================================================
   CLAY — a pottery wheel.
   Centre a lump of clay, open it, throw a pot by drawing its silhouette with
   your finger, cut it off with a wire, dip / pour / brush glazes that really
   run, fire it in a kiln and see it come out glossy.

   The pot is a surface of revolution rebuilt every frame from a radius
   profile. Glaze is a fluid simulated on the pot's own (u, v) surface grid:
   each cell holds how much of each glaze sits there and how much of it is
   still liquid; liquid glaze runs downhill along the wall, gathers into
   drips, pools in the bottom and sticks as it goes. In the kiln the thick
   parts melt again and run, and every cell is shaded from its glaze mixture,
   its thickness, the throwing rings under it and the clay body beneath.
   ========================================================================== */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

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
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0c0a09);
scene.fog = new THREE.FogExp2(0x0e0b0a, 0.03);
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 220);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.setPixelRatio(DPR);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.6, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null }, time: { value: 0 }, vig: { value: 1 }, grain: { value: .045 }, ca: { value: 1 },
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
      vec2 off = d * ca * .006 * (.3 + r2*2.);
      vec3 col = vec3(texture2D(tDiffuse, uv + off).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - off).b);
      float l = dot(col, vec3(.299,.587,.114));
      col = mix(col, col*vec3(.9,1.,1.08), (1.-smoothstep(0.,.5,l))*.35);          // teal in the shadows
      col = mix(col, col*vec3(1.07,1.,.9), smoothstep(.35,1.,l)*(.25+warm));        // amber in the lights
      col = mix(vec3(l), col, 1.08);                                                // a touch richer
      float v = smoothstep(1.25, .18, sqrt(r2)*1.15);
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
  bloom.setSize(w * DPR / 2, h * DPR / 2);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  grade.uniforms.aspect.value = w / h;
}
addEventListener('resize', resize);

/* environment: a dark room with a big warm four-pane window and a cool panel,
   so every glossy glaze carries the window in its highlight */
function makeEnv() {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 p; void main(){ vec3 c = mix(vec3(.03,.022,.018), vec3(.12,.095,.08), smoothstep(-.3,.7,p.y)); c += vec3(.25,.14,.07)*pow(max(0., dot(p, normalize(vec3(-.6,.5,.6)))), 6.); gl_FragColor = vec4(c,1.); }`,
  })));
  const pane = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); return m; };
  const win = new THREE.Group(); s.add(win);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 6.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .8, .58).multiplyScalar(2.6), side: THREE.DoubleSide }));
    m.position.set((i - .5) * 7.2, (j - .5) * 7.2, 0); win.add(m);
  }
  win.position.set(-24, 18, 20); win.lookAt(0, 0, 0);
  pane(16, 10, 30, 7, -22, [.45, .62, 1], 1.4);
  pane(40, 6, 0, -14, 30, [.5, .32, .2], .6);
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, .035).texture; pm.dispose();
  return t;
}
const envStudio = makeEnv();
scene.environment = envStudio;
scene.environmentIntensity = 0.9;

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
   kiln roar, cooling pings and a quiet generative pad.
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
    // wet clay squelch
    loops.squelch = noiseLoop('bandpass', 700, 1.3, wet, .25);
    // glaze pour
    loops.pour = noiseLoop('bandpass', 1100, 3, wet, .3);
    // kiln roar
    { const src = ctx.createBufferSource(); src.buffer = brownBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300;
      const g = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(dry); src.start();
      loops.roar = { g, f }; }
    pad();
  }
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
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = .8 + Math.random() * .4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t0 + a + d);
    const g = ctx.createGain(); env(g, a, vol, d, t0);
    src.connect(f); f.connect(g); g.connect(dry); const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(wet);
    src.start(t0, Math.random() * 2); src.stop(t0 + a + d + .05);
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
    const chords = [[50, 57, 64, 69], [47, 54, 62, 66], [45, 52, 59, 64], [48, 55, 62, 67]];
    let k = 0;
    const play = () => {
      if (!ctx) return;
      const t0 = ctx.currentTime;
      for (const m of chords[k % chords.length]) {
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = midi(m); o.detune.value = (Math.random() - .5) * 8;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.012, t0 + 3.5); g.gain.linearRampToValueAtTime(0, t0 + 11);
        o.connect(f); f.connect(g); g.connect(wet); g.connect(dry); o.start(t0); o.stop(t0 + 11.2);
      }
      if (Math.random() < .8) for (let i = 0; i < 3; i++) if (Math.random() < .6) bell(62 + SCALE[Math.floor(Math.random() * 7)], .025, 1.5 + i * 1.7 + Math.random());
      k++;
    };
    play(); padTimer = setInterval(play, 9000);
  }
  return {
    init, get ctx() { return ctx; },
    toggle() { on = !on; if (master) set(master.gain, on ? .9 : 0, .2); return on; },
    hum(speed) { if (!ctx) return; const s = clamp(speed / 7.5, 0, 1.4); set(loops.hum.g.gain, s * .07, .2); set(loops.hum.o1.frequency, 34 + s * 20, .3); set(loops.hum.o2.frequency, 68 + s * 40, .3); set(loops.hum.f.frequency, 120 + s * 120, .3); },
    squelch(a, b = 700) { if (!ctx) return; set(loops.squelch.g.gain, clamp(a, 0, 1) * .22, .05); set(loops.squelch.f.frequency, b, .1); },
    pour(a) { if (!ctx) return; set(loops.pour.g.gain, a * .16, .06); set(loops.pour.f.frequency, 800 + Math.random() * 900, .05); },
    roar(a) { if (!ctx) return; set(loops.roar.g.gain, a * .5, .3); set(loops.roar.f.frequency, 150 + a * 700, .3); if (Math.random() < a * .25) burst({ type: 'highpass', freq: 3000 + Math.random() * 4000, d: .01 + Math.random() * .02, vol: .05 * a, send: .1 }); },
    plip(p = 1) { tone(900 * p * (1 + Math.random() * .3), { a: .002, d: .09, vol: .07, glide: 2.2, send: .6 }); },
    drop(p = 1) { tone(420 * p, { a: .002, d: .07, vol: .06, glide: .5, send: .5 }); burst({ freq: 2200, q: 2, d: .05, vol: .04, send: .4 }); },
    thud() { tone(70, { a: .004, d: .5, vol: .55, glide: .55, send: .2 }); burst({ type: 'lowpass', freq: 500, d: .25, vol: .35, send: .25 }); burst({ freq: 1500, q: .8, a: .01, d: .3, vol: .12, send: .5, when: .02 }); },
    tok() { tone(520, { a: .001, d: .06, vol: .12, glide: .7, send: .3 }); burst({ freq: 3000, q: 3, d: .02, vol: .05 }); },
    zip() { burst({ freq: 900, q: 6, a: .02, d: .35, vol: .25, sweep: 4, send: .3 }); tone(1400, { type: 'sawtooth', a: .02, d: .3, vol: .02, glide: 1.6, send: .2 }); },
    shloop() { burst({ type: 'lowpass', freq: 400, a: .05, d: .5, vol: .3, sweep: 3, send: .5 }); tone(160, { a: .03, d: .4, vol: .12, glide: 2.2, send: .6 }); },
    splat() { burst({ freq: 1600 + Math.random() * 1200, q: 1.5, d: .06, vol: .08, send: .3 }); },
    ping() { const f = 2400 + Math.random() * 3800; tone(f, { a: .001, d: .6 + Math.random() * .8, vol: .028, send: 1 }); tone(f * 1.51, { a: .001, d: .3, vol: .01, send: 1 }); },
    chime(up = 0) { const base = 62 + up; [0, 4, 7, 12].forEach((s, i) => bell(base + s, .07, i * .09)); },
    swell() { [50, 57, 62, 66, 69, 74, 78].forEach((m, i) => bell(m, .06, i * .13)); },
    whoosh() { burst({ type: 'bandpass', freq: 300, q: .7, a: .4, d: .9, vol: .25, sweep: 5, send: .7 }); },
    door() { burst({ type: 'lowpass', freq: 220, a: .02, d: .7, vol: .4, send: .4 }); tone(55, { a: .01, d: .8, vol: .3, glide: .7 }); },
  };
})();

/* =============================================================================
   THE STUDIO — late light through a window, leaves moving outside, dust in
   the beam, a teal splash pan and a machined wheel head.
   ========================================================================== */
const studio = new THREE.Group(); scene.add(studio);
const FLOOR_Y = -2.3;

const woodTex = canvasTex(1024, 1024, (g, w, h) => {
  const r = mulberry(7);
  for (let p = 0; p < 8; p++) {
    const x0 = p * 128, base = [58 + r() * 18, 37 + r() * 10, 24 + r() * 8];
    g.fillStyle = `rgb(${base.map(Math.round)})`; g.fillRect(x0, 0, 128, h);
    for (let k = 0; k < 70; k++) {
      g.strokeStyle = `rgba(${r() < .5 ? '20,10,5' : '120,80,50'},${.05 + r() * .12})`; g.lineWidth = .5 + r() * 2;
      g.beginPath(); let x = x0 + r() * 128; g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 32) { x += (r() - .5) * 3; g.lineTo(clamp(x, x0 + 1, x0 + 127), y); } g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x0, 0, 2, h);
    const cut = r() * h; g.fillRect(x0, cut, 128, 2);
  }
});
woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(5, 5);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: woodTex, roughness: .62, metalness: 0, color: 0xb8a89a }));
floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR_Y; floor.receiveShadow = true; studio.add(floor);

const plasterTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#8a7a6c'; g.fillRect(0, 0, w, h); const r = mulberry(3);
  for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, s = 4 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, s); const l = r() < .5 ? '60,50,42' : '170,155,140'; gr.addColorStop(0, `rgba(${l},${.03 + r() * .05})`); gr.addColorStop(1, `rgba(${l},0)`); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
});
plasterTex.wrapS = plasterTex.wrapT = THREE.RepeatWrapping; plasterTex.repeat.set(4, 2);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 34), new THREE.MeshStandardMaterial({ map: plasterTex, roughness: .95 }));
wall.position.set(0, FLOOR_Y + 17, -13); wall.receiveShadow = true; studio.add(wall);

/* shelves of pots in the back, catching the rim light */
{
  const plankM = new THREE.MeshStandardMaterial({ color: 0x4a3122, roughness: .7, map: woodTex });
  const shelfPots = [
    ['#2f5d6b', [[.0, 0], [.42, .05], [.55, .5], [.38, 1.1], [.22, 1.35], [.26, 1.45]]],
    ['#c8bca8', [[0, 0], [.5, .04], [.62, .3], [.7, .6], [.66, .7]]],
    ['#7b2318', [[0, 0], [.35, .04], [.42, .9], [.45, 1.6], [.42, 1.68]]],
    ['#d9a05a', [[0, 0], [.4, .05], [.6, .45], [.45, .95], [.2, 1.1], [.24, 1.18]]],
    ['#1c1714', [[0, 0], [.55, .03], [.75, .2], [.8, .3]]],
    ['#6c8a64', [[0, 0], [.3, .05], [.5, .5], [.48, .9], [.32, 1.3], [.36, 1.4]]],
  ];
  for (let s = 0; s < 2; s++) {
    const y = FLOOR_Y + 3.4 + s * 2.4, x0 = 7.5;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(9, .14, 1.4), plankM); plank.position.set(x0, y, -11.8); plank.receiveShadow = true; studio.add(plank);
    for (let i = 0; i < 4; i++) {
      const [col, prof] = shelfPots[(i + s * 3) % shelfPots.length];
      const m = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([x, yy]) => new THREE.Vector2(x, yy)), 40),
        new THREE.MeshPhysicalMaterial({ color: col, roughness: .3, clearcoat: .8, clearcoatRoughness: .15 }));
      m.position.set(x0 - 3.3 + i * 2.1 + (s ? .7 : 0), y + .07, -11.7); m.scale.setScalar(.95 + (i % 2) * .2); m.castShadow = true; studio.add(m);
    }
  }
}

/* window light with leaves swaying outside, projected through the spot */
const goboCanvas = document.createElement('canvas'); goboCanvas.width = goboCanvas.height = 256;
const gg = goboCanvas.getContext('2d');
const goboTex = new THREE.CanvasTexture(goboCanvas); goboTex.colorSpace = THREE.SRGBColorSpace;
const leaves = []; { const r = mulberry(11); for (let i = 0; i < 46; i++) { const a = r() * TAU, d = .32 + r() * .5; leaves.push({ x: 128 + Math.cos(a) * d * 128, y: 128 + Math.sin(a) * d * 128 - 30, rx: 6 + r() * 12, ry: 3 + r() * 6, rot: r() * 3, ph: r() * 9, amp: 3 + r() * 7 }); } }
const canFilter = 'filter' in gg;
function drawGobo(t, wind = 1) {
  gg.filter = 'none'; gg.fillStyle = '#000'; gg.fillRect(0, 0, 256, 256);
  if (canFilter) gg.filter = 'blur(5px)';
  gg.fillStyle = '#fff6ea'; const L = 18, R = 238, bar = 8;
  const xs = [L, 78, 178, R], ys = [L, 78, 178, R];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) gg.fillRect(xs[i] + bar / 2, ys[j] + bar / 2, xs[i + 1] - xs[i] - bar, ys[j + 1] - ys[j] - bar);
  gg.fillStyle = 'rgba(0,0,0,.82)';
  for (const l of leaves) {
    const sw = Math.sin(t * .7 * wind + l.ph) * l.amp + Math.sin(t * 1.9 * wind + l.ph * 2) * l.amp * .3;
    gg.beginPath(); gg.ellipse(l.x + sw, l.y + sw * .4, l.rx, l.ry, l.rot + sw * .03, 0, TAU); gg.fill();
  }
  gg.filter = 'none';
  goboTex.needsUpdate = true;
}
drawGobo(0);

const key = new THREE.SpotLight(0xffd6a8, 5.2, 0, .42, .55, 0);
key.position.set(-8.5, 11, 7.5); key.target.position.set(0, .6, 0);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.00015; key.shadow.normalBias = .03; key.shadow.radius = 5;
key.shadow.camera.near = 6; key.shadow.camera.far = 40;
key.map = goboTex;
scene.add(key, key.target);
const rim = new THREE.SpotLight(0xa8c4ff, 5, 0, .5, .8, 0); rim.position.set(6.5, 5.5, -7); rim.target.position.set(0, 1, 0); scene.add(rim, rim.target);
const rim2 = new THREE.SpotLight(0xffb089, 3.5, 0, .5, .9, 0); rim2.position.set(-7, 3, -6); rim2.target.position.set(0, 1, 0); scene.add(rim2, rim2.target);
const hemi = new THREE.HemisphereLight(0x6a5c52, 0x24170f, .32); scene.add(hemi);
const bounce = new THREE.PointLight(0xff9a62, .35, 0, 0); bounce.position.set(1.5, -1, 5); scene.add(bounce);

/* the beam — soft additive cone from the window, and dust drifting in it */
const beamDir = new THREE.Vector3().subVectors(key.target.position, key.position).normalize();
const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 6.8, 22, 48, 1, true).translate(0, -11, 0), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { time: { value: 0 }, k: { value: 1 } },
  vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vW;
    void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform float time, k; varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vW;
    void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
      float along = smoothstep(0., .2, vUv.y) * smoothstep(1., .7, vUv.y);
      float n = .65 + .35*sin(vW.x*1.3 + time*.4)*sin(vW.y*.9 - time*.3 + vW.z);
      gl_FragColor = vec4(vec3(1., .78, .52) * f * along * n * .05 * k, 1.); }`,
}));
beam.position.copy(key.position); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), beamDir);
studio.add(beam);

const DUST = 700;
const dust = (() => {
  const g = new THREE.BufferGeometry(), p = new Float32Array(DUST * 3), s = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) { p[i * 3] = rr(-9, 6); p[i * 3 + 1] = rr(-2, 10); p[i * 3 + 2] = rr(-6, 8); s[i] = rnd(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, src: { value: key.position }, dir: { value: beamDir }, px: { value: DPR }, k: { value: 1 }, col: { value: new THREE.Color(1, .82, .6) } },
    vertexShader: `attribute float seed; uniform float time, px; uniform vec3 src, dir; varying float vB; varying float vS;
      void main(){ vec3 p = position;
        p += vec3(sin(time*.11 + seed*40.)*1.1, sin(time*.07 + seed*17.)*.8 + time*.03*(seed-.4), cos(time*.09 + seed*29.)*1.1);
        p.y = mod(p.y + 2., 12.) - 2.;
        vec3 d = p - src; float t = dot(d, dir); float r = length(d - dir*t); float rad = .8 + t*.28;
        vB = smoothstep(rad, rad*.35, r) * smoothstep(2., 6., t) * (.4 + .6*sin(time*1.3 + seed*60.)*.5 + .3);
        vS = seed;
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
        gl_PointSize = (1.2 + seed*2.6) * px * (14. / -mv.z); }`,
    fragmentShader: `uniform float k; uniform vec3 col; varying float vB; varying float vS; void main(){ vec2 c = gl_PointCoord - .5; float a = smoothstep(.5, .0, length(c)); gl_FragColor = vec4(col * a * vB * (.5 + vS) * k, 1.); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts); return pts;
})();

/* ---------- the wheel ---------- */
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
    g.fillStyle = '#d8d3cb'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(0,0,0,${.02 + rnd() * .04})`; g.lineWidth = .6; g.beginPath(); g.arc(256, 256, rnd() * 256, 0, TAU); g.stroke(); }
    const r = mulberry(5);
    for (let i = 0; i < 9; i++) {
      const a0 = r() * TAU, len = .3 + r() * 1.4, rad = 60 + r() * 180;
      g.strokeStyle = `rgba(${clayCol.map(v => Math.round(v * 255)).join(',')},${.25 + r() * .45})`; g.lineWidth = 3 + r() * 16; g.lineCap = 'round';
      g.beginPath(); g.arc(256, 256, rad, a0, a0 + len); g.stroke();
    }
  });
  headTop.map = headSmudge; headTop.needsUpdate = true;
}
const headTop = new THREE.MeshPhysicalMaterial({ color: 0xa8a198, metalness: 1, roughness: .34, anisotropy: .8, anisotropyMap: anisoTex, envMapIntensity: .6 });
const headSide = new THREE.MeshStandardMaterial({ color: 0x8e8981, metalness: 1, roughness: .38 });
const head = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, .2, 128).translate(0, -.1, 0), [headSide, headTop, headSide]);
head.receiveShadow = true; head.castShadow = true; wheel.add(head);
paintHead(hx('#7a3a24'));

const panTex = canvasTex(1024, 256, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  const r = mulberry(9);
  for (let i = 0; i < 900; i++) { const y = h - Math.pow(r(), 2.2) * h * .9, x = r() * w, s = .6 + r() * 4; g.fillStyle = `rgba(150,110,85,${.1 + r() * .35})`; g.beginPath(); g.ellipse(x, y, s * 1.8, s, 0, 0, TAU); g.fill(); }
  const gr = g.createLinearGradient(0, h, 0, h * .55); gr.addColorStop(0, 'rgba(140,100,75,.55)'); gr.addColorStop(1, 'rgba(140,100,75,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const panProf = [[2.35, -.4], [3.25, -.42], [3.42, -.36], [3.52, -.1], [3.6, .28], [3.66, .4], [3.76, .44], [3.84, .38], [3.8, .2], [3.7, -.2], [3.6, -.8]].map(([x, y]) => new THREE.Vector2(x, y));
const pan = new THREE.Mesh(new THREE.LatheGeometry(panProf, 160), new THREE.MeshPhysicalMaterial({ color: 0x17565a, map: panTex, roughness: .5, clearcoat: .35, clearcoatRoughness: .3, envMapIntensity: .45, side: THREE.DoubleSide }));
pan.receiveShadow = true; pan.castShadow = true; wheel.add(pan);
const body = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.1, 1.6, 64), new THREE.MeshStandardMaterial({ color: 0x1a1d1f, roughness: .55, metalness: .3 }));
body.position.y = -1.45; body.receiveShadow = true; wheel.add(body);
const spinner = new THREE.Group(); scene.add(spinner);     // turns with the wheel; the pot lives in it
const wob = new THREE.Group(); spinner.add(wob);          // off-centre wobble and squash

/* centring ring painted on the wheel head */
const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.1, 160, 1), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { prog: { value: 0 }, glow: { value: 0 }, op: { value: 0 } },
  vertexShader: `varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float prog, glow, op; varying vec2 p;
    void main(){ float a = fract(atan(p.x, p.y)/6.2831853 + 1.); float r = length(p); float e = sin(clamp((r-1.)/.1,0.,1.)*3.14159);
      float on = smoothstep(prog, prog-.004, a);
      vec3 c = mix(vec3(.25,.2,.16)*.6, vec3(1.,.72,.38)*1.6, on) + vec3(1.,.85,.6)*glow*2.;
      gl_FragColor = vec4(c*e*op, 1.); }`,
}));
ring.rotation.x = -Math.PI / 2; ring.position.y = .006; scene.add(ring);

/* ---------- the cutting wire ---------- */
const wire = new THREE.Group();
{
  const w = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 6.4, 6), new THREE.MeshStandardMaterial({ color: 0xd9d4cc, metalness: 1, roughness: .25 }));
  w.rotation.z = Math.PI / 2; wire.add(w);
  const tm = new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: .5 });
  for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.CapsuleGeometry(.07, .5, 6, 12), tm); t.position.x = s * 3.3; t.castShadow = true; wire.add(t); }
  wire.position.set(0, .03, 3); wire.visible = false; scene.add(wire);
}

/* =============================================================================
   KILN — firebrick, glowing coils, a shelf; and a photo plinth for the end.
   ========================================================================== */
const kiln = new THREE.Group(); kiln.visible = false; scene.add(kiln);
const brickTex = canvasTex(512, 512, (g, w, h) => {
  const r = mulberry(21); g.fillStyle = '#3a2a1f'; g.fillRect(0, 0, w, h);
  const bh = 42, bw = 128;
  for (let row = 0; row * bh < h; row++) for (let col = -1; col * bw < w; col++) {
    const x = col * bw + (row % 2) * bw / 2 + 3, y = row * bh + 3, l = 175 + r() * 50;
    g.fillStyle = `rgb(${l},${l * .86},${l * .68})`; g.fillRect(x, y, bw - 6, bh - 6);
    const gr = g.createRadialGradient(x + r() * bw, y + r() * bh, 0, x + bw / 2, y + bh / 2, bw * .8); gr.addColorStop(0, `rgba(40,25,15,${r() * .35})`); gr.addColorStop(1, 'rgba(40,25,15,0)'); g.fillStyle = gr; g.fillRect(x, y, bw - 6, bh - 6);
    for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(90,60,40,${r() * .3})`; g.fillRect(x + r() * (bw - 8), y + r() * (bh - 8), 1.5, 1.5); }
  }
});
brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping; brickTex.repeat.set(7, 3);
const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, emissiveMap: brickTex, emissive: 0x000000, roughness: .95, side: THREE.BackSide });
const chamber = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 9, 64, 1, true), brickMat); chamber.position.y = 2.6; kiln.add(chamber);
const kfloor = new THREE.Mesh(new THREE.CircleGeometry(5, 64), new THREE.MeshStandardMaterial({ map: brickTex, emissiveMap: brickTex, emissive: 0, roughness: .95 }));
kfloor.rotation.x = -Math.PI / 2; kfloor.position.y = -1.6; kiln.add(kfloor);
const coilMat = new THREE.MeshStandardMaterial({ color: 0x5a5048, emissive: 0x000000, roughness: .5, metalness: .6 });
for (const cy of [-.6, 1.4, 3.4, 5.4]) {
  const pts = []; const turns = 150;
  for (let i = 0; i <= 1800; i++) { const t = i / 1800, a = Math.PI - .55 + t * (Math.PI + 1.1), c = t * turns * TAU; const R = 4.78 + Math.cos(c) * .09; pts.push(new THREE.Vector3(Math.cos(a) * R, cy + Math.sin(c) * .09, Math.sin(a) * R)); }
  const curve = new THREE.CatmullRomCurve3(pts, false);
  kiln.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 1800, .022, 5, false), coilMat));
}
const kshelf = new THREE.Mesh(new THREE.BoxGeometry(6, .2, 6), new THREE.MeshStandardMaterial({ color: 0xbfae94, roughness: .9, emissive: 0, map: plasterTex }));
kshelf.position.y = -.1; kshelf.receiveShadow = true; kiln.add(kshelf);
for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, 1.4, 12), kshelf.material); p.position.set(x, -.9, z); kiln.add(p); }
const kLights = [new THREE.PointLight(0xff7a30, 0, 0, 0), new THREE.PointLight(0xff5a20, 0, 0, 0), new THREE.PointLight(0xffa060, 0, 0, 0)];
kLights[0].position.set(3, 3.5, 2.5); kLights[1].position.set(-3.2, 1, -1); kLights[2].position.set(0, 6, -3);
kLights.forEach(l => kiln.add(l));
const EMB = 260;
const embers = (() => {
  const g = new THREE.BufferGeometry(), p = new Float32Array(EMB * 3), s = new Float32Array(EMB);
  for (let i = 0; i < EMB; i++) { const a = rnd() * TAU, r = 1 + rnd() * 3.6; p[i * 3] = Math.cos(a) * r; p[i * 3 + 1] = rr(-1.5, 7); p[i * 3 + 2] = Math.sin(a) * r; s[i] = rnd(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, heat: { value: 0 }, px: { value: DPR } },
    vertexShader: `attribute float seed; uniform float time, heat, px; varying float vA;
      void main(){ vec3 p = position; float t = time*(.25 + seed*.5);
        p.y = mod(p.y + t*2. + 1.5, 9.) - 1.5; p.x += sin(t*3. + seed*30.)*.25; p.z += cos(t*2.3 + seed*20.)*.25;
        vA = heat * smoothstep(-1.5, 0., p.y) * smoothstep(7.5, 4., p.y) * (.5 + .5*sin(time*9. + seed*90.));
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = (1.5 + seed*3.) * px * 10. / -mv.z; }`,
    fragmentShader: `varying float vA; void main(){ float a = smoothstep(.5,0.,length(gl_PointCoord-.5)); gl_FragColor = vec4(vec3(1.,.55,.18)*a*vA*2., 1.); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; kiln.add(pts); return pts;
})();

/* photo set */
const photo = new THREE.Group(); photo.visible = false; scene.add(photo);
const stoneTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#d9cfc0'; g.fillRect(0, 0, w, h); const r = mulberry(31);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${r() < .5 ? '120,100,80' : '255,250,240'},${r() * .12})`; const s = r() * 3; g.fillRect(r() * w, r() * h, s, s * (.5 + r() * 3)); }
  for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(150,130,105,${.08 + r() * .12})`; g.lineWidth = 1 + r() * 3; g.beginPath(); let y = r() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 16) { y += (r() - .5) * 6; g.lineTo(x, y); } g.stroke(); }
});
const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 2.2, 96), new THREE.MeshStandardMaterial({ map: stoneTex, roughness: .8, color: 0x8f877d }));
plinth.position.y = -1.1; plinth.receiveShadow = true; plinth.castShadow = true; photo.add(plinth);
const cycMat = new THREE.MeshStandardMaterial({ color: 0x334455, roughness: 1 });
const cyc = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 40, 64, 1, true, Math.PI * .5, Math.PI), cycMat);
cyc.material.side = THREE.BackSide; cyc.position.set(0, 14, 0); photo.add(cyc);
const cycFloor = new THREE.Mesh(new THREE.CircleGeometry(18, 96), cycMat); cycFloor.rotation.x = -Math.PI / 2; cycFloor.position.y = -2.2; cycFloor.receiveShadow = true; photo.add(cycFloor);
const sweepLight = new THREE.DirectionalLight(0xffffff, 0); sweepLight.position.set(5, 6, 5); photo.add(sweepLight);

/* =============================================================================
   MATERIALS — clay bodies and glazes (colours in sRGB)
   raw: how the unfired glaze looks (chalky); thin / thick: fired colour where
   the glaze breaks thin over edges and where it pools deep; vari: the colour
   its streaks and variegation run to.
   ========================================================================== */
const CLAYS = [
  { id: 'terracotta', wet: '#6c2c19', dry: '#b4724f', bisque: '#c4825f', fired: '#a9472a', flash: '#7a2812', speck: .12, speckCol: '#4a1a0c' },
  { id: 'stoneware', wet: '#52483f', dry: '#bcae99', bisque: '#e3d6c1', fired: '#cba982', flash: '#c56b33', speck: .35, speckCol: '#3e2a1e' },
  { id: 'porcelain', wet: '#8b8882', dry: '#e9e6df', bisque: '#f5f2eb', fired: '#f8f6f1', flash: '#efe4d2', speck: 0, speckCol: '#9a9a9a' },
  { id: 'speckled', wet: '#57514b', dry: '#bbb2a4', bisque: '#ded6c9', fired: '#ccbba2', flash: '#b98756', speck: 1, speckCol: '#24180f' },
  { id: 'black', wet: '#231e1b', dry: '#5a524b', bisque: '#6c645d', fired: '#2a221e', flash: '#3d2b20', speck: .25, speckCol: '#9c8b78' },
].map(c => ({ ...c, wetC: hx(c.wet), dryC: hx(c.dry), bisqueC: hx(c.bisque), firedC: hx(c.fired), flashC: hx(c.flash), speckC: hx(c.speckCol) }));

const GLAZES = [
  { id: 'Satin White', name: 'Milk', raw: '#f1eee7', thin: '#c4b39c', thick: '#f4f1ea', vari: '#e2dace', varAmt: .25, opacity: .85, rough: .4, gloss: .25, flow: .45, depth: .7 },
  { id: 'Shino', name: 'Shino', raw: '#efe7dc', thin: '#cf6630', thick: '#f0e1cc', vari: '#e8a273', varAmt: .6, opacity: .72, rough: .32, gloss: .4, flow: .5, depth: .95 },
  { id: 'Honey Rutile', name: 'Honey', raw: '#dccaa6', thin: '#ebb558', thick: '#8c4510', vari: '#4f84ad', varAmt: .5, opacity: .35, rough: .06, gloss: 1, flow: 1.05, depth: 1, crystal: 1 },
  { id: 'Ash', name: 'Ash', raw: '#ccc6ab', thin: '#c29a40', thick: '#5f8226', vari: '#b8c64e', varAmt: .55, opacity: .4, rough: .1, gloss: .85, flow: 1.8, depth: 1.1 },
  { id: 'Celadon', name: 'Celadon', raw: '#d0d5c9', thin: '#c2dac7', thick: '#4b8c7c', vari: '#357566', varAmt: .25, opacity: .22, rough: .05, gloss: 1, flow: .95, depth: 1 },
  { id: 'Chun Blue', name: 'Moon', raw: '#d4dbe4', thin: '#3e5288', thick: '#8db6e6', vari: '#bb8fd2', varAmt: .38, opacity: .78, rough: .09, gloss: .95, flow: 1.3, depth: 1 },
  { id: 'Floating Blue', name: 'Tide', raw: '#bdb9b0', thin: '#7d6a44', thick: '#1c4a8c', vari: '#5aa0c6', varAmt: .62, opacity: .7, rough: .07, gloss: 1, flow: 1.15, depth: .9 },
  { id: 'Oxblood', name: 'Oxblood', raw: '#adbaad', thin: '#d9bca9', thick: '#760917', vari: '#b5192e', varAmt: .35, opacity: .45, rough: .05, gloss: 1, flow: 1.3, depth: 1 },
  { id: 'Tenmoku', name: 'Tenmoku', raw: '#9b8270', thin: '#9c4516', thick: '#120b08', vari: '#5e2a10', varAmt: .4, opacity: .9, rough: .05, gloss: 1, flow: .9, depth: .75 },
].map(g => {
  // unfired glaze reads as a chalky pastel of what it will become
  const thinC = hx(g.thin), thickC = hx(g.thick), variC = hx(g.vari), mid = mix3(mix3(thinC, thickC, .62), variC, .15);
  const l = .3 * mid[0] + .59 * mid[1] + .11 * mid[2], des = mix3(mid, [l, l, l], .3);
  const rawC = mix3(mix3(des, [.93, .91, .87], .42), hx(g.raw), .15);
  return { crystal: 0, speck: 0, ...g, rawC, thinC, thickC, variC };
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
const FOOT = .035, TMIN = .085;
const pot = { R: new Float32Array(N), H: 1.3, T: .45, F: .3, depth: 0, open: 0, dome: .6, wob: 1, irr: 1, V0: 0 };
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
  const ry = lerp(pot.dome, Math.min((Rt - Rit) / 2, .5), q), aEnd = Math.PI * (.5 + .5 * q);
  for (let k = 0; k < RIM; k++) { const a = aEnd * (k + .5) / RIM; push(cx + rx * Math.cos(a), H + ry * Math.sin(a)); }
  const ex = cx + rx * Math.cos(aEnd), ey = H + ry * Math.sin(aEnd);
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
const SIN = new Float32Array(K + 1), COS = new Float32Array(K + 1), LUMP = new Float32Array(VC);
for (let k = 0; k <= K; k++) { const t = k / K * TAU; SIN[k] = Math.sin(t); COS[k] = Math.cos(t); }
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
function updatePotGeometry() {
  buildProfile();
  const irr = pot.irr;
  for (let j = 0; j < P; j++) {
    const r0 = pr[j], y = py[j], nr = pnr[j], ny = pny[j];
    for (let k = 0; k <= K; k++) {
      const v = j * (K + 1) + k, o = v * 3;
      const r = irr > 0 ? r0 * (1 + irr * LUMP[v]) : r0;
      posA[o] = r * SIN[k]; posA[o + 1] = y; posA[o + 2] = r * COS[k];
      nrmA[o] = nr * SIN[k]; nrmA[o + 1] = ny; nrmA[o + 2] = nr * COS[k];
    }
  }
  if (irr > .002) potGeo.computeVertexNormals();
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
const ridgeBase = new Float32Array(CELLS), ridgeAmp = new Float32Array(SH), latF = new Int8Array(CELLS);
const rowR = new Float32Array(SH), rowY = new Float32Array(SH), rowDs = new Float32Array(SH), rowGv = new Float32Array(SH);
const rowWax = new Uint8Array(SH), rowStop = new Uint8Array(SH);
let speckSeed = 0;
{
  const r = mulberry(99);
  let phase = 0; const rph = new Float32Array(SH);
  for (let j = 0; j < SH; j++) { const v = (j + .5) / SH; phase += (v < .46 ? 1 / 7.5 : v < .54 ? 0 : v < .9 ? 1 / 6.5 : 1 / 5) * (.75 + .5 * vnoise(j * .13, 3, 7)); rph[j] = phase; }
  for (let j = 0; j < SH; j++) {
    const v = (j + .5) / SH;
    for (let i = 0; i < SW; i++) {
      const c = j * SW + i, a = i / SW * TAU, cx = Math.cos(a), sy = Math.sin(a);
      nBlot[c] = fbm(cx * 1.6 + 3, sy * 1.6, v * 7, 4);
      nStreak[c] = fbm(cx * 7 + 11, sy * 7, v * 1.3, 3);
      nStreak2[c] = fbm(cx * 13, sy * 13 + 4, v * 2.2 + 9, 2);
      nFine[c] = r();
      const sp = r(); speckF[c] = sp > .992 ? 1 : sp > .985 ? .5 : 0;
      crystF[c] = Math.pow(smooth(.62, .8, fbm(cx * 18, sy * 18, v * 26 + 3, 2)), 2);
      ridgeBase[c] = Math.sin(TAU * (rph[j] + .05 * a / TAU * 0) + (nBlot[c] - .5) * 1.2);
      const l = fbm(cx * 30, sy * 30, v * 4, 2); latF[c] = l > .62 ? 1 : l < .38 ? -1 : 0;
    }
    ridgeAmp[j] = .35 + .3 * vnoise(j * .05, 8, 1);
  }
}
const colData = new Uint8Array(CELLS * 4), surfData = new Uint8Array(CELLS * 4), coatData = new Uint8Array(CELLS * 4);
const mkTex = (d, srgb) => { const t = new THREE.DataTexture(d, SW, SH, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
const colTex = mkTex(colData, true), surfTex = mkTex(surfData, false), coatTex = mkTex(coatData, false);

const potMat = new THREE.MeshPhysicalMaterial({
  map: colTex, roughnessMap: surfTex, bumpMap: surfTex, bumpScale: 2.2, clearcoatMap: coatTex, clearcoatRoughnessMap: coatTex,
  roughness: 1, metalness: 0, clearcoat: 1, clearcoatRoughness: 1, envMapIntensity: 1, emissive: 0x000000,
});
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
    rowWax[j] = v < .46 && rowY[j] < .13 ? 1 : 0;
    rowStop[j] = v < .46 && rowY[j] < .075 ? 1 : 0;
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
/* in the kiln: the thick parts melt and become liquid again */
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
      const vary = 1 + blot * .16 + ridge * .03 * (1 - wet);
      br *= vary; bg *= vary; bb *= vary;
      const sp = speckF[c] * (cl.speck > .5 ? 1 : cl.speck * 1.5) * (nFine[c] < cl.speck + .05 ? 1 : 0);
      if (sp > 0) { const k = sp * (.55 + .4 * dryness); br = lerp(br, sc[0], k); bg = lerp(bg, sc[1], k); bb = lerp(bb, sc[2], k); }
      let rough = lerp(.42, lerp(.88, .8, fz), dryness), coat = wet * .3, ccr = .22, bump = .5 + ridge * (.28 - .1 * dryness);
      let R = br, Gc = bg, B = bb;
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
        let gbump = .5 + ridge * .28 * (1 - cover * .4) + Math.min(t, 2) * .2;
        if (fz > 0) {
          fired(c, t, inv, base, ridge, fr, fg, fb, sp, cl);
          gr = lerp(gr, _c[0], fz); gg = lerp(gg, _c[1], fz); gb = lerp(gb, _c[2], fz);
          grough = lerp(grough, _f.rough, fz); gcoat = lerp(gcoat, _f.coat, fz); gccr = lerp(gccr, .1, fz);
          gbump = lerp(gbump, _f.bump, fz);
        }
        R = gr; Gc = gg; B = gb; rough = grough; coat = gcoat; ccr = gccr; bump = gbump;
      }
      colData[o] = clamp(R, 0, 1) * 255; colData[o + 1] = clamp(Gc, 0, 1) * 255; colData[o + 2] = clamp(B, 0, 1) * 255; colData[o + 3] = 255;
      surfData[o] = clamp(bump, 0, 1) * 255; surfData[o + 1] = clamp(rough, 0, 1) * 255; surfData[o + 3] = 255;
      coatData[o] = clamp(coat, 0, 1) * 255; coatData[o + 1] = clamp(ccr, 0, 1) * 255; coatData[o + 3] = 255;
    }
  }
  colTex.needsUpdate = surfTex.needsUpdate = coatTex.needsUpdate = true;
  texDirty = false;
}
/* fired glaze: thin where it breaks over ridges and rims, deep where it
   pools, streaked, crystalline, opalescent where two glazes overlap, and
   see-through to the clay where the glaze is transparent */
const _f = { rough: 0, coat: 0, bump: 0 };
function fired(c, t, inv, base, ridge, br, bg, bb, sp, cl) {
  const te = t * (1 - .45 * ridge);
  let r = 0, g = 0, b = 0, ro = 0, gl = 0, op = 0, cry = 0, maxf = 0;
  const st = nStreak[c], st2 = nStreak2[c];
  for (let k = 0; k < G; k++) {
    const f = amt[base + k] * inv; if (f < .002) continue;
    const z = GLAZES[k]; if (f > maxf) maxf = f;
    const d = smooth(.05, .95 * z.depth, te);
    let cr = lerp(z.thinC[0], z.thickC[0], d), cg = lerp(z.thinC[1], z.thickC[1], d), cb = lerp(z.thinC[2], z.thickC[2], d);
    const vv = smooth(.42, .72, st + (st2 - .5) * .3) * z.varAmt * (.35 + .65 * d);
    cr = lerp(cr, z.variC[0], vv); cg = lerp(cg, z.variC[1], vv); cb = lerp(cb, z.variC[2], vv);
    r += f * cr; g += f * cg; b += f * cb; ro += f * z.rough; gl += f * z.gloss; op += f * z.opacity; cry += f * z.crystal;
  }
  const m = 1 - maxf;
  if (m > .1) {   // overlap: milky, opalescent streaks where glazes mingle
    const o = smooth(.1, .45, m) * (.35 + .9 * smooth(.35, .75, st2)) * .75;
    const lum = .3 * r + .59 * g + .11 * b;
    r = lerp(r, r * .45 + .5 * (.55 + lum * .6), o); g = lerp(g, g * .45 + .6 * (.55 + lum * .6), o); b = lerp(b, b * .45 + .78 * (.55 + lum * .6), o);
  }
  if (cry > 0) { const k = crystF[c] * cry * smooth(.4, 1, te) * .85; r = lerp(r, 1, k * .95); g = lerp(g, .82, k * .95); b = lerp(b, .5, k * .95); }
  // transparency: thin or clear glaze takes the colour of the clay under it
  const bl = (.3 * br + .59 * bg + .11 * bb) / .8;
  const tr = 1 - op;
  r = lerp(r, r * br / Math.max(bl, .2) * .95, tr * .8); g = lerp(g, g * bg / Math.max(bl, .2) * .95, tr * .8); b = lerp(b, b * bb / Math.max(bl, .2) * .95, tr * .8);
  const cover = smooth(0, lerp(.7, .14, op), te);
  const pool = 1 - .22 * smooth(.9, 1.9, t) * tr;
  r = lerp(br, r * pool, cover); g = lerp(bg, g * pool, cover); b = lerp(bb, b * pool, cover);
  if (sp > 0 && cl.speck > .3) { const k = sp * .8 * (1 - .4 * op); r = lerp(r, cl.speckC[0] * .8, k); g = lerp(g, cl.speckC[1] * .7, k); b = lerp(b, cl.speckC[2] * .6, k); }
  _c[0] = r; _c[1] = g; _c[2] = b;
  _f.rough = lerp(.8, Math.max(ro, .14), cover); _f.coat = gl * cover; _f.bump = .5 + ridge * .28 * (1 - cover * .75) + Math.min(t, 2) * .16;
}
function clearGlaze() { amt.fill(0); tot.fill(0); mob.fill(0); wetG.fill(0); glazeLive = false; texDirty = true; }

/* =============================================================================
   PARTICLES — slip flung off the wheel, water, glaze droplets
   ========================================================================== */
const PMAX = 600;
const parts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshPhysicalMaterial({ roughness: .2, clearcoat: 1, clearcoatRoughness: .08 }), PMAX);
parts.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PMAX * 3), 3);
parts.frustumCulled = false; parts.count = 0; scene.add(parts);
const plist = [];
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s3 = new THREE.Vector3(), _p3 = new THREE.Vector3(), _col = new THREE.Color();
function spawn(o) { if (plist.length >= PMAX) plist.shift(); o.life ??= 2; o.g ??= 1; o.col = _col.setRGB(...o.c, THREE.SRGBColorSpace).clone(); plist.push(o); }
function updateParticles(dt) {
  for (let i = plist.length - 1; i >= 0; i--) {
    const p = plist[i]; p.life -= dt;
    if (p.to) {           // glaze droplet flying to a point on the pot
      p.t += dt / p.dur; const k = Math.min(1, p.t);
      p.x = lerp(p.from.x, p.to.x, k); p.y = lerp(p.from.y, p.to.y, k) + Math.sin(k * Math.PI) * .5; p.z = lerp(p.from.z, p.to.z, k);
      if (k >= 1) { p.hit && p.hit(); plist.splice(i, 1); continue; }
    } else {
      p.vy -= 9.8 * p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.floor !== undefined && p.y < p.floor) { if (p.onFloor) p.onFloor(p); plist.splice(i, 1); continue; }
    }
    if (p.life <= 0) plist.splice(i, 1);
  }
  const n = plist.length;
  for (let i = 0; i < n; i++) {
    const p = plist[i], s = p.s * (p.to ? 1 : Math.min(1, p.life * 3));
    _p3.set(p.x, p.y, p.z); _s3.set(s, s * (p.stretch ? 1 + Math.min(2.5, Math.abs(p.vy) * .25) : 1), s);
    _m4.compose(_p3, _q, _s3); parts.setMatrixAt(i, _m4); parts.setColorAt(i, p.col);
  }
  parts.count = n; parts.instanceMatrix.needsUpdate = true; parts.instanceColor.needsUpdate = true;
}

/* =============================================================================
   STATE
   ========================================================================== */
let stage = 'none', stageT = 0, time = 0, frameN = 0;
let S = {};
let spin = 0, wheelV = 0, wheelTarget = 0, wheelLam = 1.6;
let geoDirty = true, sq = 0, sqv = 0;
let clayIdx = 0, kilnMax = 1240, fogBase = .03;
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
  return h ? { u: h.uv.x, v: h.uv.y, point: h.point.clone() } : null;
}
const _sp = new THREE.Vector3();
function sp(x, y) { camRight(); _sp.copy(_right).multiplyScalar(x); _sp.y = y + wob.position.y; _sp.project(camera); return { x: (_sp.x * .5 + .5) * innerWidth, y: (-_sp.y * .5 + .5) * innerHeight }; }
function fitDist(h, w) { const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2); return Math.max(h / (2 * t), w / (2 * t * camera.aspect)) * 1.12; }
function maxR() { let m = 0; for (let i = 0; i < N; i++) m = Math.max(m, pot.R[i]); return m; }
function frame(ty, h, w, pitch, yaw = 0, k = 1) { rig.ty = ty; rig.dist = fitDist(h, w) * k; rig.pitch = pitch; rig.yaw = yaw; }

/* =============================================================================
   UI
   ========================================================================== */
const STEP_ICONS = [
  '<circle cx="12" cy="13.5" r="6"/><path d="M9 11.5c.8-1 1.8-1.4 3-1.4"/>',
  '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6"/>',
  '<path d="M4.5 10c0 5.5 3 9 7.5 9s7.5-3.5 7.5-9"/><path d="M12 3.5v8M9 9l3 3 3-3"/>',
  '<path d="M9 3.5h6M9.8 3.5C9.8 7 5.5 8.5 5.5 14c0 3.8 2.8 6.5 6.5 6.5s6.5-2.7 6.5-6.5c0-5.5-4.3-7-4.3-10.5"/>',
  '<path d="M2.5 16h19"/><circle cx="2.8" cy="16" r="1.3"/><circle cx="21.2" cy="16" r="1.3"/><path d="M7.5 16c0-5 2-8.5 4.5-8.5s4.5 3.5 4.5 8.5"/>',
  '<path d="M12 3.5c3.2 4.2 5.8 7.2 5.8 10.4a5.8 5.8 0 0 1-11.6 0c0-3.2 2.6-6.2 5.8-10.4z"/><path d="M9.3 14.5a2.8 2.8 0 0 0 2.2 2.6"/>',
  '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.4 3.6-8.3.4 1.6 1.4 2.7 2.4 3.2C11.9 6.6 13.4 4.2 15 3c-.3 2.6.6 4.4 2 6.4 1 1.4 1.5 3 1.5 4.9C18.5 18.2 15.9 21 12 21z"/>',
  '<path d="M12 3l2.3 5.6 6 .7-4.5 4 1.3 5.9L12 16.2 6.9 19.2l1.3-5.9-4.5-4 6-.7z"/>',
];
const STAGE_STEP = { title: 0, drop: 0, center: 1, open: 2, shape: 3, cut: 4, dry: 4, glaze: 5, fire: 6, reveal: 7 };
const stepsEl = $('#steps');
stepsEl.innerHTML = STEP_ICONS.map((s, i) => (i ? '<b></b>' : '') + `<i><svg viewBox="0 0 24 24">${s}</svg></i>`).join('');
function updateSteps() { const n = STAGE_STEP[stage] ?? 0; [...stepsEl.querySelectorAll('i')].forEach((el, i) => { el.classList.toggle('done', i < n); el.classList.toggle('now', i === n); }); }
const show = (el, on) => el.classList.toggle('hide', !on);

const claysEl = $('#clays');
CLAYS.forEach((c, i) => {
  const b = document.createElement('button'); b.className = 'clay'; b.setAttribute('aria-label', c.id); b.title = c.id;
  const mid = mix3(c.wetC, c.dryC, .38), lit = mix3(mid, [1, .97, .92], .35), dk = mix3(c.wetC, [0, 0, 0], .35);
  b.style.background = `radial-gradient(circle at 34% 28%, ${css(lit)} 0, ${css(mid)} 34%, ${css(c.wetC)} 72%, ${css(dk)} 100%)`;
  b.onclick = () => { sfx.init(); sfx.tok(); chooseClay(i); };
  claysEl.appendChild(b);
});
const TOOLS = [
  { id: 'dip', icon: '<path d="M4.5 10.5h15l-1.5 8.6a1.8 1.8 0 0 1-1.8 1.4H7.8A1.8 1.8 0 0 1 6 19.1z"/><path d="M5.3 14.6c2.2 1 4.4 1 6.7 0s4.5-1 6.7 0"/><path d="M12 2.8v5.2M9.8 6l2.2 2.2L14.2 6"/>' },
  { id: 'pour', icon: '<path d="M4 7.5l8.5-3 2.2 6.2-6.2 6a2.5 2.5 0 0 1-3.6-.9z"/><path d="M12.5 4.5l3.5 1.2"/><path d="M15.4 11.8c1.6 1.8 2.4 4 2.6 8.7"/>' },
  { id: 'brush', icon: '<path d="M19.5 3.5l1.2 1.2-7.4 8.2-2-2z"/><path d="M10.9 11.3c-2.6-.6-5 1-5 4 0 1.9-1.4 3.4-2 4 3 .6 6.6 0 8-2 1.2-1.7 1-3.8-1-6z"/>' },
  { id: 'splat', icon: '<circle cx="12" cy="12.5" r="3.2"/><circle cx="5.5" cy="7.5" r="1.4"/><circle cx="18.2" cy="6.2" r="1.1"/><circle cx="19" cy="16" r="1.7"/><circle cx="6.5" cy="18.3" r="1.1"/><circle cx="12.5" cy="4.2" r=".7"/><circle cx="4" cy="13" r=".7"/>' },
  { id: 'sponge', icon: '<rect x="3.5" y="7.5" width="17" height="10" rx="4"/><circle cx="8.5" cy="11.5" r="1"/><circle cx="13.5" cy="13.5" r="1.2"/><circle cx="16.5" cy="10.5" r=".7"/><circle cx="10.5" cy="15" r=".6"/>' },
];
const toolsEl = $('#tools'), jarsEl = $('#jars');
TOOLS.forEach(t => { const b = document.createElement('button'); b.className = 'tool'; b.dataset.id = t.id; b.setAttribute('aria-label', t.id); b.title = t.id; b.innerHTML = `<svg viewBox="0 0 24 24">${t.icon}</svg>`; b.onclick = () => { setTool(t.id); sfx.tok(); }; toolsEl.appendChild(b); });
GLAZES.forEach((g, i) => {
  const b = document.createElement('button'); b.className = 'jar'; b.setAttribute('aria-label', g.id); b.title = g.id;
  b.style.background = `radial-gradient(circle at 34% 26%, rgba(255,255,255,.7) 0 6%, rgba(255,255,255,0) 22%), radial-gradient(circle at 50% 46%, ${g.thick} 0 38%, ${g.vari} 62%, ${g.thin} 86%, ${css(mix3(g.thinC, [0, 0, 0], .4))} 100%)`;
  b.onclick = () => { setGlaze(i); sfx.plip(.7 + i * .06); };
  jarsEl.appendChild(b);
});
const GS = { tool: 'dip', g: 4, active: false, last: null, dipY: null, sweep: null, spinning: false, used: {}, splT: 0 };
function setTool(id) { GS.tool = id; [...toolsEl.children].forEach(b => b.classList.toggle('on', b.dataset.id === id)); }
function setGlaze(i) { GS.g = i; [...jarsEl.children].forEach((b, k) => b.classList.toggle('on', k === i)); dipRing.material.color.setRGB(...GLAZES[i].thickC, THREE.SRGBColorSpace); streamMat.color.setRGB(...GLAZES[i].rawC, THREE.SRGBColorSpace); }
const nextBtn = $('#next');
nextBtn.onclick = () => { sfx.tok(); if (stage === 'shape') setStage('cut'); else if (stage === 'glaze') setStage('fire'); };
$('#sound').onclick = e => { sfx.init(); const on = sfx.toggle(); e.currentTarget.setAttribute('aria-pressed', on); };
$('#home').onclick = () => { sfx.tok(); goHome(); };
$('#again').onclick = () => { sfx.tok(); goHome(); };
$('#photo').onclick = () => { sfx.tok(); S.download = true; };
const veil = $('#veil'), flash = $('#flash');
const setVeil = (o, s = 1.2) => { veil.style.transitionDuration = s + 's'; veil.style.opacity = o; };
const ghost = $('#ghost'), cursorEl = $('#cursor');

function loadShelf() { try { return JSON.parse(localStorage.getItem('clay-shelf') || '[]'); } catch { return []; } }
function renderShelf() { $('#shelf').innerHTML = loadShelf().map(s => `<img src="${s.img}" alt="${s.name}" title="${s.name}">`).join(''); }
renderShelf();

/* dip line ring and pour stream */
const dipRing = new THREE.Mesh(new THREE.TorusGeometry(1, .018, 8, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }));
dipRing.visible = false; scene.add(dipRing);
const streamMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .12, clearcoat: 1, clearcoatRoughness: .05 });
const stream = new THREE.Mesh(new THREE.BufferGeometry(), streamMat); stream.visible = false; scene.add(stream);

/* =============================================================================
   STAGES
   ========================================================================== */
const STUDIO_KEY = key.position.clone();
function setStage(s) {
  stage = s; stageT = 0; S = { interacted: false, idle: 0 };
  updateSteps();
  show($('#title'), s === 'title'); show(stepsEl, s !== 'title' && s !== 'none');
  show($('#home'), s !== 'title' && s !== 'none'); show($('#glazeUI'), s === 'glaze'); show($('#kilnUI'), s === 'fire');
  show($('#revealUI'), s === 'reveal'); show($('#potName'), false);
  show(nextBtn, s === 'shape' || s === 'glaze'); nextBtn.classList.toggle('fire', s === 'glaze');
  ENTER[s] && ENTER[s]();
}

function resetPot() {
  pot.H = 1.35; pot.T = .45; pot.F = .3; pot.depth = 0; pot.open = 0; pot.dome = .62; pot.wob = 1; pot.irr = 1;
  for (let i = 0; i < N; i++) { const h = i / (N - 1); pot.R[i] = 1.2 * (1 - .3 * h * h); }
  for (let j = 0; j < SH; j++) ridgeAmp[j] = .3 + .25 * vnoise(j * .05, 8, 1);
  clearGlaze(); look.wet = 1; look.bisque = 0; look.fired = 0; look.clay = CLAYS[clayIdx];
  potMat.emissive.setRGB(0, 0, 0); wob.position.set(0, 0, 0); wob.rotation.set(0, 0, 0); wob.scale.set(1, 1, 1);
  spinner.rotation.set(0, 0, 0); spinner.position.set(0, 0, 0);
  bottomDisc.material.color.setRGB(...look.clay.wetC, THREE.SRGBColorSpace);
  geoDirty = true; texDirty = true;
}
function moundProfile(c) {
  const up = Math.max(c, 0), dn = Math.max(-c, 0);
  pot.H = 1.35 * (1 + .75 * up - .35 * dn);
  const sc = 1 / Math.sqrt(1 + .75 * up - .35 * dn);
  for (let i = 0; i < N; i++) { const h = i / (N - 1); pot.R[i] = 1.2 * sc * (1 - (.3 + .35 * up) * h * h - .3 * up * h) * (1 + .12 * up); }
  pot.dome = .62 * sc * (1 + .4 * up - .25 * dn);
}

function useStudio() {
  studio.visible = true; wheel.visible = true; kiln.visible = false; photo.visible = false;
  scene.environmentIntensity = .9; scene.background.set(0x0c0a09); scene.fog.color.set(0x0e0b0a); fogBase = .03;
  key.intensity = 5.2; key.color.set(0xffd6a8); key.position.copy(STUDIO_KEY); key.target.position.set(0, .6, 0);
  rim.intensity = 5; rim2.intensity = 3.5; hemi.intensity = .32; bounce.intensity = .35; sweepLight.intensity = 0;
  sfx.roar(0); sfx.pour(0); sfx.squelch(0);
  beam.visible = true; dust.visible = true; bloom.strength = .3; grade.uniforms.heat.value = 0; renderer.toneMappingExposure = 1;
}

const ENTER = {
  title() {
    tweens.length = 0; useStudio(); resetPot(); potMesh.visible = false; bottomDisc.visible = false;
    ring.material.uniforms.op.value = 0; wire.visible = false; dipRing.visible = false; stream.visible = false;
    wheelTarget = .5; frame(0, 5, 11, .44, -.42, 1.55); rig.ty = -.4; rig.dist = Math.min(rig.dist, 24);
    renderShelf();
  },
  drop() {
    resetPot(); potMesh.visible = true; bottomDisc.visible = true; paintHead(look.clay.wetC);
    wob.position.y = 7; S.vy = 0; S.landed = false; wheelTarget = 7.5;
    frame(.9, 3.6, 6.5, .2, 0);
    updatePotGeometry(); compose();
  },
  center() {
    S.hold = 0; S.cone = 0; S.coneT = 0;
    tween(.6, k => ring.material.uniforms.op.value = k);
    frame(.95, 3.4, 6, .22, 0);
  },
  open() {
    S.R0 = Float32Array.from(pot.R); S.H0 = pot.H; S.dome0 = pot.dome; S.depthT = 0; S.k = 0;
    tween(.8, k => ring.material.uniforms.op.value = 1 - k);
    frame(1, 3.6, 5.8, .62, 0);
  },
  shape() {
    S.mode = null; S.ridgeT = 0;
    frame(pot.H * .5 + .1, pot.H + 1.6, maxR() * 2 + 1.8, .2, 0);
  },
  cut() {
    wheelTarget = 0; wire.visible = true; wire.position.z = 3.4; wire.position.y = .03;
    tween(.6, k => wire.position.z = lerp(3.4, 2.7, k));
    frame(pot.H * .4, pot.H + 1.2, 7.4, .3, 0);
  },
  dry() {
    const a0 = Math.atan2(STUDIO_KEY.z, STUDIO_KEY.x), r = Math.hypot(STUDIO_KEY.x, STUDIO_KEY.z);
    sfx.whoosh(); S.wind = 6;
    tween(4.6, (k, raw) => {
      look.wet = 1 - smooth(.05, .65, raw); look.bisque = smooth(.62, .95, raw); texDirty = true;
      const a = Math.sin(raw * Math.PI) * 1.5;
      key.position.set(Math.cos(a0 + a) * r, 11 - Math.sin(raw * Math.PI) * 3, Math.sin(a0 + a) * r);
      key.intensity = 5.2 * (1 - .55 * Math.sin(raw * Math.PI));
      key.color.setRGB(1, lerp(.84, .55, Math.sin(raw * Math.PI)), lerp(.66, .35, Math.sin(raw * Math.PI)));
      const glow = smooth(.62, .8, raw) * smooth(1, .82, raw);
      potMat.emissive.setRGB(1, .35, .08).multiplyScalar(glow * .35);
      rig.yaw = Math.sin(raw * Math.PI) * .7;
    }, () => {
      key.position.copy(STUDIO_KEY); key.color.set(0xffd6a8); key.intensity = 5.2; potMat.emissive.setRGB(0, 0, 0);
      bottomDisc.material.color.setRGB(...look.clay.bisqueC, THREE.SRGBColorSpace);
      computeRowGeom(); setStage('glaze');
    }, k => k);
    frame(pot.H * .5, pot.H + 2.2, maxR() * 2 + 3, .28, 0);
    tween(1.2, k => wire.position.y = lerp(.03, -1, k), () => wire.visible = false);
  },
  glaze() {
    wheelTarget = .9; wheelLam = .7; setTool(GS.tool); setGlaze(GS.g); GS.used = {}; GS.sweep = null;
    frame(pot.H * .5, pot.H + 1.4, maxR() * 2 + 2.2, .34, 0);
  },
  fire() {
    show($('#kilnUI'), false); setVeil(1, .9); wheelTarget = 0; sfx.door();
    Object.assign(S, { temp: 20, maxT: 20, melt: 0, over: 0, cooling: false, ready: false });
    wait(1, () => {
      studio.visible = false; wheel.visible = false; kiln.visible = true; photo.visible = false; beam.visible = false; dust.visible = false;
      scene.environmentIntensity = .1; scene.background.set(0x090302); scene.fog.color.set(0x140502); scene.fog.density = .02;
      key.intensity = .4; key.color.set(0xff9a60); rim.intensity = 1.2; rim2.intensity = 1.2; hemi.intensity = .12; bounce.intensity = 0;
      renderer.toneMappingExposure = 1.05;
      spinner.rotation.y = 0; wheelV = 0;
      frame(pot.H * .5, pot.H + 2.2, maxR() * 2 + 3.4, .14, 0);
      Object.assign(rig.c, { ty: rig.ty, dist: rig.dist * 1.25, yaw: -.4, pitch: rig.pitch });
      S.ready = true; show($('#kilnUI'), true); setVeil(0, 1.4);
      const p = T => { const a = Math.PI * (1 - T / 1400); return `${150 + 120 * Math.cos(a)} ${140 - 120 * Math.sin(a)}`; };
      $('#zone').setAttribute('d', `M${p(1210)} A120 120 0 0 1 ${p(1320)}`);
    });
  },
  reveal() {
    kiln.visible = false; studio.visible = false; wheel.visible = false; photo.visible = true; beam.visible = false; dust.visible = false;
    potMat.emissive.setRGB(0, 0, 0); for (const l of kLights) l.intensity = 0; sfx.roar(0);
    scene.environmentIntensity = 1; bloom.strength = .18; grade.uniforms.heat.value = 0; renderer.toneMappingExposure = 1;
    key.intensity = 4.2; key.color.set(0xfff0dc); key.position.set(-7, 10, 8); key.target.position.set(0, .8, 0);
    rim.intensity = 4; rim2.intensity = 3; hemi.intensity = .25; bounce.intensity = .2; sweepLight.intensity = 0;
    bottomDisc.material.color.setRGB(...look.clay.firedC, THREE.SRGBColorSpace);
    texDirty = true; compose();
    // a backdrop that answers the pot's colour
    let r = 0, g = 0, b = 0, n = 0;
    for (let j = 6; j < SH * .45; j += 2) for (let i = 0; i < SW; i += 3) { const o = (j * SW + i) * 4; r += colData[o]; g += colData[o + 1]; b += colData[o + 2]; n++; }
    const avg = new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace), hsl = {}; avg.getHSL(hsl);
    const bd = new THREE.Color().setHSL((hsl.h + .52) % 1, clamp(hsl.s * .5 + .16, .16, .42), hsl.l > .6 ? .12 : .16);
    cycMat.color.copy(bd); scene.background.copy(bd).multiplyScalar(.5); scene.fog.color.copy(bd).multiplyScalar(.4); fogBase = .02;
    S.vel = 0; spin = 0;
    frame(pot.H * .5 - .3, pot.H + 3.4, maxR() * 2 + 3.2, .14, 0, 1);
    Object.assign(rig.c, { ty: rig.ty, dist: rig.dist * .8, yaw: .5, pitch: .04 });
    const nm = potName();
    $('#potName').innerHTML = `${nm}<small>${look.clay.id} · ${Math.round(kilnMax)}°</small>`;
    wait(1.4, () => show($('#potName'), true));
    wait(2.2, () => { S.snap = nm; });
    sfx.swell();
  },
};

function chooseClay(i) {
  clayIdx = i; setStage('drop');
}
function goHome() {
  setVeil(1, .7);
  wait(.75, () => { setStage('title'); setVeil(0, 1.4); });
}

function potName() {
  const H = pot.H, Rm = maxR(), Rt = pot.R[N - 1];
  let iMax = 0; for (let i = 0; i < N; i++) if (pot.R[i] > pot.R[iMax]) iMax = i;
  let neck = Rt; for (let i = iMax; i < N; i++) neck = Math.min(neck, pot.R[i]);
  const ratio = H / (2 * Rm);
  let shape;
  if (ratio < .3) shape = 'Plate';
  else if (ratio < .62) shape = Rt > Rm * .88 ? 'Bowl' : 'Dish';
  else if (neck < Rm * .55 && ratio > .9) shape = 'Bottle';
  else if (neck < Rm * .8) shape = ratio < 1.15 ? 'Moon Jar' : 'Vase';
  else shape = ratio > 1.5 ? 'Vase' : ratio > .95 ? 'Cylinder' : 'Cup';
  const sum = new Float32Array(G); let all = 0;
  for (let j = 0; j < SH * .54; j++) for (let i = 0; i < SW; i += 2) { const c = j * SW + i; for (let g = 0; g < G; g++) sum[g] += amt[c * G + g]; all += tot[c]; }
  const order = [...sum.keys()].sort((a, b) => sum[b] - sum[a]);
  if (all < 20) return `${look.clay.id[0].toUpperCase() + look.clay.id.slice(1)} ${shape}`;
  const a = GLAZES[order[0]].name, b = sum[order[1]] > all * .22 ? GLAZES[order[1]].name : null;
  return b ? `${a} &amp; ${b} ${shape}` : `${a} ${shape}`;
}

/* ---------- per-stage updates ---------- */
const UPDATE = {
  title(dt) { rig.yaw = -.42 + Math.sin(time * .05) * .08; },
  drop(dt) {
    if (!S.landed) {
      S.vy += 26 * dt; wob.position.y = Math.max(0, wob.position.y - S.vy * dt);
      sq = clamp(S.vy * .004, 0, .12); // stretched as it falls
      if (wob.position.y <= 0) {
        S.landed = true; sq = -.34; sqv = 0; sfx.thud(); buzz(30); rig.shake = .35;
        for (let i = 0; i < 40; i++) { const a = rnd() * TAU, v = rr(1.5, 4.5); spawn({ x: Math.cos(a) * 1.1, y: .1, z: Math.sin(a) * 1.1, vx: Math.cos(a) * v, vy: rr(1.5, 4.5), vz: Math.sin(a) * v, s: rr(.02, .055), c: look.clay.wetC, floor: -.4, life: 2, stretch: 1 }); }
        wait(1.1, () => setStage('center'));
      }
    }
  },
  center(dt) {
    if (input.down) {
      if (!S.interacted) { S.interacted = true; }
      S.hold += dt; pot.wob = Math.max(0, pot.wob - dt * .34);
      S.coneT = clamp((input.y0 - input.y) / 160, -1, 1) * .85 + .25 * Math.sin(S.hold * 2.6);
      sfx.squelch(.35 + .25 * Math.sin(S.hold * 9) * Math.sin(S.hold * 3.1), 500 + pot.wob * 600);
      if (rnd() < dt * 3) {
        const a = rnd() * TAU, r = rnd() * .5;
        spawn({ x: Math.cos(a) * r, y: pot.H + 3, z: Math.sin(a) * r, vx: 0, vy: -2, vz: 0, s: rr(.025, .04), c: [.75, .85, .9], floor: pot.H + pot.dome * .8, onFloor: () => sfx.plip(), life: 3, stretch: 1 });
      }
      if (rnd() < dt * (6 + pot.wob * 20)) {
        const a = spin + Math.PI / 2 + rr(-.3, .3), r = pot.R[0];
        spawn({ x: Math.sin(a) * r, y: rr(.2, pot.H), z: Math.cos(a) * r, vx: Math.cos(a) * 3, vy: rr(.5, 2), vz: -Math.sin(a) * 3, s: rr(.015, .035), c: look.clay.wetC, floor: -.4, life: 1.5 });
      }
    } else { pot.wob = Math.min(1, pot.wob + dt * .015); S.coneT = 0; sfx.squelch(0); }
    S.cone = damp(S.cone, S.coneT, 3.5, dt); moundProfile(S.cone);
    pot.irr = Math.pow(pot.wob, 1.4);
    const u = ring.material.uniforms; u.prog.value = 1 - pot.wob;
    ring.scale.setScalar(pot.R[0] + .45);
    geoDirty = true;
    if (pot.wob <= 0 && !S.done) {
      S.done = true; sfx.chime(); buzz([20, 40, 20]); sfx.squelch(0);
      tween(1.2, k => u.glow.value = Math.sin(k * Math.PI), null, k => k);
      wait(1, () => setStage('open'));
    }
  },
  open(dt) {
    const k0 = S.k;
    if (input.down && !S.done) {
      const p = potPlanePoint(input.x, input.y);
      if (p) { S.interacted = true; const top = S.H0 + S.dome0; S.depthT = Math.max(S.depthT, clamp((top - p.y) / (top - pot.F - .3), 0, 1)); }
    }
    if (!S.done) S.k = Math.min(S.depthT, damp(S.k, S.depthT, 3.2, dt));
    applyOpen(S.k);
    const dk = S.k - k0;
    sfx.squelch(clamp(dk * 40, 0, 1), 400 + S.k * 500);
    if (dk > .001 && rnd() < .5) { const a = spin + Math.PI / 2; spawn({ x: Math.sin(a) * pot.R[N - 1] * .6, y: pot.H + .1, z: Math.cos(a) * pot.R[N - 1] * .6, vx: Math.cos(a) * 2.5, vy: rr(1, 2.5), vz: -Math.sin(a) * 2.5, s: rr(.015, .03), c: look.clay.wetC, floor: -.4 }); }
    if (S.k > .9 && !S.done) {
      S.done = true; sfx.squelch(0); sfx.chime(2); buzz([20, 40, 20]);
      const from = S.k;
      tween(.6, k => applyOpen(lerp(from, 1, k)), () => { pot.V0 = volume(pot.T); wait(.25, () => setStage('shape')); });
    }
  },
  shape(dt) { shapeStep(dt); },
  cut(dt) {
    if (input.down && !S.done) {
      S.interacted = true;
      if (Math.abs(input.x - input.x0) > Math.min(240, innerWidth * .28)) {
        S.done = true; sfx.zip(); buzz(25);
        tween(.42, k => wire.position.z = lerp(2.7, -3.2, k), () => {
          tween(.5, k => { wob.position.x = Math.sin(k * Math.PI) * .05; });
          wait(.7, () => setStage('dry'));
        }, ease.in);
      }
    }
  },
  dry(dt) { S.wind = damp(S.wind, 1, .5, dt); },
  glaze(dt) { glazeStep(dt); },
  fire(dt) { fireStep(dt); },
  reveal(dt) {
    if (input.down) { S.vel = (input.x - input.px) / Math.max(dt, .001) * .004; input.px = input.x; }
    else S.vel = damp(S.vel, .3, 1.2, dt);
    spin += S.vel * dt; spinner.rotation.y = spin;
    rig.yaw = damp(rig.yaw, .0, .3, dt);
    sweepLight.intensity = 0;
  },
};

function applyOpen(k) {
  pot.H = lerp(S.H0, 1.55, k);
  pot.dome = lerp(S.dome0, .3, k);
  pot.T = lerp(.52, .42, k);
  pot.depth = clamp(k * 1.06, 0, 1) * (pot.H - pot.F);
  pot.open = smooth(0, .55, k);
  for (let i = 0; i < N; i++) { const h = i / (N - 1); const cyl = 1.12 * (1 - .05 * h) + .06 * Math.exp(-h * 12); pot.R[i] = lerp(S.R0[i], cyl, smooth(0, 1, k)); }
  geoDirty = true;
}

/* ---------- throwing: the silhouette follows your finger ---------- */
const prevR = new Float32Array(N);
function shapeStep(dt) {
  if (!input.down || !S.mode) { sfx.squelch(0); return; }
  const p = potPlanePoint(input.x, input.y); if (!p) return;
  prevR.set(pot.R); const prevH = pot.H, prevT = pot.T;
  S.held += dt; const decay = Math.max(0, 1 - S.held / .45);
  const ax = Math.abs(p.x);
  let fi;
  if (S.mode === 'rim') {
    const Ht = clamp(S.H0 + (p.y - S.y0), .9, 4.6);
    pot.H = damp(pot.H, Ht, 5, dt);
    const rt = clamp(ax - S.off * decay, pot.T + .16, 2.4);
    const k = 1 - Math.exp(-6 * dt);
    for (let i = 0; i < N; i++) { const w = Math.exp(-(((N - 1 - i) / (N * .17)) ** 2)); pot.R[i] += (rt - pot.R[i]) * w * k; }
    fi = N - 1;
  } else {
    const y = clamp(p.y, 0, pot.H);
    fi = (y - FOOT) / (pot.H - FOOT) * (N - 1);
    const rt = clamp(ax - S.off * decay, pot.T + .15, 2.4);
    const k = 1 - Math.exp(-7 * dt), sig = N * .11;
    for (let i = 0; i < N; i++) { const w = Math.exp(-(((i - fi) / sig) ** 2)); pot.R[i] += (rt - pot.R[i]) * w * k; }
  }
  // soften, keep the walls standing, keep it open
  const R = pot.R;
  for (let it = 0; it < 2; it++) for (let i = 1; i < N - 1; i++) R[i] += .12 * (R[i - 1] + R[i + 1] - 2 * R[i]);
  const maxd = (pot.H - FOOT) / (N - 1) * 2.4;
  for (let i = 1; i < N; i++) R[i] = clamp(R[i], R[i - 1] - maxd, R[i - 1] + maxd);
  for (let i = N - 2; i >= 0; i--) R[i] = clamp(R[i], R[i + 1] - maxd, R[i + 1] + maxd);
  R[0] = clamp(R[0], .55, 2.1);
  for (let i = 1; i < N; i++) R[i] = clamp(R[i], pot.T + .13, 2.4);
  pot.T = solveT();
  if (pot.T < TMIN) { pot.R.set(prevR); pot.H = prevH; pot.T = prevT; S.strain = .3; buzz(8); }
  pot.depth = pot.H - pot.F;
  // how much moved → sound, slip, throwing rings
  let moved = Math.abs(pot.H - prevH) * 3; for (let i = 0; i < N; i++) moved += Math.abs(pot.R[i] - prevR[i]);
  sfx.squelch(clamp(.25 + moved * 6, 0, 1), 450 + clamp(moved * 3000, 0, 900));
  const side = p.x < 0 ? -1 : 1, ry = S.mode === 'rim' ? pot.H : clamp(p.y, .05, pot.H), rx = Rat(ry);
  if (rnd() < dt * (10 + moved * 300)) {
    camRight();
    const wx = _right.x * side * rx, wz = _right.z * side * rx;
    spawn({ x: wx, y: ry, z: wz, vx: wz * wheelV * .45 + wx * .3, vy: rr(.6, 2.2), vz: -wx * wheelV * .45 + wz * .3, s: rr(.012, .032), c: look.clay.wetC, floor: -.4, life: 1.6 });
  }
  const vRow = (.01 + .45 * fi / (N - 1)) * SH;
  for (let j = Math.max(0, Math.floor(vRow - 10)); j < Math.min(SH, vRow + 10); j++) ridgeAmp[j] = Math.min(1.1, ridgeAmp[j] + dt * .5 * Math.exp(-(((j - vRow) / 5) ** 2)));
  S.ridgeT += dt; if (S.ridgeT > .12) { S.ridgeT = 0; texDirty = true; }
  geoDirty = true;
}
function shapeDown() {
  const p = potPlanePoint(input.x, input.y); if (!p) return;
  const ax = Math.abs(p.x), top = pot.H;
  S.mode = null; S.held = 0;
  if (p.y > top * .8 - .05 && p.y < top + 1.6 && ax < pot.R[N - 1] + 1.3) { S.mode = 'rim'; S.off = ax - pot.R[N - 1]; }
  else if (p.y > -.3 && p.y < top && Math.abs(ax - Rat(clamp(p.y, 0, top))) < 1.3) { S.mode = 'wall'; S.off = ax - Rat(clamp(p.y, 0, top)); }
  if (S.mode) { S.interacted = true; S.H0 = pot.H; S.y0 = p.y; }
}

/* ---------- glazing ---------- */
function glazeDown() {
  GS.used[GS.tool] = true; S.interacted = true;
  if (GS.tool === 'dip') { const p = potPlanePoint(input.x, input.y); if (p && !GS.sweep) { GS.dipY = clamp(p.y, .18, pot.H + .1); dipRing.visible = true; } return; }
  const h = rayPot(input.x, input.y);
  if (h) { GS.active = true; GS.last = h; GS.splT = 0; if (GS.tool === 'splat') splatter(h); }
  else GS.spinning = true;
}
function glazeUp() {
  if (GS.tool === 'dip' && GS.dipY != null && !GS.sweep) startDip(GS.dipY);
  GS.dipY = null; dipRing.visible = false; GS.active = false; GS.spinning = false; stream.visible = false; sfx.pour(0);
}
function startDip(y) {
  let jr = 0; while (jr < SH - 1 && (jr + .5) / SH < .46) jr++;
  let jl = 0; for (let j = 0; j < jr; j++) if (rowY[j] < y) jl = j;
  GS.sweep = { t: 0, jr, jl, g: GS.g, done: new Uint8Array(SH) };
  sfx.shloop(); buzz(15);
}
function coatRow(j, g, jl) {
  const v = (j + .5) / SH, outer = v < .46, nearLine = outer && j - jl < 4;
  for (let i = 0; i < SW; i++) {
    const c = j * SW + i;
    let a = .55 * (.86 + .28 * nFine[c]), m = 0;
    if (nearLine) m = (.12 + .55 * Math.pow(nStreak2[c], 3) * 4) * (1 - (j - jl) / 4);
    if (v > .93) m += .25;
    depositCell(c, g, a, m);
  }
}
function splatter(h) {
  const g = GS.g;
  for (let k = 0; k < 5; k++) {
    const to = h.point.clone().add(new THREE.Vector3(rr(-.25, .25), rr(-.3, .3), rr(-.25, .25)));
    const uu = h.u + rr(-.035, .035), vv = clamp(h.v + rr(-.05, .05), 0, 1);
    const from = camera.position.clone().lerp(to, .55).add(new THREE.Vector3(rr(-.6, .6), -1.2, 0));
    spawn({ from, to, t: 0, dur: rr(.16, .3), s: rr(.02, .05), c: GLAZES[g].rawC, x: from.x, y: from.y, z: from.z, life: 2,
      hit: () => { splat(uu, vv, rr(.03, .085), g, rr(.5, 1.1), .45); sfx.splat(); } });
  }
}
function glazeStep(dt) {
  if (!GS.spinning) wheelTarget = .9;
  if (GS.dipY != null && input.down) {
    const p = potPlanePoint(input.x, input.y); if (p) GS.dipY = clamp(p.y, .18, pot.H + .1);
    const r = Rat(Math.min(GS.dipY, pot.H)) + .06; dipRing.position.y = GS.dipY; dipRing.scale.set(r, 1, r);
    dipRing.material.opacity = .65 + .3 * Math.sin(time * 6);
  }
  if (GS.sweep) {
    const sw = GS.sweep; sw.t += dt / .85; const s = ease.inOut(Math.min(1, sw.t));
    const jo = Math.round(lerp(sw.jr - 1, sw.jl, s)), ji = Math.round(lerp(sw.jr, SH - 1, s));
    for (let j = sw.jr - 1; j >= jo; j--) if (!sw.done[j]) { sw.done[j] = 1; coatRow(j, sw.g, sw.jl); }
    for (let j = sw.jr; j <= ji; j++) if (!sw.done[j]) { sw.done[j] = 1; coatRow(j, sw.g, sw.jl); }
    texDirty = true; if (sw.t >= 1) GS.sweep = null;
  }
  if (GS.spinning && input.down) { wheelV = clamp(wheelV + (input.x - input.px) * .02, -9, 9); input.px = input.x; }
  if (GS.active && input.down) {
    const h = rayPot(input.x, input.y);
    const g = GS.g;
    if (GS.tool === 'pour') {
      if (h) {
        splat(h.u, h.v, .12, g, 3.2 * dt, .35);
        const top = h.point.clone().add(new THREE.Vector3(0, 3.6, 0)).add(camRight().clone().multiplyScalar(.4));
        const mid = h.point.clone().lerp(top, .35).add(new THREE.Vector3(0, 0, .05 * Math.sin(time * 9)));
        stream.geometry.dispose(); stream.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([top, mid, h.point]), 24, .06 + .008 * Math.sin(time * 23), 10, false);
        stream.visible = true; sfx.pour(1);
        if (rnd() < .6) spawn({ x: h.point.x, y: h.point.y, z: h.point.z, vx: rr(-1, 1), vy: rr(.5, 1.6), vz: rr(-1, 1), s: rr(.015, .03), c: GLAZES[g].rawC, floor: -.4, life: .8 });
      } else { stream.visible = false; sfx.pour(0); }
    } else if (GS.tool === 'brush' && h) {
      let du = h.u - GS.last.u; if (du > .5) du -= 1; if (du < -.5) du += 1;
      const dv = h.v - GS.last.v, steps = Math.min(12, 1 + Math.floor(Math.hypot(du * 6, dv * 4) * 40));
      for (let s = 1; s <= steps; s++) { const k = s / steps; splat((GS.last.u + du * k + 1) % 1, GS.last.v + dv * k, .1, g, (.9 * dt + .02) / steps * 3, 0); }
      sfx.squelch(.25, 1600);
    } else if (GS.tool === 'splat' && h) {
      GS.splT += dt; if (GS.splT > .09) { GS.splT = 0; splatter(h); }
    } else if (GS.tool === 'sponge' && h) {
      wipe(h.u, h.v, .22, .25); sfx.squelch(.3, 900); texDirty = true;
    }
    if (h) GS.last = h;
  } else if (stage === 'glaze') sfx.squelch(0);
  if (glazeLive) { glazeLive = flowStep(dt); if (frameN % 2 === 0) texDirty = true; }
}

/* ---------- the kiln ---------- */
const BB = [[0, [.2, .01, 0]], [.25, [.7, .06, .005]], [.48, [1, .22, .02]], [.72, [1, .36, .06]], [1, [1, .55, .16]]];
const _bb = new THREE.Color();
function blackbody(tc) {
  const t = clamp((tc - 500) / 900, 0, 1);
  for (let i = 1; i < BB.length; i++) if (t <= BB[i][0]) { const [a, ca] = BB[i - 1], [b, cb] = BB[i], k = (t - a) / (b - a); return _bb.setRGB(lerp(ca[0], cb[0], k), lerp(ca[1], cb[1], k), lerp(ca[2], cb[2], k)); }
  return _bb.setRGB(1, .55, .16);
}
const tempEl = $('#temp'), heatArc = $('#heatArc'), meltRing = $('#meltRing'), flameIcon = $('#flameIcon');
function fireStep(dt) {
  if (!S.ready) return;
  const heating = input.down && !S.cooling;
  if (heating) { S.interacted = true; S.temp += (230 + S.temp * .3) * dt * Math.max(.04, 1 - S.temp / 1390); }
  else if (S.cooling) S.temp -= (S.temp * .42 + 30) * dt;
  else S.temp = Math.max(20, S.temp - 70 * dt);
  S.maxT = Math.max(S.maxT, S.temp); kilnMax = S.maxT;
  const T = S.temp;
  if (!S.cooling && T > 1205) {
    S.melt += dt / 3.4; if (T > 1320) S.over = Math.min(1, S.over + dt * .3);
    melt(dt, S.over);
    if (S.melt >= 1) { S.cooling = true; sfx.chime(5); buzz([30, 50, 30]); }
  }
  look.fired = smooth(850, 1205, S.maxT);
  if (T > 1100) { flowStep(dt, 8 + 22 * S.over, S.cooling ? 2 : .25); }
  if (frameN % 2 === 0 || look.fired < 1) texDirty = true;
  if (S.cooling && T < 950 && rnd() < dt * 3.5) sfx.ping();
  if (S.cooling && T < 260 && !S.done) {
    S.done = true; flash.style.transition = 'opacity .5s ease'; flash.style.opacity = 1; sfx.door();
    wait(.55, () => { setStage('reveal'); flash.style.transition = 'opacity 1.8s ease'; flash.style.opacity = 0; });
  }
  const glow = Math.pow(smooth(480, 1320, T), 1.5);
  const bb = blackbody(T);
  potMat.emissive.copy(bb).multiplyScalar(glow * .6);
  brickMat.emissive.copy(bb).multiplyScalar(glow * .3 + .02); kfloor.material.emissive.copy(bb).multiplyScalar(glow * .3);
  kshelf.material.emissive.copy(bb).multiplyScalar(glow * .25);
  coilMat.emissive.copy(blackbody(T + 150)).multiplyScalar(smooth(250, 950, T) * 2.2);
  const li = smooth(300, 1250, T);
  kLights[0].intensity = li * 1.2; kLights[1].intensity = li * .8; kLights[2].intensity = li * .6;
  for (const l of kLights) l.color.copy(blackbody(T + 200));
  embers.material.uniforms.heat.value = smooth(650, 1200, T);
  grade.uniforms.heat.value = smooth(450, 1250, T) * .8;
  renderer.toneMappingExposure = 1.05 - glow * .5;
  bloom.strength = .3 + glow * .35;
  sfx.roar(smooth(80, 1300, T));
  heatArc.style.strokeDashoffset = 1 - clamp(T / 1400, 0, 1);
  meltRing.style.strokeDashoffset = 1 - clamp(S.melt, 0, 1);
  flameIcon.style.transform = `translate(150px,140px) scale(${1 + (heating ? .12 + .05 * Math.sin(time * 20) : 0)})`;
  tempEl.textContent = Math.round(T) + '°';
  rig.yaw = -.4 + Math.sin(stageT * .12) * .3;
}

/* =============================================================================
   HINTS — a ghost fingertip that shows the gesture, until you've done it
   ========================================================================== */
let ghostOp = 0, hintT = 0, hintType = null;
function currentHint() {
  switch (stage) {
    case 'center': return 'hold';
    case 'open': return 'press';
    case 'shape': return 'shape';
    case 'cut': return 'swipe';
    case 'glaze': return { dip: 'dip', pour: 'pour', brush: 'brush', splat: 'tap', sponge: 'brush' }[GS.tool];
    case 'fire': return S.ready && !S.cooling ? 'heat' : null;
    case 'reveal': return 'spin';
  }
  return null;
}
function hintPos(type, t) {
  const H = pot.H, cyc = (d) => (t % d) / d;
  switch (type) {
    case 'hold': case 'pour': case 'heat': {
      const p = type === 'heat' ? sp(0, H * .5) : type === 'pour' ? sp(Rat(H * .8) * .4, H * .8) : sp(0, H * .6); const k = cyc(2);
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
    case 'swipe': {
      const k = cyc(2.2), m = ease.inOut(smooth(.15, .7, k)), a = sp(-2.6, .15), b = sp(2.6, .15);
      return { x: lerp(a.x, b.x, m), y: lerp(a.y, b.y, m), a: smooth(0, .1, k) * smooth(1, .8, k), s: .9, ring: 0 };
    }
    case 'brush': {
      const k = cyc(2.4), m = ease.inOut(smooth(.15, .75, k)), a = sp(-.35, H * .72), b = sp(.25, H * .35);
      return { x: lerp(a.x, b.x, m), y: lerp(a.y, b.y, m), a: smooth(0, .1, k) * smooth(1, .8, k), s: .9, ring: 0 };
    }
    case 'tap': {
      const k = cyc(1.1), p = sp(0, H * .6);
      return { ...p, a: smooth(0, .08, k) * smooth(.7, .4, k), s: 1 - .2 * smooth(.05, .15, k), ring: smooth(.1, .2, k) * smooth(.7, .3, k), rs: 1 + k };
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
  const want = type && stageT > (stage === 'reveal' ? 4 : .9) && !input.down && (!used || S.idle > 7) && !(stage === 'reveal' && S.interacted);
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
  S.idle = 0; cursorEl.classList.add('down');
  if (stage === 'shape') shapeDown(); else if (stage === 'glaze') glazeDown();
  else if (stage === 'reveal') S.interacted = true;
});
addEventListener('pointermove', e => {
  cursorEl.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; cursorEl.style.opacity = 1;
  if (input.down && e.pointerId === input.id) { if (stage !== 'glaze' && stage !== 'reveal') input.px = input.x; input.x = e.clientX; input.y = e.clientY; S.idle = 0; }
});
function up(e) {
  if (!input.down || e.pointerId !== input.id) return;
  input.down = false; cursorEl.classList.remove('down');
  if (stage === 'shape') { S.mode = null; frame(pot.H * .5 + .1, pot.H + 1.6, maxR() * 2 + 1.8, .2, 0); }
  if (stage === 'glaze') glazeUp();
}
addEventListener('pointerup', up); addEventListener('pointercancel', up);
document.addEventListener('mouseleave', () => cursorEl.style.opacity = 0);

/* =============================================================================
   LOOP
   ========================================================================== */
function updateCamera(dt) {
  const c = rig.c, l = rig.lam;
  c.ty = damp(c.ty, rig.ty, l, dt); c.dist = damp(c.dist, rig.dist, l, dt); c.yaw = damp(c.yaw, rig.yaw, l, dt); c.pitch = damp(c.pitch, rig.pitch, l, dt);
  rig.shake = damp(rig.shake, 0, 6, dt);
  const br = Math.sin(time * .31) * .012, br2 = Math.sin(time * .23 + 1) * .01;
  const yaw = c.yaw + br, pitch = c.pitch + br2;
  camera.position.set(Math.sin(yaw) * Math.cos(pitch) * c.dist, c.ty + Math.sin(pitch) * c.dist, Math.cos(yaw) * Math.cos(pitch) * c.dist);
  camera.lookAt(0, c.ty, 0);
  if (studio.visible || photo.visible) scene.fog.density = fogBase * Math.min(1, 15 / c.dist);
  if (rig.shake > .001) { camera.position.x += (rnd() - .5) * rig.shake * .2; camera.position.y += (rnd() - .5) * rig.shake * .2; }
}
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  update(dt);
  composer.render();
  if (S.snap) { const nm = S.snap; S.snap = null; snapshot(nm); }
  if (S.download) { S.download = false; canvas.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-pot.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }); }
}
function update(dt) {
  time += dt; frameN++;
  stageT += dt; S.idle = (S.idle || 0) + dt;
  runTweens(dt);
  UPDATE[stage] && UPDATE[stage](dt);
  if (stage === 'shape') show(nextBtn, S.interacted && stageT > 2.5 && !input.down);
  else if (stage === 'glaze') show(nextBtn, stageT > 2 && !GS.active);
  // the wheel
  if (!(stage === 'glaze' && GS.spinning) && stage !== 'reveal') wheelV = damp(wheelV, wheelTarget, stage === 'glaze' ? wheelLam : 1.4, dt);
  if (stage !== 'reveal' && stage !== 'fire') { spin += wheelV * dt; spinner.rotation.y = spin; head.rotation.y = spin; }
  sfx.hum(stage === 'glaze' || stage === 'title' ? wheelV * .25 : wheelV);
  // squash and wobble
  sqv += (-140 * sq - 9 * sqv) * dt; if (stage !== 'drop' || S.landed) sq += sqv * dt;
  const sx = 1 - sq * .55; wob.scale.set(sx, 1 + sq, sx);
  wob.position.x = pot.wob * .3 * (stage === 'center' || stage === 'drop' ? 1 : 0); wob.rotation.z = pot.wob * .06 * (stage === 'center' || stage === 'drop' ? 1 : 0);
  if (geoDirty && potMesh.visible) { updatePotGeometry(); geoDirty = false; }
  if (texDirty && potMesh.visible) compose();
  updateParticles(dt); updateCamera(dt); updateHint(dt);
  // atmosphere
  if (studio.visible && frameN % 2 === 0) drawGobo(time, stage === 'dry' ? S.wind || 1 : 1);
  beam.material.uniforms.time.value = time; dust.material.uniforms.time.value = time; embers.material.uniforms.time.value = time;
  grade.uniforms.time.value = time;
}
function snapshot(name) {
  try {
    const c2 = document.createElement('canvas'); c2.width = 200; c2.height = 250;
    const H = canvas.height * .78, W = H * .8;
    c2.getContext('2d').drawImage(canvas, (canvas.width - W) / 2, canvas.height * .08, W, H, 0, 0, 200, 250);
    const list = loadShelf(); list.unshift({ img: c2.toDataURL('image/jpeg', .8), name: name.replace('&amp;', '&') });
    localStorage.setItem('clay-shelf', JSON.stringify(list.slice(0, 14)));
  } catch { }
}

/* go */
resize();
setStage('title');
Object.assign(rig.c, { ty: rig.ty, dist: rig.dist * 1.3, yaw: rig.yaw - .25, pitch: rig.pitch + .1 });
renderer.compile(scene, camera);
requestAnimationFrame(t => { last = t; requestAnimationFrame(loop); setVeil(0, 2.2); });
// test hook: advance game time without waiting for frames
window.__clay = { advance(sec, step = 1 / 30) { for (let t = 0; t < sec; t += step) update(step); }, get stage() { return stage; }, pot, GS, get S() { return S; }, sp, setTool, setGlaze, Rat, maxR,
  jump(to = 'glaze', clay = 0) {
    clayIdx = clay; setStage('drop'); wob.position.y = 0; S.landed = true;
    pot.H = 2.6; pot.T = .2; pot.F = .3; pot.open = 1; pot.dome = .3; pot.wob = 0; pot.irr = 0; pot.depth = pot.H - pot.F;
    for (let i = 0; i < N; i++) { const h = i / (N - 1); pot.R[i] = .75 + .75 * Math.sin(Math.PI * Math.min(1, h * 1.2)) * (1 - h * .3) + (h > .85 ? (h - .85) * 2 : 0); }
    pot.V0 = volume(pot.T); look.wet = 0; look.bisque = 1; geoDirty = true; texDirty = true; updatePotGeometry(); computeRowGeom();
    setStage(to);
  } };
