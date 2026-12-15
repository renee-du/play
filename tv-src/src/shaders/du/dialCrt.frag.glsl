// Channel dial, the set itself: composites the one or two channels in tune through an analogue
// tube. uDetune (0 locked, 1 halfway between two stations) drives every fault at once: snow, a
// rolling picture with its black blanking bar, lines torn sideways, the colour slipping off the
// luma, and the two stations bleeding into each other in bands. Locked, the picture is clean but
// for scanlines, a faint grain and the glass. The on-screen display (the channel number) is drawn
// by the set, so it rides above the faults. Power-on squeezes the raster to a dot, a line, a frame.
precision highp float;

uniform sampler2D tA;      // the channel below the dial position
uniform sampler2D tB;      // the channel above it
uniform sampler2D tOsd;
uniform vec2 uRes;         // drawing-buffer px
uniform float uDpr;
uniform float uTime;
uniform float uFrameRoll; // 1: the roll follows the dial and frames are stations; 0: the earlier free roll
uniform float uMix;        // 0 shows A, 1 shows B
uniform float uDetune;     // 0..1
uniform float uRoll;       // vertical roll phase, frames
uniform float uPop;        // brightness pop on a detent, decays
uniform float uJolt;       // vertical jolt, fraction of the height
uniform float uPower;      // 0 off .. 1 on
uniform float uMotion;     // 0 under reduced motion
uniform vec4 uOsd;         // osd rect in px: x, y (bottom-left), w, h
uniform float uOsdA;
uniform float uWave;       // how much of the picture is the indigo sign (it keeps the footer's hover wave)
uniform vec2 uMouse;       // eased pointer, px, origin bottom-left
uniform float uHover;
uniform float uVel;
uniform vec4 uHit;         // where the remote's beam landed: px (bottom-left), age s, strength
uniform float uBare;       // 1: no glass of its own (a host draws the glass over it); 0 by default

// Hoskins' hash: no sin, so no diagonal banding at large coordinates
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(float x) { float i = floor(x), f = fract(x); return mix(hash(vec2(i, 0.37)), hash(vec2(i + 1.0, 0.37)), f * f * (3.0 - 2.0 * f)); }

