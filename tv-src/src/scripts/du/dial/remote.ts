// The channel dial's "remote" mode cursor: over the screen, a fine pointer becomes a little TV
// remote held at the set, its IR window on the pointer's hotspot. It trails the hand a touch and
// leans with the motion. A click pushes its CH+ rocker in, blinks the IR LED and throws a faint
// beam at the screen; the number keys on the real keyboard press the matching drawn keys. When
// the pointer leaves, the remote is set down: it drops and fades. It's fixed to the viewport so
// the tile never clips it.

const W = 44, H = 118;          // drawn size, css px
const HX = 22, HY = 5;          // hotspot: the IR window at the tip
const TILT = -14;               // degrees at rest, held like a pointer

const keyRects = () => {
  let out = '';
  for (let i = 0; i < 9; i++) {
    const x = 11 + (i % 3) * 8, y = 31 + Math.floor(i / 3) * 6;
    out += `<rect class="rm-k rm-k${i + 1}" x="${x}" y="${y}" width="6" height="3.2" rx="1.6" style="transform-box:fill-box;transform-origin:50% 50%"/>`;
  }
  return out;
};

const SVG = `
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:block;overflow:visible">
  <defs>
    <linearGradient id="rm-body" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#232846"/><stop offset=".45" stop-color="#2e3456"/><stop offset="1" stop-color="#14172e"/>
    </linearGradient>
    <linearGradient id="rm-face" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity=".16"/><stop offset=".25" stop-color="#ffffff" stop-opacity=".03"/><stop offset="1" stop-color="#000" stop-opacity=".18"/>
    </linearGradient>
    <radialGradient id="rm-ir" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#6a1a2c"/><stop offset="1" stop-color="#240910"/></radialGradient>
  </defs>
  <rect x="5" y="3" width="34" height="112" rx="13" fill="url(#rm-body)"/>
  <rect x="5" y="3" width="34" height="112" rx="13" fill="url(#rm-face)"/>
  <rect x="5.5" y="3.5" width="33" height="111" rx="12.5" fill="none" stroke="#ffffff" stroke-opacity=".12"/>
  <path d="M12 8.5c3-3.6 17-3.6 20 0v4.2H12z" fill="url(#rm-ir)"/>
  <path d="M14 8.2c2.5-2 13.5-2 16 0" stroke="#ff9aa8" stroke-opacity=".35" stroke-width=".8" fill="none"/>
  <circle class="rm-led" cx="${HX}" cy="${HY + 3}" r="2" fill="#5c1422"/>
  <circle cx="30" cy="22" r="3.6" fill="#e5484d"/><circle cx="29.2" cy="21" r="1.2" fill="#ffb3b6" fill-opacity=".6"/>
  <path d="M30 20v2.2" stroke="#fff" stroke-opacity=".8" stroke-width=".9" stroke-linecap="round"/>
  <g fill="#e6def7" fill-opacity=".8">${keyRects()}</g>
  <g class="rm-rocker" style="transform-box:fill-box;transform-origin:50% 30%">
    <rect x="15" y="53" width="14" height="34" rx="7" fill="#735ed7"/>
    <rect x="15" y="53" width="14" height="34" rx="7" fill="url(#rm-face)"/>
    <path d="M22 59.5v5M19.5 62h5" stroke="#f3effc" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M19.5 79h5" stroke="#f3effc" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M17 70h10" stroke="#3a2c8a" stroke-opacity=".6" stroke-width=".8"/>
  </g>
  <text x="10.5" y="71.5" fill="#e6def7" fill-opacity=".5" style="font:600 4.6px var(--font-primary, sans-serif);letter-spacing:.3px">CH</text>
  <circle cx="11.5" cy="96" r="2.4" fill="#5a65e0"/><circle cx="22" cy="96" r="2.4" fill="#5a65e0"/><circle cx="32.5" cy="96" r="2.4" fill="#5a65e0"/>
  <text x="22" y="108" text-anchor="middle" fill="#e6def7" fill-opacity=".38" style="font:600 4.8px var(--font-primary, sans-serif);letter-spacing:.6px">du</text>
</svg>`;

export interface Remote {
  move(x: number, y: number): void;   // client px
  show(): void;
  hide(): void;                       // set it down
  press(): void;                      // CH+ down, IR on
  release(): void;
  key(n: number): void;               // press drawn number key n (1-9)
  tick(dt: number): void;
  readonly visible: boolean;
}

