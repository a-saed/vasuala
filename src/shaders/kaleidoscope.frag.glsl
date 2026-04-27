varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;

#define PI 3.14159265358979

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float smoothHash(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1,0)), f.x),
    mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += smoothHash(p) * a;
    p  = p * 2.13 + vec2(5.2, 1.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  float dist  = length(p);
  float angle = atan(p.y, p.x);

  // Segments pulse between 6 and 12 with bass
  float segs    = 6.0 + floor(u_bass * u_intensity * 6.0 + u_beatImpulse * 2.0);
  float segAngle = PI / segs;

  // Mirror into a single segment
  float a = mod(angle, segAngle * 2.0);
  if (a > segAngle) a = segAngle * 2.0 - a;

  vec2 kp = vec2(cos(a), sin(a)) * dist;

  // Animated noise pattern
  float speed = u_time * (0.25 + u_mid * 0.6);
  float noiseVal = fbm(kp * (3.0 + u_bass * u_intensity * 4.0) + speed);
  noiseVal += fbm(kp * 9.0 + speed * 1.8) * 0.4;
  noiseVal /= 1.4;

  // Radial rings locked to bass
  float rings = sin(dist * (8.0 + u_bass * u_intensity * 12.0) - u_time * (1.5 + u_bass * 2.5));
  rings = rings * 0.5 + 0.5;

  float pattern = mix(noiseVal, rings, 0.45);
  pattern += u_high * u_intensity * smoothHash(kp * 28.0 + speed * 5.0) * 0.18;
  pattern  = clamp(pattern, 0.0, 1.0);

  // Color gradient
  vec3 col;
  if (pattern < 0.5) {
    col = mix(u_color0, u_color1, pattern * 2.0);
  } else {
    col = mix(u_color1, u_color2, (pattern - 0.5) * 2.0);
  }

  // Bright centre mandala
  float centre = pow(max(0.0, 1.0 - dist * 1.8), 2.0);
  col += centre * u_color2 * (0.6 + u_bass * 0.6 + u_beatImpulse * 0.8);

  // Vignette
  col *= 1.0 - dist * 0.45;
  col *= 0.7 + u_bass * u_intensity * 0.7;
  col += u_beatImpulse * u_color1 * 0.15;

  col = clamp(col, 0.0, 2.5);
  gl_FragColor = vec4(col, 1.0);
}
