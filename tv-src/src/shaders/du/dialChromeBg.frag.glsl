// Channel 3, chrome: the studio backdrop behind the letters.
void main() { gl_FragColor = vec4(tone(backdrop(gl_FragCoord.xy)), 1.0); }
