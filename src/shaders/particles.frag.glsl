uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;
uniform float u_beatPhase;
uniform float u_beatImpulse;

varying float vBrightness;
varying float vPhase;

void main() {
  // Soft circular particle
  vec2  uv   = gl_PointCoord - 0.5;
  float d    = length(uv);
  float disc = 1.0 - smoothstep(0.3, 0.5, d);
  if (disc < 0.01) discard;

  // Colour cycles through palette based on particle phase + time
  float t = fract(vPhase * 0.31 + u_beatPhase * 0.5);
  vec3 col;
  if (t < 0.5) {
    col = mix(u_color1, u_color2, t * 2.0);
  } else {
    col = mix(u_color2, u_color0, (t - 0.5) * 2.0);
  }

  col *= vBrightness * disc;
  col += u_beatImpulse * u_color2 * 0.4 * disc;

  gl_FragColor = vec4(col, disc * vBrightness);
}
