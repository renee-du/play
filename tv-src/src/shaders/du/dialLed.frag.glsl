// Channel 4, LED: the shop-front dot-matrix sign from ledSign.ts, filling the screen. The phrase
// is a 1-bit mask, one texel per dot, that steps a column at a time; each dot is a lens with a hot
// core and a halo that spills onto its neighbours.
uniform sampler2D tMask;
uniform vec2 uMask;     // mask size in dots
uniform vec2 uRes;
uniform float uPitch;   // px per dot
uniform vec2 uOrigin;   // px, bottom-left of dot (0, 0)
uniform float uTop;     // first mask row, counted from the top of the grid
uniform float uRows;    // grid rows
uniform float uOffset;  // columns scrolled
uniform float uTime;
uniform float uBand;    // rows per repeat of the line (tall panels carry several)
uniform float uBands;

float lit(vec2 c) {
  float r = (uRows - 1.0 - c.y) - uTop;            // grid rows count from the top
  if (r < 0.0 || c.x < 0.0) return 0.0;
  float band = floor(r / uBand);
  float my = r - band * uBand;
  if (my >= uMask.y || band >= uBands) return 0.0;
  float mx = mod(c.x + uOffset + band * 41.0, uMask.x);
  return texture2D(tMask, vec2((mx + 0.5) / uMask.x, 1.0 - (my + 0.5) / uMask.y)).r;
}

void main() {
  vec2 g = (gl_FragCoord.xy - uOrigin) / uPitch;
  vec2 cell = floor(g);
  vec2 l = g - cell - 0.5;

  float halo = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j));
    float d = length(l - o);
    halo += lit(cell + o) * exp(-d * d * 4.5);
  }
  float on = lit(cell);
  float d = length(l);

  vec3 col = vec3(0.027, 0.031, 0.10);                        // the bed
  float dot0 = smoothstep(0.40, 0.33, d);
  col = mix(col, vec3(0.086, 0.10, 0.27), dot0);              // unlit lens
  col += vec3(0.02, 0.025, 0.06) * smoothstep(0.38, 0.0, length(l - vec2(-0.12, 0.12))) * dot0; // its glint
  vec3 core = mix(vec3(0.357, 0.388, 1.0), vec3(0.62, 0.65, 1.0), smoothstep(0.42, 0.14, d));
  core = mix(core, vec3(0.95, 0.94, 1.0), smoothstep(0.2, 0.0, d));
  col = mix(col, core, on * smoothstep(0.43, 0.36, d));
  col += vec3(0.33, 0.36, 1.0) * halo * 0.22;

  // a slow shimmer across the panel, like a sign's PWM beating with the camera
  col *= 0.97 + 0.03 * sin(gl_FragCoord.y * 0.02 + uTime * 1.3);
  gl_FragColor = vec4(col, 1.0);
}
