// Chrome: polished metal "let's du this" in a dark studio, standing on a floor of black ice.
// Drag it and it slides: it follows the pointer with a little weight, a throw carries on with
// barely any friction, it bounces softly off the frame, leans into its travel and wobbles as it
// comes to rest. Left alone for a while it drifts back to the middle.
import * as THREE from 'three';
import { phraseGeometry, rows } from './text';
import type { Channel, Frame, StationInput } from './channels';
import common from '../../../shaders/du/dialCommon.glsl?raw';
import quadVert from '../../../shaders/du/dialQuad.vert.glsl?raw';
import chromeCommon from '../../../shaders/du/dialChrome.glsl?raw';
import chromeVert from '../../../shaders/du/dialChrome.vert.glsl?raw';
import chromeFrag from '../../../shaders/du/dialChrome.frag.glsl?raw';
import chromeBgFrag from '../../../shaders/du/dialChromeBg.frag.glsl?raw';

const quadGeo = new THREE.BufferGeometry();
quadGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const quadCam = new THREE.Camera();

// ── Feel ──
const GRAB_W = 30;        // rad/s: how tightly a held phrase follows the pointer (critically damped)
const GLIDE_TAU = 0.85;   // s: velocity e-folding time when sliding free (≈ 2.5 s to a stop)
const CATCH_TAU = 0.3;    // s: …and once it's nearly stopped, so it settles with a small catch
const CATCH_V = 0.05;     // phrase widths/s below which the catch takes over
const WALL_K = 300;       // 1/s²: the frame edges are springs, not walls
const WALL_C = 14;        // 1/s: …under-damped, so it bounces off a little
const THROW_MS = 80;      // release velocity is measured over this window
const MAX_V = 3.5;        // phrase widths/s
const IDLE_S = 5;         // s without input before it drifts home
const HOME_TAU = 4.5;     // s: …and how slowly
const STEP = 1 / 240;     // fixed substep

/** Critically/under-damped spring step for one scalar (semi-implicit Euler). */
function spring(s: { x: number; v: number }, target: number, w: number, zeta: number, h: number, kick = 0) {
  s.v += (w * w * (target - s.x) - 2 * zeta * w * s.v + kick) * h;
  s.x += s.v * h;
}

/** Past [lo, hi] the value gives less and less, approaching `give` beyond the edge. */
function rubber(x: number, lo: number, hi: number, give: number) {
  const ease = (o: number) => give * (1 - 1 / (o / give + 1));
  return x > hi ? hi + ease(x - hi) : x < lo ? lo - ease(lo - x) : x;
}

