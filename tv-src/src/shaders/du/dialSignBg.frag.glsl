// Channel 1, indigo: a pale lavender studio behind the footer's extruded sign, with its shadow.
uniform vec2 uRes;
uniform vec4 uShadow;   // centre xy, radii zw, px
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 q = (uv - vec2(0.5, 0.6)) * vec2(uRes.x / uRes.y, 1.0);
  vec3 col = mix(vec3(0.975, 0.965, 1.0), vec3(0.86, 0.835, 0.95), smoothstep(0.1, 1.2, length(q)));
  vec2 s = (gl_FragCoord.xy - uShadow.xy) / uShadow.zw;
  col = mix(col, NAVY, 0.16 * exp(-2.2 * dot(s, s)));
  gl_FragColor = vec4(col, 1.0);
}
