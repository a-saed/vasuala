uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;
uniform float u_beatImpulse;
uniform float u_release;
uniform float u_opacity;

varying float vBrightness;
varying float vSpeed;

void main() {
  vec2  c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;

  float alpha = smoothstep(0.5, 0.15, d) * vBrightness;

  float t = clamp(vSpeed, 0.0, 1.0);
  vec3  col;
  if (t < 0.5) {
    col = mix(u_color0, u_color1, t * 2.0);
  } else {
    col = mix(u_color1, u_color2, (t - 0.5) * 2.0);
  }

  col *= 1.0 + u_release * 0.6;
  col += u_beatImpulse * u_color2 * 0.4;

  gl_FragColor = vec4(col * alpha * u_opacity, alpha * u_opacity);
}
