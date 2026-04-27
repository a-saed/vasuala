#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform sampler2D u_prevFrame;
uniform float     u_feedback;
uniform float u_drift_slow;
uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;

#define PI 3.14159265358979

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float dist  = length(p);
  float angle = atan(p.y, p.x);

  float segs     = 6.0 + floor(u_drift_slow * 7.0 + u_bass * u_intensity * 3.0 + u_beatImpulse * 1.5);
  float segAngle = PI / segs;

  float a = mod(angle, segAngle * 2.0);
  if (a > segAngle) a = segAngle * 2.0 - a;

  vec2 kp = vec2(cos(a), sin(a)) * dist;

  // Domain warp on the mirrored coordinate
  float warpStrength = 0.5 + u_tension * 1.0;
  vec2 wkp = domainWarp(kp * (3.0 + u_bass * u_intensity * 4.0) + u_time * 0.04, warpStrength);

  float speed    = u_time * (0.25 + u_mid * 0.6);
  float noiseVal = _fbm(wkp + speed);
  noiseVal      += _fbm(wkp * 9.0 + speed * 1.8) * 0.4;
  noiseVal      /= 1.4;

  float rings = sin(dist * (8.0 + u_bass * u_intensity * 12.0) - u_time * (1.5 + u_bass * 2.5));
  rings = rings * 0.5 + 0.5;

  float pattern = mix(noiseVal, rings, 0.45);
  pattern += u_high * u_intensity * _smoothHash(wkp * 28.0 + speed * 5.0) * 0.18;
  pattern  = clamp(pattern, 0.0, 1.0);

  vec3 col;
  if (pattern < 0.5) {
    col = mix(u_color0, u_color1, pattern * 2.0);
  } else {
    col = mix(u_color1, u_color2, (pattern - 0.5) * 2.0);
  }

  float centre = pow(max(0.0, 1.0 - dist * 1.8), 2.0);
  col += centre * u_color2 * (0.6 + u_bass * 0.6 + u_beatImpulse * 0.8 + u_release * 0.5);
  col *= 1.0 - dist * 0.45;
  col *= 0.7 + u_bass * u_intensity * 0.7;
  col += u_beatImpulse * u_color1 * 0.15;
  col  = clamp(col, 0.0, 2.5);
  // Slight rotation in UV space for kaleidoscopic echo smear
  vec2 center     = vUv - 0.5;
  float rotAngle  = u_time * 0.002;
  vec2 rotUv      = vec2(
    center.x * cos(rotAngle) - center.y * sin(rotAngle),
    center.x * sin(rotAngle) + center.y * cos(rotAngle)
  ) + 0.5;
  rotUv = clamp(rotUv, 0.0, 1.0);
  vec3 prev = texture2D(u_prevFrame, rotUv).rgb;

  float fbAmt = u_feedback * (1.0 - u_beatImpulse * 0.5) * (1.0 - u_release * 0.3);
  col = mix(col, prev, clamp(fbAmt, 0.0, 0.90));

  gl_FragColor = vec4(col, 1.0);
}
