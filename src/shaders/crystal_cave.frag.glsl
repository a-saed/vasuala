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
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

#define MAX_STEPS 56
#define MAX_DIST  16.0
#define EPSILON   0.003

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float crystal(vec3 p, float seed) {
  float h = 0.9 + fract(sin(seed * 127.1) * 43758.5) * 2.2;
  float w = 0.07 + fract(sin(seed * 311.7) * 43758.5) * 0.09;
  float tx = (fract(sin(seed * 17.3) * 43758.5) - 0.5) * 0.28;
  float tz = (fract(sin(seed * 43.1) * 43758.5) - 0.5) * 0.28;
  vec3 q = vec3(p.x + p.y * tx, p.y, p.z + p.y * tz);
  float c1 = sdBox(q - vec3(0.0, h * 0.5, 0.0), vec3(w, h * 0.5, w));
  float c2 = sdBox(q - vec3(w * 1.4, h * 0.35, 0.0), vec3(w * 0.6, h * 0.35, w * 0.6));
  return min(c1, c2);
}

float scene(vec3 p) {
  float dz   = u_time * (0.28 + u_tension * 0.18) + u_bass * u_intensity * 0.4;
  vec3  q    = vec3(p.x, p.y, p.z + dz);

  vec2  tile = vec2(2.2, 2.8);
  vec2  id   = round(q.xz / tile);
  vec3  off  = vec3(id.x * tile.x, 0.0, id.y * tile.y);
  vec3  loc  = q - off;
  float seed = id.x * 1.7 + id.y * 3.1;

  float floor_ = crystal(loc - vec3(0.0, -1.8, 0.0), seed);
  float ceil_  = crystal(vec3(loc.x, -loc.y + 0.8, loc.z), seed + 100.0);

  // Interior corridor walls — camera stays inside
  float walls = -sdBox(q, vec3(3.2, 2.2, 400.0));

  float d = min(floor_, ceil_);
  d = max(d, -walls);
  return d;
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.003, 0.0);
  return normalize(vec3(
    scene(p + e.xyy) - scene(p - e.xyy),
    scene(p + e.yxy) - scene(p - e.yxy),
    scene(p + e.yyx) - scene(p - e.yyx)
  ));
}

void main() {
  vec2 uv = (vUv * 2.0 - 1.0) * vec2(16.0 / 9.0, 1.0);

  // Slight horizontal camera sway
  vec3 ro = vec3(sin(u_time * 0.07) * 0.6, 0.1, 0.0);
  vec3 rd = normalize(vec3(uv, 1.7));

  float t   = 0.0;
  bool  hit = false;
  for (int i = 0; i < MAX_STEPS; i++) {
    float d = scene(ro + rd * t);
    if (d < EPSILON) { hit = true; break; }
    if (t > MAX_DIST) break;
    t += max(d, 0.01);
  }

  if (!hit) {
    gl_FragColor = vec4(u_color0 * 0.03, 1.0);
    return;
  }

  vec3 p = ro + rd * t;
  vec3 n = calcNormal(p);

  vec3  lightDir = normalize(vec3(0.2, 1.0, 0.4));
  float diffuse  = max(0.0, dot(n, lightDir));
  float spec     = pow(max(0.0, dot(reflect(-lightDir, n), -rd)), 10.0);
  float rim      = pow(1.0 - max(0.0, dot(n, -rd)), 2.0);
  float fog      = exp(-t * 0.14);

  vec3 col = u_color0 * 0.05;
  col += u_color1 * diffuse * 0.45 * fog;
  col += u_color2 * spec * (0.9 + u_bass * u_intensity * 0.6) * fog;
  col += u_color2 * rim  * 0.35 * fog;
  col += u_beatImpulse   * u_color2 * spec * 0.9;
  col += u_tension       * u_color1 * 0.18 * fog;

  col = clamp(col, 0.0, 2.5);
  gl_FragColor = vec4(col, 1.0);
}
