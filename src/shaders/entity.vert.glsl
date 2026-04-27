uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;

varying vec3  vNormal;
varying float vDisplacement;

float ehash(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float esmooth(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = ehash(i),              n100 = ehash(i + vec3(1,0,0));
  float n010 = ehash(i + vec3(0,1,0)), n110 = ehash(i + vec3(1,1,0));
  float n001 = ehash(i + vec3(0,0,1)), n101 = ehash(i + vec3(1,0,1));
  float n011 = ehash(i + vec3(0,1,1)), n111 = ehash(i + vec3(1,1,1));
  return mix(mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y),
             mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y), f.z);
}

float efbm(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += esmooth(p) * a;
    p  = p * 2.1 + vec3(1.7, 9.2, 3.4);
    a *= 0.5;
  }
  return v;
}

float warpedDisp(vec3 n, float t) {
  vec3 q = vec3(efbm(n + vec3(0,0,0)), efbm(n + vec3(5.2,1.3,2.8)), efbm(n + vec3(1.7,9.2,3.1)));
  return efbm(n + q * 1.2 + vec3(t * 0.15));
}

void main() {
  vec3 n = normalize(normal);
  float t = u_time * (0.18 + u_mid * 0.12);

  float disp = warpedDisp(n * (2.8 + u_bass * u_intensity * 3.5), t);

  float amp = 0.04
    + u_tension     * 0.55
    + u_bass        * u_intensity * 0.35
    + u_beatImpulse * 0.18
    + u_release     * 0.75;

  vec3 displaced = position + n * disp * amp;

  vDisplacement = disp * amp;
  vNormal       = normalMatrix * n;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
