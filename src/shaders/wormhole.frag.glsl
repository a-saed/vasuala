#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_beatPhase;
uniform float u_tension;
uniform float u_release;
uniform float u_drift_fast;
uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;

#define PI 3.14159265358979

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  float dist  = length(p);
  float angle = atan(p.y, p.x);

  // Bass-driven warp — tunnel contracts/expands on beat
  float bassWarp = 1.0 - u_bass * u_intensity * 0.25 - u_beatImpulse * 0.15;
  float z = 0.28 / (dist * bassWarp + 0.001);

  // Rotation driven by mid
  float rotation = u_time * (0.04 + u_drift_fast * 0.25 + u_mid * u_intensity * 0.3);

  // Speed driven by bass — faster on drops
  float speed = u_time * (0.7 + u_bass * u_intensity * 2.5);

  float tu = mod((angle + rotation) / (2.0 * PI) + 0.5, 1.0);
  float tv = fract(z * 0.4 - speed);

  // Domain warp the tunnel surface
  float warpStrength = 0.3 + u_tension * 0.6;
  vec2 tunnelUv = domainWarp(vec2(tu, tv) * 3.0 + u_time * 0.02, warpStrength) / 3.0;
  float tu_w = fract(tunnelUv.x);
  float tv_w = fract(tunnelUv.y);

  // Tunnel wall pattern — radial spokes + depth rings
  float spoke  = step(0.04, fract(tu_w * 16.0)) * step(fract(tu_w * 16.0), 0.96);
  float ring   = smoothstep(0.0, 0.04, fract(tv_w * 8.0)) * smoothstep(0.5, 0.46, fract(tv_w * 8.0));
  float pattern = spoke * 0.3 + ring * 0.7;

  // High-frequency shimmer on walls
  float shimmer = sin(tu_w * 200.0 + u_time * 4.0) * sin(tv_w * 120.0 + u_time * 3.0);
  pattern += shimmer * u_high * u_intensity * 0.15;
  pattern  = clamp(pattern, 0.0, 1.0);

  // Depth fog — darker toward edges
  float fog = exp(-dist * 1.6);

  // Color
  vec3 col;
  if (pattern < 0.5) {
    col = mix(u_color0, u_color1, pattern * 2.0);
  } else {
    col = mix(u_color1, u_color2, (pattern - 0.5) * 2.0);
  }

  // Central glow — pulses on beat
  float glow = pow(max(0.0, 1.0 - dist * 2.2), 2.5) * (0.6 + u_bass * u_intensity + u_beatImpulse * 0.8 + u_release * 0.6);
  col += glow * u_color2;

  col *= fog * (0.8 + u_bass * u_intensity * 0.5);
  col += u_beatImpulse * u_color2 * 0.2;

  col = clamp(col, 0.0, 3.0);
  gl_FragColor = vec4(col, 1.0);
}
