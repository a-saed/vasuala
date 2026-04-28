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

#define MAX_STEPS 80
#define MAX_DIST  8.0
#define EPSILON   0.001

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdSphere(vec3 p, float r) {
  return length(p) - r;
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdFigure(vec3 p, float breathe, float ascent) {
  vec3 q = p - vec3(0.0, ascent, 0.0);
  float k = 0.065;

  float head  = sdSphere(q - vec3(0.0, 1.62, 0.0), 0.21);
  float torso = sdCapsule(q, vec3(0.0, 0.50, 0.0), vec3(0.0, 1.20, 0.0), 0.17 + breathe * 0.012);
  float armL  = sdCapsule(q, vec3(-0.17, 1.10, 0.0), vec3(-0.43 - breathe * 0.015, 0.48, 0.0), 0.065);
  float armR  = sdCapsule(q, vec3( 0.17, 1.10, 0.0), vec3( 0.43 + breathe * 0.015, 0.48, 0.0), 0.065);
  float legL  = sdCapsule(q, vec3(-0.11, 0.50, 0.0), vec3(-0.15, -0.52, 0.0), 0.090);
  float legR  = sdCapsule(q, vec3( 0.11, 0.50, 0.0), vec3( 0.15, -0.52, 0.0), 0.090);

  float d = smin(head, torso, k * 1.5);
  d = smin(d, armL, k);
  d = smin(d, armR, k);
  d = smin(d, legL, k * 1.2);
  d = smin(d, legR, k * 1.2);
  return d;
}

vec3 calcNormal(vec3 p, float breathe, float ascent) {
  vec2 e = vec2(0.001, 0.0);
  return normalize(vec3(
    sdFigure(p + e.xyy, breathe, ascent) - sdFigure(p - e.xyy, breathe, ascent),
    sdFigure(p + e.yxy, breathe, ascent) - sdFigure(p - e.yxy, breathe, ascent),
    sdFigure(p + e.yyx, breathe, ascent) - sdFigure(p - e.yyx, breathe, ascent)
  ));
}

void main() {
  vec2 uv = (vUv * 2.0 - 1.0) * vec2(16.0 / 9.0, 1.0);

  float breathe = sin(u_time * 0.9) * 0.5 + 0.5;
  float ascent  = u_tension * 0.35;

  vec3 ro  = vec3(0.0, 0.65 + ascent * 0.15, 2.65);
  vec3 ta  = vec3(0.0, 0.55 + ascent * 0.15, 0.0);
  vec3 fwd = normalize(ta - ro);
  vec3 rgt = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
  vec3 up2 = cross(rgt, fwd);
  vec3 rd  = normalize(uv.x * rgt + uv.y * up2 + 2.0 * fwd);

  float t   = 0.0;
  bool  hit = false;
  for (int i = 0; i < MAX_STEPS; i++) {
    float d = sdFigure(ro + rd * t, breathe, ascent);
    if (d < EPSILON) { hit = true; break; }
    if (t > MAX_DIST) break;
    t += d;
  }

  if (!hit) {
    float vignette = 1.0 - length(uv) * 0.15;
    gl_FragColor = vec4(u_color0 * max(0.0, vignette) * 0.04, 1.0);
    return;
  }

  vec3 p = ro + rd * t;
  vec3 n = calcNormal(p, breathe, ascent);

  vec3  lightDir = normalize(vec3(0.3, 1.2, 0.5));
  float diffuse  = max(0.0, dot(n, lightDir)) * 0.4;
  float rim      = pow(1.0 - max(0.0, dot(n, -rd)), 2.5);
  float surfNoise = _fbm(p.xy * 6.0 + u_time * 0.05);

  vec3 col = u_color0 * (0.06 + diffuse);
  col += u_color2 * rim * (1.1 + u_beatImpulse * 0.9);
  col += u_color1 * surfNoise * 0.13 * u_mid;

  // Bass subsurface scatter: inner glow from within
  float sss = (1.0 - smoothstep(0.0, 0.6, t - 1.5)) * u_bass * u_intensity * 0.5;
  col += u_color1 * sss;

  // Release: brief brightening
  col += u_color2 * u_release * 0.25;

  col = clamp(col, 0.0, 2.5);
  gl_FragColor = vec4(col, 1.0);
}
