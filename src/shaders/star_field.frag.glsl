#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

float starBrightness(vec2 uv, float gridSize, float scrollY) {
  vec2 scaled = vec2(uv.x * gridSize, (uv.y + scrollY) * gridSize);
  vec2 id     = floor(scaled);
  vec2 gv     = fract(scaled) - 0.5;

  float rnd = _hash(id);
  float b   = _hash(id + vec2(3.7, 1.2));

  if (rnd > 0.35) return 0.0;

  float size = 0.022 + b * 0.03;
  float glow = smoothstep(size * 2.5, 0.0, length(gv)) * 0.35;
  float core = smoothstep(size, 0.0, length(gv)) * b;
  return core + glow;
}

void main() {
  float speed = (0.038 + u_bass * u_intensity * 0.12) ;

  // Layer 3: far — fine grid, slow, dim
  float l3 = starBrightness(vUv + vec2(0.0, 0.0),  26.0, u_time * speed * 0.3);

  // Layer 2: mid — medium grid, medium speed
  float l2 = starBrightness(vUv + vec2(0.23, 0.0), 15.0, u_time * speed * 0.75);

  // Layer 1: near — coarse grid, fast, bright
  float l1 = starBrightness(vUv + vec2(0.71, 0.0),  7.0, u_time * speed * 1.8);

  // Beat flash: near stars pulse
  l1 *= 1.0 + u_beatImpulse * 1.8;

  vec3 col  = u_color0 * 0.03;
  col      += l3 * u_color1 * 0.45;
  col      += l2 * mix(u_color1, u_color2, 0.5) * 0.78;
  col      += l1 * u_color2;

  col = clamp(col, 0.0, 2.0);
  gl_FragColor = vec4(col, 1.0);
}
