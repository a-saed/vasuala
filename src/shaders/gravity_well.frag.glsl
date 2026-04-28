uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;

varying float vDepth;

void main() {
  float t   = clamp(vDepth * 0.6, 0.0, 1.0);
  vec3  col = mix(u_color0 * 0.18, u_color1, t);
  col      += u_color2 * clamp(vDepth * vDepth * 0.2, 0.0, 1.0);
  col      += u_beatImpulse * u_color2 * clamp(vDepth * 0.4, 0.0, 1.0);
  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 0.92);
}
