// /tv: "let's du this" on a small black portable television. The set is a photograph
// (public/tv/set.webp); the picture is the channel dial (du/dial.ts), laid into the photo's
// glass with a screen blend, so the glass's own grey and its window reflection stay where the
// raster is dark (the power line, the dot, the set switched off). Over the picture go a black
// backing (as the raster opens), the reflection again, faintly, and the picture's light on the
// recess around the glass.
import { mount } from '../du/dial';

const NAMES = ['Spin it', 'LED morph', 'Message marquee', 'Chrome on ice', 'Postcard', 'Neon lights'];
const HOLD_MS = 180;

export function mountTv(tv: HTMLElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const q = <T extends HTMLElement>(s: string) => tv.querySelector<T>(s)!;
  const host = q('[data-du]');
  const black = q('.tv-black'), glare = q('.tv-glare'), after = q('.tv-after');
  const spill = q<HTMLCanvasElement>('.tv-spill');
  const sctx = spill.getContext('2d')!;
  const spillMask = new Image();
  spillMask.src = '/tv/spill-mask.png';
  const osd = q('.tv-osd');
  const wake = q<HTMLButtonElement>('.tv-wake');
  const powerBtn = q<HTMLButtonElement>('[data-btn="power"]');
  const dial = mount(host);
  host.style.background = 'transparent';

  // ── The rim: the tube's outline (a superellipse fitted to the photo's glass, in photo px) ──
  const RIM = { cx: 568.5, cy: 417.5, a: 413.5, b: 297, n: 5.25 };
  const rim = q<HTMLCanvasElement>('.tv-rim');
  const drawRim = () => {
    const r = rim.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    rim.width = Math.round(r.width * dpr); rim.height = Math.round(r.height * dpr);
    const k = rim.width / 1200;                       // canvas px per photo px
    const c = rim.getContext('2d')!;
    const path = (inset = 0) => {
      const p = new Path2D();
      const e = 2 / RIM.n, a = RIM.a - inset, b = RIM.b - inset;
      for (let i = 0; i <= 720; i++) {
        const t = (i / 720) * Math.PI * 2, ct = Math.cos(t), st = Math.sin(t);
        const x = (RIM.cx + a * Math.sign(ct) * Math.abs(ct) ** e) * k, y = (RIM.cy + b * Math.sign(st) * Math.abs(st) ** e) * k;
        if (i) p.lineTo(x, y); else p.moveTo(x, y);
      }
      p.closePath();
      return p;
    };
    const edge = path();
    c.clearRect(0, 0, rim.width, rim.height);
    // the glass curving away: a soft darkening just inside the edge
    c.save(); c.clip(edge);
    c.filter = `blur(${(9 * k).toFixed(1)}px)`;
    c.lineWidth = 26 * k; c.strokeStyle = 'rgba(0,0,0,0.5)'; c.stroke(edge);
    c.filter = `blur(${(2.5 * k).toFixed(1)}px)`;
    c.lineWidth = 9 * k; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.stroke(edge);
    // a catch of light along the top-left of the curve, and a fainter one from the floor below
    c.filter = `blur(${(1.2 * k).toFixed(1)}px)`;
    const g = c.createLinearGradient(RIM.cx * k - RIM.a * k, RIM.cy * k - RIM.b * k, RIM.cx * k, RIM.cy * k);
    g.addColorStop(0, 'rgba(255,255,255,0.30)'); g.addColorStop(0.55, 'rgba(255,255,255,0)');
    c.lineWidth = 2.2 * k; c.strokeStyle = g; c.stroke(path(6));
    const f = c.createLinearGradient(0, (RIM.cy + RIM.b) * k, 0, RIM.cy * k);
    f.addColorStop(0, 'rgba(255,255,255,0.10)'); f.addColorStop(0.3, 'rgba(255,255,255,0)');
    c.strokeStyle = f; c.stroke(path(5));
    c.restore();
    // the rim itself, over the bezel's cut: crisp at any resolution
    c.filter = 'none';
    c.lineWidth = 7 * k; c.strokeStyle = '#0a0a0b'; c.stroke(edge);
    c.lineWidth = 1.2 * k; c.strokeStyle = 'rgba(0,0,0,0.9)'; c.stroke(path(-3.2));
  };
  new ResizeObserver(drawRim).observe(rim);

  let on = false, offAt = -10;
  const now = () => performance.now() / 1000;
  const glow = new Float32Array(36);
  const glowSrc = dial.glow();

  // ── On-screen display: the channel, and the menu's channel list ──
  let osdTimer = 0;
  const showOsd = (html: string, kind: string, ms: number) => {
    if (!on) return;
    osd.innerHTML = html;
    osd.dataset.kind = kind;
    osd.classList.add('on');
    clearTimeout(osdTimer);
    osdTimer = window.setTimeout(() => osd.classList.remove('on'), ms);
  };
  const hideOsd = () => { clearTimeout(osdTimer); osd.classList.remove('on'); };
  const menuOsd = (toggle = true) => {
    if (toggle && osd.classList.contains('on') && osd.dataset.kind === 'menu') { hideOsd(); return; }
    const ch = dial.state().channel;
    const rows = NAMES.map((n, i) => `<li class="${i === ch ? 'sel' : ''}"><span>${String(i + 1).padStart(2, '0')}</span>${n.toUpperCase()}</li>`).join('');
    showOsd(`<div class="osd-menu"><p>CHANNELS</p><ol>${rows}</ol></div>`, 'menu', 3200);
  };
  let lastCh = 0, inkDark = false;

  // ── Power ──
  const setPower = (want: boolean) => {
    if (want === on) return;
    on = want;
    dial.power(on);
    tv.classList.toggle('is-on', on);
    if (on) tv.classList.add('was-on');
    else { offAt = now(); hideOsd(); }
    wake.hidden = on;
    powerBtn.setAttribute('aria-pressed', String(on));
    host.setAttribute('aria-hidden', String(!on));
    kick();
  };

  // ── Buttons: the caps travel on press; CH ± held scans ──
  tv.querySelectorAll<HTMLButtonElement>('[data-btn]').forEach((b) => {
    const kind = b.dataset.btn!;
    let p: { id: number; timer: number; scanning: boolean } | null = null;
    const act = () => {
      if (kind === 'power') setPower(!on);
      else if (!on) return;
      else if (kind === 'ch+' || kind === 'ch-') dial.step(kind === 'ch+' ? 1 : -1);
      else if (kind === 'menu') menuOsd();
    };
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      b.classList.add('down');
      const pp = { id: e.pointerId, timer: 0, scanning: false };
      p = pp;
      if (kind === 'ch+' || kind === 'ch-')
        pp.timer = window.setTimeout(() => { if (on) { pp.scanning = true; dial.scan(kind === 'ch+' ? 1 : -1); } }, HOLD_MS);
    });
    const up = (e: PointerEvent, cancel = false) => {
      if (!p || e.pointerId !== p.id) return;
      clearTimeout(p.timer);
      b.classList.remove('down');
      if (p.scanning) dial.endScan();
      else if (!cancel) act();
      p = null;
    };
    b.addEventListener('pointerup', (e) => up(e));
    b.addEventListener('pointercancel', (e) => up(e, true));
    b.addEventListener('lostpointercapture', (e) => up(e, true));
    b.addEventListener('click', (e) => {          // keyboard: Enter / Space
      if (e.detail !== 0) return;
      b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 110);
      act();
    });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  wake.addEventListener('click', () => setPower(true));
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'p' || e.key === 'P') setPower(!on);
  });

  // ── Per frame, while anything moves ──
  let running = false, lastT = now();
  const smooth = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const rgb = (i: number, k: number) => `rgb(${[0, 1, 2].map((c) => Math.round(Math.min(1, glow[i * 3 + c] * k) * 255)).join(',')})`;
  const avg = (cells: number[]) => {
    const o = [0, 0, 0];
    for (const i of cells) for (let c = 0; c < 3; c++) o[c] += glow[i * 3 + c] / cells.length;
    return `rgb(${o.map((v) => Math.round(Math.min(1, v) * 255)).join(',')})`;
  };
  void rgb;
  const frame = () => {
    const t = now(), dt = Math.min(t - lastT, 0.1);
    lastT = t;
    const st = dial.state(), pw = st.power;
    const k = 1 - Math.exp(-dt * 7);
    for (let i = 0; i < 36; i++) glow[i] += (glowSrc[i] - glow[i]) * k;
    // the glass goes black behind the picture as the raster opens
    const dark = smooth(0.25, 0.8, pw);
    black.style.opacity = dark.toFixed(3);
    glare.style.opacity = (dark * 0.42).toFixed(3);
    // the picture's light on the recess, coloured by what's on screen nearest each side
    const light = pw < 0.28 ? 0.12 * (pw / 0.28) : 0.12 + 0.88 * Math.min(1, (pw - 0.28) / 0.72);
    spill.style.opacity = (light * 0.5).toFixed(3);
    if (light > 0.01 && spillMask.complete && spillMask.naturalWidth) {
      // each side of the recess takes the colour of the picture nearest it, through the mask
      const { width: w, height: h } = spill;
      sctx.globalCompositeOperation = 'source-over';
      sctx.clearRect(0, 0, w, h);
      const gy = sctx.createLinearGradient(0, h * 0.08, 0, h * 0.75);
      gy.addColorStop(0, avg([0, 1, 2, 3])); gy.addColorStop(0.5, avg([4, 5, 6, 7])); gy.addColorStop(1, avg([8, 9, 10, 11]));
      sctx.fillStyle = gy; sctx.fillRect(0, 0, w, h);
      const gx = sctx.createLinearGradient(w * 0.1, 0, w * 0.85, 0);
      gx.addColorStop(0, avg([0, 4, 8])); gx.addColorStop(0.35, 'rgba(0,0,0,0)'); gx.addColorStop(0.65, 'rgba(0,0,0,0)'); gx.addColorStop(1, avg([3, 7, 11]));
      sctx.globalAlpha = 0.6; sctx.fillStyle = gx; sctx.fillRect(0, 0, w, h); sctx.globalAlpha = 1;
      sctx.globalCompositeOperation = 'destination-in';
      sctx.drawImage(spillMask, 0, 0, w, h);
      tv.style.setProperty('--floor', avg([8, 9, 10, 11]));
      tv.style.setProperty('--floor-a', (light * 0.14).toFixed(3));
    }
    // afterglow: the dot left behind as the set switches off, fading
    const since = t - offAt - 0.4;
    const a = !on && since > -0.05 && since < 3 ? Math.exp(-Math.max(since, 0) / (reduce ? 0.12 : 0.45)) : 0;
    after.style.opacity = a.toFixed(3);
    after.style.setProperty('--core', Math.exp(-Math.max(since, 0) / (reduce ? 0.06 : 0.16)).toFixed(3));
    // the on-screen text: dark on a light picture, green on a dark one (with a little hysteresis)
    if (on && dark > 0.9) {
      let lum = 0;
      for (let i = 0; i < 12; i++) lum += (0.2126 * glow[i * 3] + 0.7152 * glow[i * 3 + 1] + 0.0722 * glow[i * 3 + 2]) / 12;
      const want = inkDark ? lum > 0.45 : lum > 0.58;
      if (want !== inkDark) { inkDark = want; osd.classList.toggle('ink-dark', inkDark); dial.osdInk(inkDark ? 'dark' : 'light'); }
    }
    if (on && st.channel !== lastCh) {
      lastCh = st.channel;
      if (osd.classList.contains('on') && osd.dataset.kind === 'menu') menuOsd(false);
    }
    const busy = on || pw > 0 || t - offAt < 3.5;
    if (busy) requestAnimationFrame(frame); else running = false;
  };
  function kick() {
    if (running) return;
    running = true; lastT = now();
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  wake.hidden = false;
  host.setAttribute('aria-hidden', 'true');
  // Show the set only when all of it is here: the photos decoded, the light mask, the fonts, and the
  // picture's first frame; then it appears whole, at once (or after 4 s, whatever has arrived).
  const decoded = (img: HTMLImageElement) => img.decode().catch(() => undefined);
  const imgs = [...tv.querySelectorAll<HTMLImageElement>('img')].map(decoded);
  const mask = spillMask.decode().catch(() => undefined);
  const frame2 = new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  const reveal = () => tv.classList.add('ready');
  Promise.all([...imgs, mask, document.fonts.ready, frame2]).then(reveal);
  setTimeout(reveal, 4000);

  // Dev only: screenshot scripts drive the set.
  if (import.meta.env.DEV) (window as unknown as { tv: unknown }).tv = { setPower, dial, menuOsd };
}
