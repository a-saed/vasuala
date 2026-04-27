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

// Value noise
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float smoothHash(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p) {
  float v=0.0, a=0.5;
  for(int i=0;i<5;i++){ v+=smoothHash(p)*a; p=p*2.01+vec2(5.2,1.3); a*=0.5; }
  return v;
}

// Height field
float terrainH(vec2 xz) {
  float drift = u_time * (0.04 + u_mid * 0.04);
  float h = fbm(xz * 0.35 + drift) * 2.0;
  h += fbm(xz * 1.2  + drift * 2.0) * 0.4;
  float bassAmp = 2.5 + u_bass * u_intensity * 5.0 + u_beatImpulse * 2.0;
  return h * bassAmp;
}

// SDF: plane y - h(x,z)
float sdf(vec3 p) { return p.y - terrainH(p.xz); }

// Cheap normal via central differences
vec3 normal(vec3 p) {
  float e = 0.05;
  return normalize(vec3(
    terrainH(p.xz - vec2(e,0)) - terrainH(p.xz + vec2(e,0)),
    2.0 * e,
    terrainH(p.xz - vec2(0,e)) - terrainH(p.xz + vec2(0,e))
  ));
}

void main() {
  vec2 uv = vUv * 2.0 - 1.0;
  uv.y *= 0.5625;

  // Camera cruises forward and bobs with mid
  float forward = u_time * (0.8 + u_mid * 0.4);
  vec3  ro = vec3(0.0, 4.5 + u_bass * u_intensity * 1.5, forward);
  vec3  rd = normalize(vec3(uv.x, uv.y - 0.3, 1.4));

  // Ray march (max 80 steps, early-out at 60 units)
  float t = 0.1;
  float hit = -1.0;
  for (int i = 0; i < 80; i++) {
    float d = sdf(ro + rd * t);
    if (d < 0.02) { hit = t; break; }
    if (t > 60.0) break;
    t += max(d * 0.6, 0.05);
  }

  vec3 col;
  if (hit > 0.0) {
    vec3  p   = ro + rd * hit;
    vec3  n   = normal(p);
    float nDotUp = dot(n, vec3(0,1,0));

    // Height-based colour
    float relH  = clamp(terrainH(p.xz) / (2.5 + u_bass * u_intensity * 5.0), 0.0, 1.0);
    if (relH < 0.5) {
      col = mix(u_color0, u_color1, relH * 2.0);
    } else {
      col = mix(u_color1, u_color2, (relH - 0.5) * 2.0);
    }

    // Fake directional diffuse
    col *= 0.5 + 0.5 * nDotUp;

    // Atmosphere/fog
    float fog = 1.0 - exp(-hit * 0.025);
    col = mix(col, u_color0 * 0.15, fog);

    col *= 0.75 + u_bass * u_intensity * 0.5;
  } else {
    // Horizon glow
    float sky = clamp(-uv.y * 1.5 + 0.4, 0.0, 1.0);
    col = mix(u_color0 * 0.08, u_color1 * 0.25, sky);
    float glow = pow(max(0.0, 1.0 - abs(uv.y + 0.3) * 4.0), 2.0);
    col += glow * u_color2 * (0.4 + u_bass * u_intensity * 0.6);
  }

  // Beat flash brightens the whole frame
  col += u_beatImpulse * u_color2 * 0.12;
  col  = clamp(col, 0.0, 2.5);
  gl_FragColor = vec4(col, 1.0);
}
