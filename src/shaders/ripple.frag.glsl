varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  float bass = u_bass * u_intensity;
  float high = u_high * u_intensity;

  // 4 fixed ripple centers
  vec2 c0 = vec2(-0.30,  0.40);
  vec2 c1 = vec2( 0.52, -0.28);
  vec2 c2 = vec2(-0.58, -0.48);
  vec2 c3 = vec2( 0.18,  0.58);

  float rv = 0.0;

  float d0 = length(p - c0);
  rv += sin(d0 * 6.2 - u_time * (1.3 + bass * 1.6) + 0.0) * exp(-d0 * 1.4);
  rv += sin(d0 * 20.0 - u_time * (3.1 + high * 2.2)) * exp(-d0 * 1.8) * high * 0.4;

  float d1 = length(p - c1);
  rv += sin(d1 * 7.1 - u_time * (1.1 + bass * 1.8) + 2.1) * exp(-d1 * 1.4);
  rv += sin(d1 * 22.0 - u_time * (2.8 + high * 2.0)) * exp(-d1 * 1.8) * high * 0.4;

  float d2 = length(p - c2);
  rv += sin(d2 * 5.8 - u_time * (1.4 + bass * 1.5) + 4.2) * exp(-d2 * 1.4);
  rv += sin(d2 * 18.0 - u_time * (3.3 + high * 1.8)) * exp(-d2 * 1.8) * high * 0.4;

  float d3 = length(p - c3);
  rv += sin(d3 * 6.5 - u_time * (1.2 + bass * 1.7) + 1.3) * exp(-d3 * 1.4);
  rv += sin(d3 * 19.0 - u_time * (2.9 + high * 2.1)) * exp(-d3 * 1.8) * high * 0.4;

  // Beat: radial pulse from center
  float dCenter = length(p);
  rv += sin(dCenter * 13.0 - u_time * 8.5) * exp(-dCenter * 1.6) * u_beatImpulse * 1.5;

  rv = rv * 0.2 + 0.5; // normalize to ~0..1
  rv = clamp(rv, 0.0, 1.0);

  vec3 col;
  if (rv < 0.5) {
    col = mix(u_color0, u_color1, rv * 2.0);
  } else {
    col = mix(u_color1, u_color2, (rv - 0.5) * 2.0);
  }

  col *= 0.65 + bass * 0.9;
  col += u_beatImpulse * u_color2 * 0.35;
  col += u_release     * u_color2 * 0.25;

  col = clamp(col, 0.0, 2.0);
  gl_FragColor = vec4(col, 1.0);
}