export function chrome(): Channel {
  const shared = { uTime: { value: 0 }, uYaw: { value: 0.3 }, uRes: { value: new THREE.Vector2() }, uFloor: { value: 0.3 } };
  const bgMat = new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: common + chromeCommon + chromeBgFrag, uniforms: shared, depthTest: false, depthWrite: false });
  const bg = new THREE.Scene();
  const bgMesh = new THREE.Mesh(quadGeo, bgMat);
  bgMesh.frustumCulled = false;
  bg.add(bgMesh);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  // the slide, in world units on the floor (x across, z towards the camera), shared by the mirror's streaks
  const motion = { uVel: { value: new THREE.Vector2() } };
  const mat = (mirror: boolean, ghost = 0) => new THREE.ShaderMaterial({
    vertexShader: chromeVert,
    fragmentShader: common + chromeCommon + chromeFrag,
    uniforms: { ...shared, ...motion, uMirror: { value: mirror ? 1 : 0 }, uFloorH: { value: 0 }, uGhost: { value: ghost } },
    side: mirror ? THREE.BackSide : THREE.FrontSide,
    transparent: ghost > 0,
    depthWrite: ghost === 0,
  });
  const solid = new THREE.Mesh(new THREE.BufferGeometry(), mat(false));
  const mirror = new THREE.Mesh(solid.geometry, mat(true));
  // the letters pivot on their base, so a lean rocks them on the ice
  const body = new THREE.Group();
  const group = new THREE.Group();
  body.add(solid);
  group.add(body);
  // the reflection is the solid's whole transform flipped about the floor plane
  const mirrorGroup = new THREE.Group();
  mirrorGroup.matrixAutoUpdate = false;
  mirrorGroup.add(mirror);
  // trailing copies of the reflection: the smear on the ice at speed
  const GHOSTS = 4;
  const ghosts = Array.from({ length: GHOSTS }, (_, i) => {
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    const m = new THREE.Mesh(solid.geometry, mat(true, 1 - i / GHOSTS));
    m.renderOrder = 2;
    g.add(m);
    g.visible = false;
    return g;
  });
  scene.add(group, mirrorGroup, ...ghosts);

  let lines = -1, floorY = 0, width = 1, dist = 10, cssH = 1, front = 0.2;
  let reduce = false;
  const v = new THREE.Vector3();
  const flip = new THREE.Matrix4(), trail = new THREE.Matrix4();

  // ── The slide ──
  const px = { x: 0, v: 0 }, pz = { x: 0, v: 0 };          // position and velocity, world units
  const yaw = { x: 0, v: 0 }, roll = { x: 0, v: 0 }, pitch = { x: 0, v: 0 };
  const aim = { x: 0, z: 0 };                               // where the held pointer puts it
  const hand = { x: 0, z: 0 };                              // the pointer's own travel, unbounded
  let held = false, touch = false, lastInput = -1e9, lastT = -1, frameMs = 16, lastWall = 0;
  const samples: { t: number; x: number; z: number }[] = [];
  const now = () => performance.now();

  const bounds = () => {
    // how far it can go before its ends meet the frame (wider room when pushed back)
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const zMin = -dist * 0.75, zMax = dist * 0.22;
    const halfVis = (z: number) => tanV * camera.aspect * (dist - z);
    // the walls are the screen's own edges: the letters' front faces (nearer the camera, so wider)
    // meet the tube's curved edge, whatever the screen's width
    const xMax = (z: number) => Math.max(0, halfVis(z + front + 0.12) * (camera.aspect < 1.3 ? 0.88 : 0.955) - width * 0.5);
    return { zMin, zMax, xMax };
  };
  const pxPerUnit = () => cssH / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(dist - pz.x, 1));

  const ensure = (() => {
    let key = '';
    return (f: Frame) => {
      const k = `${f.W}x${f.H}`;
      if (k === key) return;
      key = k;
      const want = f.cssW / f.cssH < 1.3 ? 2 : 1;
      if (want !== lines) {
        lines = want;
        solid.geometry.dispose();
        solid.geometry = phraseGeometry(rows(want === 2), { depth: 0.22, curveSegments: 16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.035, bevelSegments: 10 });
        mirror.geometry = solid.geometry;
        for (const g of ghosts) (g.children[0] as THREE.Mesh).geometry = solid.geometry;
      }
      camera.aspect = f.W / f.H;
      camera.updateProjectionMatrix();
      const size = solid.geometry.boundingBox!.getSize(new THREE.Vector3());
      width = size.x;
      front = size.z / 2;
      floorY = -size.y / 2 - 0.02;
      body.position.y = -floorY;           // the group's origin sits on the floor, under the phrase
      group.position.y = floorY;
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const fill = lines === 2 ? 0.7 : 0.62, fillH = 0.5;
      dist = Math.max(size.x / 2 / (fill * tanV * camera.aspect), size.y / 2 / (fillH * tanV)) + size.z / 2;
      camera.position.set(0, size.y * 0.35 + dist * 0.06, dist);
      camera.lookAt(0, -size.y * 0.12, 0);
      camera.updateMatrixWorld();
      v.set(0, floorY, -0.5).project(camera);
      shared.uFloor.value = v.y * 0.5 + 0.5;
      shared.uRes.value.set(f.W, f.H);
      const floorH = floorY;
      (mirror.material as THREE.ShaderMaterial).uniforms.uFloorH.value = floorH;
      for (const g of ghosts) ((g.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uFloorH.value = floorH;
      flip.makeTranslation(0, 2 * floorY, 0).multiply(new THREE.Matrix4().makeScale(1, -1, 1));
    };
  })();

  function clampToBounds() {
    const b = bounds();
    pz.x = THREE.MathUtils.clamp(pz.x, b.zMin, b.zMax);
    const xm = b.xMax(pz.x);
    px.x = THREE.MathUtils.clamp(px.x, -xm, xm);
  }

  function step(h: number, t: number) {
    const b = bounds();
    if (held) {
      if (reduce) {
        px.x = aim.x; pz.x = aim.z; px.v = pz.v = 0;
      } else {
        spring(px, aim.x, GRAB_W, 1, h);
        spring(pz, aim.z, GRAB_W, 1, h);
      }
    } else if (!reduce) {
      // ice: almost no friction while it's moving, a soft catch at the very end
      const speed = Math.hypot(px.v, pz.v) / width;
      const tau = THREE.MathUtils.lerp(CATCH_TAU, GLIDE_TAU, THREE.MathUtils.smoothstep(speed, CATCH_V * 0.5, CATCH_V * 2));
      const keep = Math.exp(-h / tau);
      px.v *= keep; pz.v *= keep;
      // the frame edges: springs that push back once it's past them
      const xm = b.xMax(pz.x);
      const over = (p: number, lo: number, hi: number) => (p > hi ? p - hi : p < lo ? p - lo : 0);
      const ox = over(px.x, -xm, xm), oz = over(pz.x, b.zMin, b.zMax);
      if (ox) px.v += (-WALL_K * ox - WALL_C * px.v) * h;
      if (oz) pz.v += (-WALL_K * oz - WALL_C * pz.v) * h;
      // left alone a while, it drifts home
      const idle = THREE.MathUtils.smoothstep(t - lastInput, IDLE_S, IDLE_S + 3);
      px.x += px.v * h;
      pz.x += pz.v * h;
      if (idle > 0) {
        const home = Math.exp(-idle * h / HOME_TAU);
        px.x *= home; pz.x *= home;
      }
    }
    if (reduce) { yaw.x = roll.x = pitch.x = 0; yaw.v = roll.v = pitch.v = 0; return; }
    // lean gently into the travel and ease back upright: critically damped, so it never rocks
    const nvx = px.v / width, nvz = pz.v / width;
    spring(yaw, THREE.MathUtils.clamp(nvx * 0.05, -0.1, 0.1), 6, 1, h);
    spring(roll, 0, 8, 1, h);
    spring(pitch, THREE.MathUtils.clamp(nvz * 0.02, -0.03, 0.03), 6, 1, h);
  }

  function throwVelocity() {
    // over the last ~80 ms, or a couple of frames when frames are slower than that
    const t1 = now(), win = Math.max(THROW_MS, frameMs * 2.5);
    const b = samples[samples.length - 1];
    if (!b || samples.length < 2 || t1 - b.t > win) return { x: 0, z: 0 };   // held still, then let go
    // the oldest sample inside the window (or, with very coalesced events, the one before the last)
    const a = samples.find((s) => t1 - s.t <= win && s !== b) ?? samples[samples.length - 2];
    const dt = (b.t - a.t) / 1000;
    if (dt < 0.008) return { x: 0, z: 0 };
    let x = (b.x - a.x) / dt, z = (b.z - a.z) / dt;
    const s = Math.hypot(x, z) / width;
    if (s > MAX_V) { x *= MAX_V / s; z *= MAX_V / s; }
    return { x, z };
  }

  if (import.meta.env.DEV) {
    // the preview's screenshot scripts: read the slide, or throw it without a pointer
    (globalThis as { chromeIce?: unknown }).chromeIce = Object.assign(() => ({ x: px.x / width, z: pz.x / width, vx: px.v / width, vz: pz.v / width, xMax: bounds().xMax(pz.x) / width, yaw: yaw.x, roll: roll.x, held, t: lastT }), {
      fling(vx: number, vz = 0) { px.v = vx * width; pz.v = vz * width; lastInput = lastT; },
    });
  }

  return {
    name: 'chrome',
    prepare: ensure,
    input(e: StationInput) {
      if (e.kind === 'press') {
        held = true;
        touch = e.touch;
        aim.x = hand.x = px.x; aim.z = hand.z = pz.x;
        samples.length = 0;
        samples.push({ t: now(), x: aim.x, z: aim.z });
        lastInput = lastT;
      } else if (e.kind === 'drag') {
        if (!held) return;
        const k = 1 / pxPerUnit();
        hand.x += e.dx * k;
        // pulling down brings it forward, pushing up slides it back across the ice (not on touch:
        // there the vertical is the page's)
        if (!touch) hand.z += e.dy * k * 2.6;
        // past the edges the hand meets the give of a rubber band, then the springs throw it back
        const b = bounds();
        aim.z = rubber(hand.z, b.zMin, b.zMax, width * 0.25);
        const xm = b.xMax(aim.z);
        aim.x = rubber(hand.x, -xm, xm, width * 0.03);
        const t = now();
        samples.push({ t, x: aim.x, z: aim.z });
        while (samples.length > 2 && t - samples[0].t > 250) samples.shift();
        lastInput = lastT;
      } else if (e.kind === 'release') {
        if (!held) return;
        held = false;
        if (reduce) { px.v = pz.v = 0; clampToBounds(); }
        else {
          const tv = throwVelocity();
          px.v = tv.x; pz.v = tv.z;
        }
        lastInput = lastT;
      } else if (e.kind === 'leave') {
        // the dial is leaving this station (or the mouse left): let go, keeping whatever speed it has
        if (held) { held = false; if (reduce) clampToBounds(); }
      }
    },
    draw(f, target) {
      ensure(f);
      reduce = f.reduce;
      cssH = f.cssH;
      // frame-rate independent: clamp the frame's dt, then fixed substeps
      let dt = lastT < 0 || f.t < lastT ? 1 / 60 : Math.min(f.t - lastT, 0.1);
      const wall = now();
      frameMs = THREE.MathUtils.lerp(frameMs, Math.min(wall - lastWall, 250), 0.3);
      lastWall = wall;
      if (lastT < 0) lastInput = f.t;
      lastT = f.t;
      while (dt > 1e-6) {
        const h = Math.min(STEP, dt);
        step(h, f.t);
        dt -= h;
      }
      const m = f.mouse;
      const hover = held ? 0 : m.hover;
      const sway = f.reduce ? 0 : Math.sin(f.t * 0.45) * 0.26;
      group.position.x = px.x;
      group.position.z = pz.x;
      group.rotation.set(pitch.x - m.y * 0.05 * hover, sway + yaw.x + m.x * 0.3 * hover, roll.x, 'YXZ');
      group.updateMatrixWorld(true);
      mirrorGroup.matrix.multiplyMatrices(flip, body.matrixWorld);
      mirrorGroup.matrixWorldNeedsUpdate = true;
      // the smear: copies of the reflection strung out behind it, fading in with speed
      const speed = Math.hypot(px.v, pz.v) / width;
      const smear = f.reduce ? 0 : THREE.MathUtils.smoothstep(speed, 0.25, 2.2);
      motion.uVel.value.set(px.v / width, pz.v / width);
      ghosts.forEach((g, i) => {
        g.visible = smear > 0.01;
        if (!g.visible) return;
        const back = (i + 1) * 0.022;   // seconds behind
        g.matrix.multiplyMatrices(trail.makeTranslation(-px.v * back, 0, -pz.v * back), mirrorGroup.matrix);
        g.matrixWorldNeedsUpdate = true;
        const u = ((g.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms;
        u.uGhost.value = smear * 0.45 * (1 - i / GHOSTS);
      });
      shared.uTime.value = f.t;
      const r = f.renderer;
      r.setRenderTarget(target);
      r.render(bg, quadCam);
      r.autoClear = false;
      r.clearDepth();
      r.render(scene, camera);
      r.autoClear = true;
    },
  };
}
