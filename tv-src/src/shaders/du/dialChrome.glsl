// Channel 3, chrome: polished metal letters in a dark studio. Shared by the letters, their
// reflection in the black floor and the backdrop: the studio is one function of direction, so the
// letters mirror exactly the light the backdrop shows.
uniform float uTime;
uniform float uYaw;     // the studio turns slowly so highlights glide across the letters
uniform vec2 uRes;
uniform float uFloor;   // where the floor meets the wall, uv y

float softbox(float x, float c, float w, float soft) { return smoothstep(w + soft, w, abs(x - c)); }

vec3 studio(vec3 d) {
  float y = d.y;
  float az = atan(d.x, -d.z) + uYaw;
  // The classic chrome split: a bright lavender sky that deepens upward over a dark violet
  // ground. Flat faces catch the horizon across their middle; it waves as the studio turns.
  vec3 sky = mix(vec3(1.15, 1.1, 1.25), vec3(0.42, 0.46, 1.05), smoothstep(-0.12, 0.25, y));
  sky = mix(sky, vec3(0.07, 0.08, 0.24), smoothstep(0.25, 0.85, y));
  vec3 ground = mix(vec3(0.02, 0.02, 0.06), vec3(0.20, 0.15, 0.42), smoothstep(-0.7, -0.16, y));
  float hz = -0.1 + 0.035 * sin(az * 3.0) + 0.02 * sin(az * 7.0 + 1.3);
  vec3 c = mix(ground, sky, smoothstep(hz - 0.006, hz + 0.006, y));
  c += vec3(0.9, 0.85, 1.0) * exp(-pow((y - hz) * 60.0, 2.0)) * 0.6;   // a hot line on the horizon
  // tall strips either side for the bevels and walls
  float band = smoothstep(-0.4, -0.1, y) * smoothstep(0.9, 0.5, y);
  c += vec3(0.70, 0.55, 1.4) * softbox(sin(az), -0.8, 0.08, 0.05) * band * 1.4;
  c += vec3(0.45, 0.55, 1.4) * softbox(sin(az), 0.7, 0.06, 0.05) * band * 1.4;
  c += vec3(1.3) * softbox(y, 0.72, 0.1, 0.06) * softbox(sin(az * 0.5), 0.0, 0.5, 0.15);   // overhead key
  return c;
}

vec3 tone(vec3 c) { return 1.0 - exp(-c * 1.4); }

vec3 backdrop(vec2 frag) {
  vec2 uv = frag / uRes;
  vec2 q = (uv - vec2(0.5, 0.62)) * vec2(uRes.x / uRes.y, 1.0);
  vec3 c = mix(vec3(0.13, 0.14, 0.38), vec3(0.01, 0.012, 0.04), smoothstep(0.0, 1.0, length(q) * 1.05));
  // the floor: a faint sheen line where it meets the wall
  c += vec3(0.25, 0.25, 0.5) * exp(-pow((uv.y - uFloor) * 40.0, 2.0)) * 0.06;
  // ...and below it, black ice: the wall's glow mirrored and fading towards the viewer, a cool
  // sheen at grazing angles, and the faintest skate-worn scratches
  float below = uFloor - uv.y;
  if (below > 0.0) {
    vec2 m = (vec2(uv.x, uFloor + below * 0.6) - vec2(0.5, 0.62)) * vec2(uRes.x / uRes.y, 1.0);
    vec3 glow = mix(vec3(0.13, 0.14, 0.38), vec3(0.01, 0.012, 0.04), smoothstep(0.0, 1.0, length(m) * 1.05));
    float fade = exp(-below * 5.0);
    c = mix(c, glow, 0.35 * fade);
    c += vec3(0.16, 0.2, 0.42) * exp(-below * 14.0) * 0.12;
    float scratch = noise(vec2(uv.x * 2.5 + uv.y * 0.8, uv.y * 520.0 / (0.3 + below)));
    c += vec3(0.5, 0.55, 0.9) * smoothstep(0.82, 1.0, scratch) * 0.025 * (1.0 - fade * 0.5);
  }
  return c;
}
