// Channel 4, neon: "let's du this" bent in glass tube around each letter's outline, on a brick
// wall it lights. The tube is the band where a blurred fill of the letters crosses one half, so
// every outline (counters included) becomes one smooth, round-ended tube without seams. "du" is
// on its own transformer: it's violet and it sputters.
uniform sampler2D tA;   // "let's" and "this": R tube blur, G near glow, B far glow
uniform sampler2D tB;   // "du", the same
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform float uLa;      // brightness of each transformer, 0..1, flicker included
uniform float uLb;
uniform sampler2D tC;   // the pulsing letter alone (the one under the pointer), the same channels
uniform float uCout;    // how much of its light the pulse has taken, 0..1
uniform float uCb;      // 1 if it's in "du" (on transformer B)

float tube(float b) {
  float t = 1.0 - clamp(abs(b - 0.5) / 0.26, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = gl_FragCoord.xy / uDpr;   // css px
  vec3 a = texture2D(tA, uv).rgb;
  vec3 b = texture2D(tB, uv).rgb;
  // the glass is there whether it's lit or not
  float ta0 = tube(a.r), tb0 = tube(b.r);
  // the pulsing letter: take away the share of its light the pulse has taken, tube and glow alike,
  // so the wall round it darkens exactly as much as its light goes
  // (the tube is a band of the blurred fill, so it's dimmed by its own tube, not by subtracting fill)
  float dimA = 0.0, dimB = 0.0;
  if (uCout != 0.0) {
    vec3 c = texture2D(tC, uv).rgb;
    float tcut = tube(c.r) * uCout;
    dimA = tcut * (1.0 - uCb); dimB = tcut * uCb;
    a.gb = max(a.gb - c.gb * uCout * (1.0 - uCb), 0.0);
    b.gb = max(b.gb - c.gb * uCout * uCb, 0.0);
  }

  // The tubes stand 2 cm off the wall: their shadow falls down and to the right.
  vec2 off = vec2(-7.0, 9.0) * uDpr / uRes;
  float sa = tube(texture2D(tA, uv + off).r), sb = tube(texture2D(tB, uv + off).r);

  // Painted brick, dark navy, only visible where the glow reaches.
  float s = uRes.y / uDpr / 560.0;
  float bh = 30.0 * s, bw = 74.0 * s;
  float row = floor(p.y / bh);
  vec2 q = vec2(p.x / bw + 0.5 * mod(row, 2.0), p.y / bh);
  vec2 f = fract(q);
  float m = 0.06;
  float brick = smoothstep(0.0, m, f.y) * smoothstep(1.0, 1.0 - m, f.y) * smoothstep(0.0, m * 0.4, f.x) * smoothstep(1.0, 1.0 - m * 0.4, f.x);
  float tone = 0.8 + 0.35 * hash(floor(q)) + 0.25 * (fbm(p * 0.12) - 0.5);
  vec3 wall = mix(vec3(0.018, 0.02, 0.05), vec3(0.075, 0.08, 0.17) * tone, brick);

  float La = uLa, Lb = uLb;

  vec3 CA = vec3(0.47, 0.55, 1.0);   // blue-white glass
  vec3 CB = vec3(0.88, 0.40, 1.0);   // violet glass
  vec3 light = CA * (a.g * 0.8 + a.b * 2.2) * La + CB * (b.g * 0.8 + b.b * 2.2) * Lb;
  // a faint room light from above so the wall never goes fully black
  float room = 0.25 + 0.2 * smoothstep(0.0, 1.0, uv.y);
  vec3 col = wall * (room + light * 5.0);
  col *= 1.0 - 0.55 * clamp(sa * La + sb * Lb + 0.4 * (sa + sb), 0.0, 1.0);

  // The glass: saturated at its edges, white-hot along the middle; unlit glass shows faintly.
  float ta = max(ta0 - dimA, 0.0), tb = max(tb0 - dimB, 0.0);
  col += vec3(0.20, 0.21, 0.30) * (ta0 + tb0) * 0.18;
  col += (CA * 1.7 * ta + vec3(1.0) * pow(ta, 3.0) * 1.4) * La;
  col += (CB * 1.7 * tb + vec3(1.0, 0.94, 1.0) * pow(tb, 3.0) * 1.4) * Lb;
  // the air glows round the tube
  col += CA * (a.g * 0.55 + a.b * 0.25) * La + CB * (b.g * 0.55 + b.b * 0.25) * Lb;

  col = 1.0 - exp(-col * 1.25);
  gl_FragColor = vec4(col, 1.0);
}
