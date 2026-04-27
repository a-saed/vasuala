#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatPhase;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform float u_drift_slow;
uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;

#define PI 3.14159265358979

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  float dist  = length(p);
  float angle = atan(p.y, p.x);

  // Bass drives speed, beatImpulse adds a kick
  float speed = u_time * (0.3 + u_bass * u_intensity * 0.7 + u_beatImpulse * 0.5);

  // Tunnel depth via reciprocal — forms converging rings
  float tunnel = fract(1.0 / (dist + 0.01) * 0.09 - speed);

  // Rotation accelerated by mid, with a snap on beat
  float spin = (angle / (2.0 * PI))
             + u_time * 0.08 * (1.0 + u_mid * u_intensity)
             + u_beatPhase * 0.05;

  // Angular bands + depth bands merged
  float bands = fract(spin * (7.0 + u_drift_slow * 6.0) + tunnel * 4.0);

  float warpAmt = u_tension * 0.4 + u_release * 0.3;
  vec2 warpedP = domainWarp(p * 2.0 + u_time * 0.03, warpAmt);
  float warpedBands = fract(fract(warpedP.x * 5.0 + tunnel * 2.0) + bands * 0.5);
  float finalBands = mix(bands, warpedBands, 0.5 + u_tension * 0.4);

  // Colour
  vec3 col;
  if (finalBands < 0.5) {
    col = mix(u_color0, u_color1, finalBands * 2.0);
  } else {
    col = mix(u_color1, u_color2, (finalBands - 0.5) * 2.0);
  }

  // Depth-tinted extra warmth
  col = mix(col, u_color2, tunnel * 0.3 * u_intensity);

  // Bass pulse
  col *= 1.0 + u_bass * u_intensity * 0.6 + u_release * 0.4;

  // Beat flash
  col += u_beatImpulse * u_color2 * 0.25;

  // High shimmer on ring edges
  col += u_high * u_intensity * 0.2 * u_color2
       * step(0.46, fract(tunnel * 14.0));

  // Vignette
  float vignette = 1.0 - dist * (0.55 - u_bass * u_intensity * 0.2);
  col *= vignette;

  col = clamp(col, 0.0, 2.5);
  gl_FragColor = vec4(col, 1.0);
}
