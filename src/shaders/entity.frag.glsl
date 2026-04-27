uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;
uniform float u_bass;
uniform float u_intensity;
uniform float u_tension;
uniform float u_release;
uniform float u_beatImpulse;

varying vec3  vNormal;
varying float vDisplacement;

void main() {
  vec3 n = normalize(vNormal);

  float t = clamp(vDisplacement * 2.5, 0.0, 1.0);
  vec3 col;
  if (t < 0.5) {
    col = mix(u_color0, u_color1, t * 2.0);
  } else {
    col = mix(u_color1, u_color2, (t - 0.5) * 2.0);
  }

  float rim = 1.0 - abs(dot(n, vec3(0.0, 0.0, 1.0)));
  rim = pow(rim, 2.0);
  col += rim * u_color2 * (0.4 + u_tension * 0.5 + u_release * 0.4);

  col += u_beatImpulse * u_color2 * 0.3;
  col *= 1.0 + u_release * 0.7;
  col  = clamp(col, 0.0, 3.0);
  gl_FragColor = vec4(col, 1.0);
}
