// Shared noise + domain warping utilities

float _hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float _smoothHash(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(
    mix(_hash(i), _hash(i+vec2(1,0)), f.x),
    mix(_hash(i+vec2(0,1)), _hash(i+vec2(1,1)), f.x),
    f.y
  );
}

float _fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += _smoothHash(p) * a;
    p  = p * 2.13 + vec2(5.2, 1.3);
    a *= 0.5;
  }
  return v;
}

// Two-level domain warp: warps coordinate p by strength
vec2 domainWarp(vec2 p, float strength) {
  vec2 q = vec2(
    _fbm(p + vec2(0.0, 0.0)),
    _fbm(p + vec2(5.2, 1.3))
  );
  vec2 r = vec2(
    _fbm(p + q * strength + vec2(1.7, 9.2)),
    _fbm(p + q * strength + vec2(8.3, 2.8))
  );
  return p + r * strength * 0.5;
}
