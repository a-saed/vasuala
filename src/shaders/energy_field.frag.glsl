#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform vec3  u_color1;
uniform vec3  u_color2;

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  // Slow field rotation
  float rot = u_time * 0.05;
  float cr = cos(rot), sr = sin(rot);
  p = vec2(cr * p.x - sr * p.y, sr * p.x + cr * p.y);

  float turb = 1.3 + u_tension * 0.9;

  // 8-step streamline: follow local field direction
  vec2  sample = p;
  float lineVal = 0.0;
  for (int i = 0; i < 8; i++) {
    vec2 dir = vec2(
      _fbm(sample * turb + vec2(0.31)) - 0.5,
      _fbm(sample * turb + vec2(1.73)) - 0.5
    );
    float dlen = length(dir);
    if (dlen > 0.001) dir /= dlen;
    sample += dir * 0.045;
    float d = abs(_fbm(sample * turb) - 0.5);
    lineVal += 1.0 - smoothstep(0.0, 0.065, d);
  }
  lineVal /= 8.0;

  float bright = (0.22 + u_bass * u_intensity * 0.4) * (1.0 + u_beatImpulse);
  vec3  col    = mix(u_color1, u_color2, lineVal) * lineVal * bright;
  float alpha  = lineVal * bright * 0.82;

  gl_FragColor = vec4(clamp(col, 0.0, 2.0), clamp(alpha, 0.0, 1.0));
}
