varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

#define PI      3.14159265358979
#define SAMPLES 200

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  float freqX = 2.0 + u_bass * u_intensity * 2.0;
  float freqY = 3.0 + u_mid  * u_intensity * 2.5;
  float phase = u_time * 0.28 + u_tension * 0.6;

  float minDist = 1e6;

  for (int i = 0; i < SAMPLES; i++) {
    float tt = float(i) / float(SAMPLES) * PI * 2.0;
    float x  = sin(freqX * tt + phase) * 0.82;
    float y  = sin(freqY * tt)         * 0.82;
    float d  = length(p - vec2(x, y));
    minDist  = min(minDist, d);
  }

  float lw  = 0.012 + u_beatImpulse * 0.018 + u_bass * u_intensity * 0.008;
  float core = smoothstep(lw, 0.0, minDist);
  float glow = exp(-minDist * minDist / (lw * lw * 6.0)) * 0.55;
  float brt  = core + glow;

  brt *= 0.65 + u_bass * u_intensity * 0.8;
  brt *= 1.0  + u_beatImpulse * 0.9;

  // Color: horizontal gradient across the figure
  float ct  = vUv.x;
  vec3  col = mix(u_color1, u_color2, ct) * brt;
  col += u_color0 * 0.02;
  col += u_release * u_color2 * glow * 0.5;

  col = clamp(col, 0.0, 2.5);
  gl_FragColor = vec4(col, 1.0);
}
