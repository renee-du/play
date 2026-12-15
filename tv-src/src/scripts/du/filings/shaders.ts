// GLSL for the LED iron filings: the dots (instanced capsules), a bright-pass
// downsample and separable blur for the glow, and the composite onto the panel.

export const dotVert = /* glsl */ `
precision highp float;
attribute vec2 position;      // quad corner, -1..1
attribute vec2 aHome;         // cell centre, css px
attribute vec2 aRnd;          // two per-dot randoms
attribute vec4 aDyn;          // displacement xy, velocity xy (px, px/s)
attribute vec4 aFx;           // alignment xy, flash, lit
uniform vec2 uRes;            // css px
uniform float uPitch;
uniform float uTime;
uniform float uMotion;
uniform float uDpr;
varying vec2 vLocal;
varying float vSeg;
varying float vR;
varying vec3 vCore;
varying vec3 vEdge;
varying float vHalo;

const vec3 UNLIT  = vec3(0.060, 0.068, 0.185);
const vec3 ROYAL  = vec3(0.188, 0.220, 0.655);
const vec3 BLUE   = vec3(0.353, 0.396, 0.878);
const vec3 VIOLET = vec3(0.451, 0.369, 0.843);
const vec3 VIOLETHI = vec3(0.600, 0.470, 1.000);
const vec3 LAV    = vec3(0.902, 0.871, 0.969);
const vec3 HOT    = vec3(0.950, 0.940, 1.000);
const vec3 MID    = vec3(0.620, 0.650, 1.000);
const vec3 EDGE   = vec3(0.357, 0.388, 1.000);

float hash(float n) { return fract(sin(n) * 43758.5453); }

void main() {
  vec2 pos = aHome + aDyn.xy;
  vec2 vel = aDyn.zw;
  vec2 al = aFx.xy;
  float flash = aFx.z;
  float lit = aFx.w;
  float speed = length(vel);
  float alen = length(al);

  // Orientation: the field line it's sitting on, swung toward where it's going.
  vec2 dv = al * 1.0 + vel / 900.0;
  float dl = length(dv);
  vec2 dir = dl > 1e-4 ? dv / dl : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  // Stretch, in pitches: filings lengthen in the field, streaks lengthen with speed.
  float stretch = min(alen * 1.35 + speed / 260.0, 6.0);

  float r0 = uPitch * mix(0.33, 0.41, lit);
  float thin = mix(1.0, 0.62, smoothstep(0.0, 1.6, stretch));
  float r = r0 * thin;
  float seg = stretch * uPitch * 0.5;
  float pad = max(r * 1.6, 1.5 / uDpr) + uPitch * 0.35 * lit;

  vec2 corner = position * vec2(seg + r + pad, r + pad);
  vLocal = corner;
  vSeg = seg;
  vR = r;

  // Idle life: a slow sheen across the sign, and the odd pixel twinkling.
  float heat = clamp(speed / 700.0 + alen * 0.8, 0.0, 1.0);
  float sweep = fract(uTime * 0.085) * 2.6 - 0.8;
  float gx = (aHome.x + aHome.y * 0.35) / uRes.x;
  float sheen = exp(-pow((gx - sweep) / 0.07, 2.0)) * uMotion;
  float breathe = 1.0 + 0.06 * sin(uTime * 1.3 + aRnd.x * 6.283) * uMotion;
  float slot = floor(uTime * 0.45 + aRnd.x * 37.0);
  float h = hash(slot * 12.9898 + aRnd.y * 78.233);
  float ph = fract(uTime * 0.45 + aRnd.x * 37.0);
  float tw = step(mix(0.9975, 0.993, lit), h) * pow(sin(ph * 3.14159), 6.0) * uMotion;

  // Unlit: a dark bead that warms to royal/violet when it moves.
  float glowU = clamp(speed / 700.0, 0.0, 1.0) * 0.32 + alen * 0.42;
  vec3 uCore = UNLIT * (1.0 + 0.6 * tw) + mix(ROYAL, VIOLETHI, heat) * (glowU + tw * 0.35);
  vec3 uEdge = mix(ROYAL, VIOLET, heat) * (glowU * 0.4 + tw * 0.15);
  // Lit: a hot core in a blue halo, shifting violet-lavender with speed.
  float b = breathe * (1.0 + 0.35 * sheen + 0.6 * tw);
  vec3 lCore = mix(HOT, LAV, heat * 0.6) * b;
  vec3 lEdge = mix(mix(MID, EDGE, 0.5), VIOLETHI, heat * 0.8) * b;

  // Long streaks spread the same light over more glass.
  float spread = 1.0 / (1.0 + stretch * 0.3);
  vCore = (mix(uCore, lCore, lit) + mix(VIOLETHI * 0.45, HOT * 0.9, lit) * flash) * spread;
  vEdge = (mix(uEdge, lEdge, lit) + mix(VIOLET * 0.3, LAV * 0.6, lit) * flash) * spread;
  vHalo = mix(0.25 + heat * 0.6, 1.0, lit) + flash;

  vec2 p = pos + dir * corner.x + nrm * corner.y;
  vec2 clip = vec2(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

export const dotFrag = /* glsl */ `
precision highp float;
uniform float uDpr;
varying vec2 vLocal;
varying float vSeg;
varying float vR;
varying vec3 vCore;
varying vec3 vEdge;
varying float vHalo;
void main() {
  vec2 q = vec2(max(abs(vLocal.x) - vSeg, 0.0), vLocal.y);
  float d = length(q);
  float aa = 0.8 / uDpr;
  float disc = 1.0 - smoothstep(vR - aa, vR + aa, d);
  float inner = smoothstep(vR, 0.0, d);
  vec3 col = mix(vEdge * 1.6, vCore, inner * inner) * disc;
  float halo = exp(-d * d / (vR * vR * 2.2));
  col += vEdge * halo * 0.55 * vHalo * (1.0 - disc * 0.5);
  gl_FragColor = vec4(col, 1.0);
}
`;

export const fullVert = /* glsl */ `
precision highp float;
attribute vec3 position;
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// Bright pass + 4-tap box downsample.
export const downFrag = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uThreshold;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2( 1.0, -1.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2(-1.0,  1.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
  c *= 0.25;
  c = max(c - uThreshold, 0.0);
  gl_FragColor = vec4(c, 1.0);
}
`;

// 9-tap gaussian in 5 linear fetches.
export const blurFrag = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb * 0.2270270270;
  vec2 o1 = uDir * 1.3846153846, o2 = uDir * 3.2307692308;
  c += (texture2D(tSrc, vUv + o1).rgb + texture2D(tSrc, vUv - o1).rgb) * 0.3162162162;
  c += (texture2D(tSrc, vUv + o2).rgb + texture2D(tSrc, vUv - o2).rgb) * 0.0702702703;
  gl_FragColor = vec4(c, 1.0);
}
`;

export const compFrag = /* glsl */ `
precision highp float;
uniform sampler2D tScene;
uniform sampler2D tBloomA;
uniform sampler2D tBloomB;
uniform vec2 uRes;           // css px
uniform float uTime;
uniform vec3 uPointer;       // x, y (css px), presence
uniform vec4 uShock;         // x, y, radius, strength
uniform vec2 uScan;          // y (css px), strength
uniform float uRadius;
varying vec2 vUv;

const vec3 GROUND = vec3(0.022, 0.027, 0.085);
const vec3 NAVY   = vec3(0.063, 0.098, 0.369);
const vec3 ROYAL  = vec3(0.188, 0.220, 0.655);
const vec3 VIOLET = vec3(0.451, 0.369, 0.843);
const vec3 LAV    = vec3(0.902, 0.871, 0.969);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uRes;
  vec2 c = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  // The panel: near-black navy, a touch of lift in the middle.
  vec3 col = GROUND + NAVY * 0.16 * exp(-dot(c, c) * 2.2);
  col *= 1.0 - 0.35 * smoothstep(0.35, 1.1, length(c * vec2(0.8, 1.2)));

  // The magnet's own faint light under the glass.
  float R = min(uRes.x, uRes.y) * 0.32;
  vec2 dp = px - uPointer.xy;
  col += mix(ROYAL, VIOLET, 0.5) * 0.10 * uPointer.z * exp(-dot(dp, dp) / (R * R));

  vec3 scene = texture2D(tScene, vUv).rgb;
  vec3 bloom = texture2D(tBloomA, vUv).rgb * 0.75 + texture2D(tBloomB, vUv).rgb * 0.9;
  col += scene + bloom;

  // Shockwave: a thin lavender ring racing out.
  if (uShock.w > 0.001) {
    float d = length(px - uShock.xy);
    float w = 3.0 + uShock.z * 0.02;
    float ring = exp(-pow((d - uShock.z) / w, 2.0)) + 0.35 * exp(-pow((d - uShock.z + w * 4.0) / (w * 4.0), 2.0));
    col += mix(LAV, VIOLET, 0.4) * ring * uShock.w * 0.28;
  }
  // Refresh: the scanline, with a fading wake above it.
  if (uScan.y > 0.001) {
    float dy = px.y - uScan.x;
    float line = exp(-dy * dy / 6.0);
    float wake = dy < 0.0 ? exp(dy / 40.0) : 0.0;
    col += (LAV * line * 0.22 + ROYAL * wake * 0.07) * uScan.y;
  }
  // Gentle shoulder so stacked streaks glow white instead of clipping flat.
  col = col / (1.0 + max(col - 0.85, 0.0) * 0.6);
  col += (hash(px + fract(uTime)) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;