vec3 station(vec2 uv, float mixB) {
  vec3 a = texture2D(tA, uv).rgb;
  if (mixB <= 0.001) return a;
  vec3 b = texture2D(tB, uv).rgb;
  return mix(a, b, mixB);
}

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 uv0 = px / uRes;
  float t = uTime;
  float D = uDetune * uMotion;
  float aspect = uRes.x / uRes.y;

  // The glass bulges a little: the picture bends toward its corners and darkens there.
  vec2 c = uv0 * 2.0 - 1.0;
  vec2 cc = c * vec2(aspect, 1.0) / max(aspect, 1.0);
  vec2 uv = 0.5 + 0.5 * c * (1.0 + 0.035 * dot(cc, cc)) / 1.012;

  // Power-on: a dot that draws out to a line, then opens to a frame.
  float pw = clamp(uPower, 0.0, 1.0);
  float sx = mix(0.002, 1.0, 1.0 - pow(1.0 - clamp(pw / 0.32, 0.0, 1.0), 3.0));
  float pv = clamp((pw - 0.28) / 0.72, 0.0, 1.0);
  float sy = mix(0.0025, 1.0, 1.0 - pow(1.0 - pv, 3.0));
  vec2 puv = 0.5 + (uv - 0.5) / vec2(sx, max(sy, 0.0025));
  float raster = step(0.0, puv.x) * step(puv.x, 1.0) * step(0.0, puv.y) * step(puv.y, 1.0);
  float squeeze = 1.0 + 1.6 * (1.0 - smoothstep(0.0, 0.3, sy));  // the squeezed raster is brighter

  // Faults. Lines are 2 css px tall, the way the slip on the footer sign steps.
  vec2 p = puv;
  p.y += uJolt;
  float lineY = floor(px.y / (2.0 * uDpr));
  // vertical roll, with the blanking bar crossing between frames
  float rollY = p.y + uRoll;
  float frameIdx = floor(rollY);
  p.y = fract(rollY);
  float blank = smoothstep(0.0, 0.035, p.y) * smoothstep(1.0, 0.965, p.y);
  blank = mix(1.0, blank, step(0.001, abs(uRoll - floor(uRoll + 0.5))));
  // horizontal hold: the picture skews and slides, more the worse the tuning
  float skew = D * D * (0.22 * (p.y - 0.5) * sin(t * 1.7) + 0.05 * sin(t * 3.1 + p.y * 4.0));
  // tearing: a few bands shoved sideways, re-dealt many times a second
  float band = floor(p.y * 14.0 + floor(t * 11.0) * 3.7);
  float tear = (step(0.78, hash(vec2(band, floor(t * 9.0)))) * (hash(vec2(band, 2.0)) - 0.4)) * 0.12 * D;
  float jitter = (vnoise(lineY * 0.35 + t * 40.0) - 0.5) * 0.012 * D + (hash(vec2(lineY, floor(t * 60.0))) - 0.5) * 0.004 * D;
  p.x += skew + tear + jitter;
  // the footer sign's slip: rows drift on a slow wave that swells near the pointer
  if (uWave > 0.001) {
    float yy = (floor(px.y / (2.0 * uDpr)) + 0.5) * 2.0;
    float near = exp(-pow((px.y - uMouse.y) / (120.0 * uDpr), 2.0)) * uHover;
    float swell = near * (5.0 + 0.35 * clamp(uVel, 0.0, 30.0));
    float wave = swell * sin(yy * 0.11 - t * 2.4) * (0.75 + 0.25 * sin(yy * 0.031 + t * 0.7));
    float drift = 0.6 * sin(yy * 0.045 + t * 0.9);
    p.x += (wave + drift) * uWave * uMotion * uDpr / uRes.x;
  }

  // the remote's beam lands: a ring of ripple runs out from the hit, with a puff of snow
  float hitSnow = 0.0;
  if (uHit.w > 0.0 && uHit.z < 0.6) {
    vec2 dh = px - uHit.xy;
    float r = length(dh);
    float front = uHit.z * 1100.0 * uDpr;
    float fade = exp(-uHit.z * 6.0) * uHit.w;
    float ring = exp(-pow((r - front) / (22.0 * uDpr), 2.0)) * fade;
    p += dh / max(r, 1.0) * ring * 0.006 * vec2(1.0, aspect);
    hitSnow = exp(-r * r / pow(50.0 * uDpr + front * 0.35, 2.0)) * fade * 0.8 + ring * 0.25;
  }

  // the two stations interleave in drifting bands while you're between them
  float bands = vnoise(p.y * 7.0 + t * 2.3 + frameIdx * 3.0) - 0.5;
  float mixB = clamp(uMix + bands * 1.5 * D * (1.0 - abs(uMix * 2.0 - 1.0) * 0.5), 0.0, 1.0);
  // Turning the dial rolls the picture: the blanking bar travels down the screen with the dial, and
  // the frame coming in above it is the next channel (cross-fading in as it enters), so when the bar
  // reaches the bottom the new channel is the whole picture. Turning back rolls it up again.
  if (uMotion > 0.5 && uFrameRoll > 0.5) {
    float fA = smoothstep(0.7, 1.0, uRoll), fB = smoothstep(0.0, 0.3, uRoll);
    mixB = frameIdx >= 1.0 ? fB : fA;
  }

  // colour slips off the luma as sync is lost
  float ch = (0.0012 + 0.014 * D) ;
  vec3 col;
  col.r = station(vec2(p.x + ch, p.y), mixB).r;
  col.g = station(p, mixB).g;
  col.b = station(vec2(p.x - ch * 1.3, p.y), mixB).b;
  // a little of the picture smears to the right, more when detuned
  vec3 smear = station(vec2(p.x - 0.006 - 0.02 * D, p.y), mixB);
  col = mix(col, max(col, smear), 0.06 + 0.25 * D);

  // detuned pictures lose contrast and colour
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(luma), 0.55 * D);
  col = mix(col, vec3(0.5), 0.25 * D * D);

  // snow: grains a little longer than tall, re-dealt every field, with soft interference bars
  vec2 sp = floor(px / vec2(2.0 * uDpr, 1.2 * uDpr));
  float field = mod(floor(t * 50.0), 251.0);
  float sn = hash(sp + field * 17.13);
  sn = mix(sn, hash(sp + vec2(1.0, 0.0) + field * 17.13), 0.35);
  float bars = 0.85 + 0.3 * vnoise(px.y / uDpr * 0.03 - t * 6.0);
  vec3 snow = vec3(0.1 + 0.8 * sn * bars) * vec3(0.93, 0.95, 1.04);
  float amount = 0.64 * pow(smoothstep(0.1, 1.0, D), 1.3);
  col = mix(col, snow, max(amount, hitSnow * uMotion));
  col += (hash(sp + field + 3.1) - 0.5) * 0.03 * uMotion;          // grain, even in tune

  col *= blank;
  col *= 1.0 + 0.35 * uPop;
  col *= raster * squeeze;
  // the hot line while the raster opens
  col += vec3(0.85, 0.82, 1.0) * raster * (1.0 - smoothstep(0.0, 0.25, pv)) * 0.6 * step(0.001, pw);

  // on-screen display, drawn after the tuner: steady, but still behind the glass
  vec2 o = (uv * uRes - uOsd.xy) / uOsd.zw;
  if (o.x > 0.0 && o.x < 1.0 && o.y > 0.0 && o.y < 1.0) {
    vec4 osd = texture2D(tOsd, o);
    col = mix(col, osd.rgb, osd.a * uOsdA * step(0.99, pw));
  }

  // scanlines (1 css px dark in 3, as on the hero) and a faint aperture grille
  float sl = step(mod(px.y, 3.0 * uDpr), uDpr - 0.01);
  col *= 1.0 - 0.16 * sl;
  float gx = mod(px.x / uDpr, 3.0);
  col *= vec3(1.0 + 0.04 * step(gx, 1.0), 1.0 + 0.04 * step(1.0, gx) * step(gx, 2.0), 1.0 + 0.04 * step(2.0, gx)) * 0.97;

  // the tube's edge, and a vignette
  vec2 e = abs(uv - 0.5) * 2.0;
  float edge = smoothstep(1.0, 0.985, e.x) * smoothstep(1.0, 0.975, e.y);
  float vig = 1.0 - 0.28 * pow(dot(c * vec2(0.75, 0.9), c * vec2(0.75, 0.9)), 1.6);
  col *= edge * vig;

  // the dark glass, lit softly from the room: shows most when the set is off
  vec3 glass = vec3(0.03, 0.033, 0.075) + vec3(0.05, 0.05, 0.09) * smoothstep(1.4, 0.0, length((uv0 - vec2(0.3, 0.85)) * vec2(aspect * 0.6, 1.0)));
  col = max(col, glass * (1.0 - 0.6 * raster * pw) * (1.0 - uBare));
  // a broad soft reflection across the top-left of the glass
  col += (1.0 - uBare) * vec3(0.9, 0.9, 1.0) * 0.035 * smoothstep(0.55, 0.0, length((uv0 - vec2(0.18, 0.95)) * vec2(aspect * 0.35, 1.2)));

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
