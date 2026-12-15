var e=`// Footer sign: passes the view- and object-space normals so the fragment
// shader can tell the letter faces, their bevels and their walls apart.
varying vec3 vN;     // view-space normal
varying vec3 vObjN;  // object-space normal; |z| is 1 on a face, 0 on a wall
varying vec3 vView;  // view-space position

void main() {
  vObjN = normal;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`,t=`// Footer sign: letters cut from the hero's screen. Each face shows the hero
// picture (navy core, blue and violet lobes, after illumination.frag.glsl),
// held still in screen space so the letters turn through it like windows.
// The bevel is the hero's lavender rim; the walls are Renee's indigo
// extrusion. The CRT pass (footerCrt.frag.glsl) adds the scanlines and slip.
precision highp float;

uniform float uTime;
uniform vec2 uMouse;   // eased pointer, drawing-buffer px, origin bottom-left
uniform float uHover;  // 0..1 eased pointer presence
uniform vec4 uBox;     // the word at rest: centre xy and half-size zw, px

varying vec3 vN;
varying vec3 vObjN;
varying vec3 vView;

const vec3 NAVY     = vec3(0.063, 0.098, 0.369);
const vec3 DEEP     = vec3(0.118, 0.173, 0.463);
const vec3 ROYAL    = vec3(0.188, 0.220, 0.655);
const vec3 BLUE     = vec3(0.353, 0.396, 0.878);
const vec3 VIOLET   = vec3(0.451, 0.369, 0.843);
const vec3 VIOLETHI = vec3(0.537, 0.431, 0.937);
const vec3 LAVENDER = vec3(0.902, 0.871, 0.969);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}

// The hero's gradient, framed on the word instead of the card.
vec3 picture(vec2 px, float t, out float orbit) {
  vec2 aspect = vec2(uBox.z / uBox.w, 1.0);
  vec2 q = (px - uBox.xy) / uBox.w;
  vec2 m = (uMouse - uBox.xy) / uBox.w;
  vec2 w = q + 0.16 * vec2(fbm(q * 0.9 + t * 0.07), fbm(q * 0.9 - t * 0.06 + 3.7)) - 0.08;

  vec2 c = 0.18 * aspect * vec2(sin(t * 0.13), 0.6 * cos(t * 0.17));
  c = mix(c, m * 0.55, 0.45 * uHover);
  float coreD = length((w - c) / (aspect * vec2(0.78, 0.6)));

  float ang = atan(w.y / aspect.y, w.x / aspect.x);
  orbit = 0.5 + 0.5 * cos(ang - t * 0.32 + 1.4 * fbm(w * 0.7 + t * 0.05));
  float orbit2 = 0.5 + 0.5 * cos(2.0 * ang + t * 0.21 + 2.0);
  vec3 ring = mix(BLUE, VIOLETHI, smoothstep(0.25, 0.9, orbit));
  ring = mix(ring, VIOLET, 0.35 * orbit2);

  vec3 col = mix(ring, ROYAL, smoothstep(1.25, 0.55, coreD));
  col = mix(col, DEEP, smoothstep(0.95, 0.2, coreD));
  col = mix(col, NAVY, smoothstep(0.6, 0.0, coreD) * 0.95);

  float md = length((q - m) / vec2(1.0, 1.4));
  col += uHover * 0.22 * exp(-md * md * 1.6) * mix(BLUE, VIOLETHI, orbit);
  return col;
}

void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(-vView);
  float nz = abs(normalize(vObjN).z);
  float face = smoothstep(0.97, 0.995, nz);
  float wall = 1.0 - smoothstep(0.02, 0.25, nz);
  float bevel = clamp(1.0 - face - wall, 0.0, 1.0);

  // Key from the upper left, a violet bounce from below, lavender at grazing angles.
  vec3 key = normalize(vec3(-0.45, 0.7, 0.55));
  float lam = max(dot(n, key), 0.0);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  float under = max(-n.y, 0.0);

  float orbit;
  vec3 pic = picture(gl_FragCoord.xy, uTime, orbit);

  vec3 faceCol = pic * (0.92 + 0.16 * lam);
  vec3 wallCol = mix(NAVY * 0.55, DEEP, lam) + VIOLET * 0.22 * under + VIOLETHI * 0.3 * fres;
  vec3 rimCol = mix(VIOLETHI, LAVENDER, 0.35 + 0.65 * lam) + LAVENDER * 0.2 * fres;

  vec3 col = faceCol * face + wallCol * wall + rimCol * bevel;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;export{e as n,t};