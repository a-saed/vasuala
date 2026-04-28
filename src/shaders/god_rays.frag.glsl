#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform vec3  u_color2;

void main() {
  // Light source: drifts slowly around center-upper area
  vec2 lightPos = vec2(
    0.5 + sin(u_time * 0.09) * 0.14,
    0.72 + cos(u_time * 0.07) * 0.06
  );

  vec2  toLight = lightPos - vUv;
  float dist    = length(toLight);
  if (dist < 0.001) { gl_FragColor = vec4(0.0); return; }

  vec2  step_  = toLight / float(16);
  float accum  = 0.0;
  vec2  sample = vUv;

  for (int i = 0; i < 16; i++) {
    sample += step_;
    // Cloud shadow: above threshold = lit
    float noise = _fbm(sample * (3.0 + u_tension * 1.5) + vec2(u_time * 0.018));
    accum += step(0.42, noise);
  }
  accum /= 16.0;

  float falloff  = 1.0 - clamp(dist * 1.35, 0.0, 1.0);
  float rays     = accum * falloff;

  float bright = (0.18 + u_bass * u_intensity * 0.45) * (1.0 + u_beatImpulse * 1.3);
  vec3  col    = u_color2 * rays * bright;
  float alpha  = rays * bright * 0.75;

  gl_FragColor = vec4(clamp(col, 0.0, 2.0), clamp(alpha, 0.0, 1.0));
}
