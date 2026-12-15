// Channel dial: palette and noise shared by every channel's shader.
precision highp float;

const vec3 NAVY     = vec3(0.063, 0.098, 0.369);
const vec3 DEEP     = vec3(0.118, 0.173, 0.463);
const vec3 ROYAL    = vec3(0.188, 0.220, 0.655);
const vec3 BLUE     = vec3(0.353, 0.396, 0.878);
const vec3 VIOLET   = vec3(0.451, 0.369, 0.843);
const vec3 VIOLETHI = vec3(0.537, 0.431, 0.937);
const vec3 LAVENDER = vec3(0.902, 0.871, 0.969);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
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
