// Channel 6, chrome: the letters (and, with uMirror, their reflection in the ice floor; with
// uGhost, a fading copy of that reflection trailing behind it at speed).
uniform float uMirror;
uniform float uFloorH;  // world y of the floor
uniform float uGhost;   // > 0: a smear copy, drawn translucent over the floor
uniform vec2 uVel;      // the slide's velocity on the floor (x, z), phrase widths per second
varying vec3 vWN;
varying vec3 vWP;

void main() {
  vec3 n = normalize(vWN);
  vec3 v = normalize(cameraPosition - vWP);
  vec3 r = reflect(-v, n);
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  vec3 F0 = vec3(0.80, 0.79, 0.88);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - ndv, 5.0);
  vec3 col = studio(r) * F;
  col *= 0.8 + 0.2 * smoothstep(-1.0, 0.4, n.y);   // walls that face the floor sit in shadow
  if (uMirror < 0.5) { gl_FragColor = vec4(tone(col), 1.0); return; }

  // In the ice: dimmer the further below the surface, and at speed drawn out into fine streaks
  // along the direction of travel.
  float depth = uFloorH - vWP.y;
  float speed = length(uVel);
  vec2 dir = speed > 1e-4 ? uVel / speed : vec2(1.0, 0.0);
  float along = dot(vWP.xz, dir), across = dot(vWP.xz, vec2(-dir.y, dir.x));
  float streak = noise(vec2(along * 0.6, (vWP.y + across) * 46.0));
  float fast = smoothstep(0.3, 2.5, speed);
  col *= 1.0 + fast * (streak * 1.1 - 0.35);
  float a = exp(-depth * 2.2) * 0.28 * (1.0 + 0.25 * fast);
  col = tone(col);
  if (uGhost > 0.0) {
    gl_FragColor = vec4(col, a * uGhost * (0.55 + 0.45 * streak));
    return;
  }
  gl_FragColor = vec4(mix(tone(backdrop(gl_FragCoord.xy)), col, a), 1.0);
}
