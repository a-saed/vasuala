varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

// Polynomial smooth min
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdSphere(vec3 p, float r) { return length(p) - r; }

// Each blob on a Lissajous path
vec3 blobCenter(float idx, float t) {
  float a = t * (0.29 + idx * 0.17) + idx * 1.1;
  float b = t * (0.41 + idx * 0.13) + idx * 2.3;
  float c = t * (0.23 + idx * 0.21) + idx * 0.7;
  return vec3(sin(a) * 0.9, cos(b) * 0.7, sin(c) * 0.8);
}

float scene(vec3 p, float t) {
  float r = 0.30 + u_bass * u_intensity * 0.09 + u_beatImpulse * 0.04;
  float d = sdSphere(p - blobCenter(0.0, t), r);
  d = smin(d, sdSphere(p - blobCenter(1.0, t), r * 0.88), 0.38);
  d = smin(d, sdSphere(p - blobCenter(2.0, t), r * 0.92), 0.38);
  d = smin(d, sdSphere(p - blobCenter(3.0, t), r * 0.78), 0.38);
  d = smin(d, sdSphere(p - blobCenter(4.0, t), r * 0.95), 0.38);
  d = smin(d, sdSphere(p - blobCenter(5.0, t), r * 0.82), 0.38);
  return d;
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  ndc.x *= 16.0 / 9.0;

  vec3 ro = vec3(0.0, 0.0, 3.5);
  vec3 rd = normalize(vec3(ndc, -1.8));

  float t = u_time * (0.8 + u_tension * 0.3);

  // Raymarching
  float dist = 0.0;
  float d    = 0.0;
  for (int i = 0; i < 64; i++) {
    d = scene(ro + rd * dist, t);
    if (abs(d) < 0.002 || dist > 9.0) break;
    dist += d * 0.75;
  }

  if (dist >= 9.0) {
    gl_FragColor = vec4(u_color0 * 0.04, 1.0);
    return;
  }

  vec3  p  = ro + rd * dist;
  vec2  e  = vec2(0.002, 0.0);
  vec3  n  = normalize(vec3(
    scene(p + e.xyy, t) - scene(p - e.xyy, t),
    scene(p + e.yxy, t) - scene(p - e.yxy, t),
    scene(p + e.yyx, t) - scene(p - e.yyx, t)
  ));

  vec3  lDir = normalize(vec3(0.6, 1.2, 0.8));
  float diff = max(0.0, dot(n, lDir));
  float spec = pow(max(0.0, dot(reflect(-lDir, n), -rd)), 28.0);

  vec3 col = u_color0 * 0.12 + u_color1 * diff * 0.8 + u_color2 * spec * (0.45 + u_intensity * 0.4);
  col += u_beatImpulse * u_color2 * 0.25;

  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
}