export function createRemote(reduce: boolean): Remote {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;z-index:1000;pointer-events:none;opacity:0;`
    + `transform-origin:${HX}px ${HY}px;transition:opacity .2s var(--ease-out, ease-out);will-change:transform,opacity;`
    + 'filter:drop-shadow(0 10px 14px rgba(8,10,40,.35)) drop-shadow(0 2px 3px rgba(8,10,40,.35))';
  el.innerHTML = SVG;
  // the IR shimmer, thrown from the tip at the screen
  const beam = document.createElement('div');
  beam.style.cssText = `position:absolute;left:${HX - 44}px;top:${HY - 44}px;width:88px;height:88px;border-radius:50%;opacity:0;pointer-events:none;`
    + 'background:radial-gradient(circle,rgba(255,90,120,.0) 28%,rgba(255,90,120,.55) 38%,rgba(190,120,255,.25) 50%,rgba(160,120,255,0) 66%)';
  const glow = document.createElement('div');
  glow.style.cssText = `position:absolute;left:${HX - 10}px;top:${HY - 7}px;width:20px;height:20px;border-radius:50%;opacity:0;`
    + 'background:radial-gradient(circle,#ff5a6e 0,rgba(255,45,74,.5) 35%,rgba(255,45,74,0) 70%)';
  el.append(beam, glow);
  document.body.append(el);
  const led = el.querySelector<SVGCircleElement>('.rm-led')!;
  const rocker = el.querySelector<SVGGElement>('.rm-rocker')!;
  const keys = [...el.querySelectorAll<SVGRectElement>('.rm-k')];

  // position springs after the pointer; tilt leans with horizontal speed; "drop" sets it down
  const s = { x: -200, y: -200, tx: -200, ty: -200, vx: 0, vy: 0, tilt: TILT, tv: 0, dip: 1, dipV: 0, dipT: 1, drop: 1, on: false };
  let held = false, blinkUntil = 0, blinkT = 0;
  const place = () => {
    const dy = s.drop * 26, rot = s.tilt + s.drop * 10;
    el.style.transform = `translate(${(s.x - HX).toFixed(2)}px, ${(s.y - HY + dy).toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${(s.dip * (1 - s.drop * 0.06)).toFixed(4)})`;
  };
  const blink = (ms: number) => { blinkUntil = performance.now() + ms; };
  const pulse = (node: Element) => (node as SVGElement).animate(
    [{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(.82)', filter: 'brightness(1.6)', offset: 0.25 }, { transform: 'scale(1)', filter: 'brightness(1)' }],
    { duration: 380, easing: 'cubic-bezier(.3,.7,.4,1)' },
  );

  return {
    get visible() { return s.on; },
    move(x, y) {
      s.tx = x; s.ty = y;
      if (!s.on || reduce) { s.x = x; s.y = y; s.vx = s.vy = 0; }
      place();
    },
    show() {
      if (s.on) return;
      s.on = true; s.x = s.tx; s.y = s.ty;
      if (reduce) s.drop = 0;
      el.style.opacity = '1';
      place();
    },
    hide() {
      if (!s.on) return;
      s.on = false; held = false; s.dipT = 1;
      el.style.opacity = '0';
      if (reduce) s.drop = 1;
    },
    press() {
      held = true;
      s.dipT = 0.93;
      rocker.style.transition = 'transform 70ms cubic-bezier(.3,0,.5,1), filter 70ms';
      rocker.style.transform = 'scale(.86)';
      rocker.style.filter = 'brightness(.8)';
      blink(170);
      beam.animate([{ opacity: 1, transform: 'scale(.2)' }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 340, easing: 'cubic-bezier(.2,.7,.3,1)' });
    },
    release() {
      held = false;
      s.dipT = 1;
      rocker.style.transition = 'transform 420ms cubic-bezier(.34,1.8,.5,1), filter 200ms';
      rocker.style.transform = 'scale(1)';
      rocker.style.filter = 'none';
    },
    key(n) {
      const k = keys[n - 1];
      if (!k) return;
      pulse(k);
      blink(150);
      if (s.on) beam.animate([{ opacity: 0.8, transform: 'scale(.2)' }, { opacity: 0, transform: 'scale(1.4)' }], { duration: 300, easing: 'cubic-bezier(.2,.7,.3,1)' });
    },
    tick(dt) {
      // set down / picked up
      if (!reduce) s.drop += ((s.on ? 0 : 1) - s.drop) * (1 - Math.exp(-dt * (s.on ? 14 : 7)));
      if (!s.on && s.drop > 0.98) return;
      // a held button keeps the IR flickering, as when a remote scans
      const now = performance.now();
      blinkT += dt;
      const lit = now < blinkUntil || (held && Math.sin(blinkT * 38) > 0.2);
      led.setAttribute('fill', lit ? '#ff3b52' : '#5c1422');
      glow.style.opacity = lit ? '1' : '0';
      // Stiff springs: integrate in small substeps so a slow frame (a big display, a busy page)
      // can't blow them up. One 50 ms step of the k=900 spring used to fling the remote off to
      // x = -1e13, which is why it vanished.
      const n = Math.ceil(dt / (1 / 240));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        if (!reduce) {
          const k = 900, c = 2 * Math.sqrt(k) * 0.9;
          s.vx += ((s.tx - s.x) * k - s.vx * c) * h;
          s.vy += ((s.ty - s.y) * k - s.vy * c) * h;
          s.x += s.vx * h; s.y += s.vy * h;
          const lean = TILT + Math.max(-14, Math.min(14, s.vx * 0.012));
          s.tv += ((lean - s.tilt) * 260 - s.tv * 22) * h;
          s.tilt += s.tv * h;
        }
        s.dipV += ((s.dipT - s.dip) * 700 - s.dipV * (reduce ? 60 : 24)) * h;
        s.dip += s.dipV * h;
      }
      if (![s.x, s.y, s.vx, s.vy, s.tilt, s.dip].every(Number.isFinite)) {
        s.x = s.tx; s.y = s.ty; s.vx = s.vy = 0; s.tilt = TILT; s.tv = 0; s.dip = 1; s.dipV = 0;
      }
      place();
    },
  };
}
