varying vec2 vUv;

uniform sampler2D u_posTex;
uniform sampler2D u_velTex;
uniform float     u_time;
uniform float     u_bass;
uniform float     u_high;
uniform float     u_intensity;
uniform float     u_beatImpulse;
uniform float     u_tension;
uniform float     u_delta;

const float SEP_STR   = 0.55;
const float ALI_STR   = 0.22;
const float COH_STR   = 0.16;
const float MAX_SPEED = 0.9;
const float BOUNDS    = 2.8;
const float NEIGH_R   = 1.4;

float h21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 19.19);
  return fract(p.x * p.y);
}

void main() {
  vec3 pos = texture2D(u_posTex, vUv).xyz;
  vec3 vel = texture2D(u_velTex, vUv).xyz;

  vec3 sep   = vec3(0.0);
  vec3 ali   = vec3(0.0);
  vec3 coh   = vec3(0.0);
  float cnt  = 0.0;

  // Sample 16 random neighbours in texture-space offsets
  for (int i = 0; i < 16; i++) {
    float fi = float(i);
    vec2 off = vec2(
      sin(fi * 7.13  + u_time * 0.07) * 0.28,
      cos(fi * 11.71 + u_time * 0.07) * 0.28
    );
    vec2 sUv  = fract(vUv + off);
    vec3 nPos = texture2D(u_posTex, sUv).xyz;
    vec3 nVel = texture2D(u_velTex, sUv).xyz;
    vec3 diff = pos - nPos;
    float dist = length(diff);
    if (dist < NEIGH_R && dist > 0.001) {
      sep += normalize(diff) / (dist + 0.01);
      ali += nVel;
      coh += nPos;
      cnt += 1.0;
    }
  }

  if (cnt > 0.0) {
    float sepStr = SEP_STR * (1.0 + u_high * u_intensity * 0.6);
    float cohStr = COH_STR * (1.0 + u_bass * u_intensity * 0.5);
    vel += sep / cnt * sepStr;
    vel += (ali / cnt - vel) * ALI_STR;
    vel += (coh / cnt - pos) * cohStr;
  }

  // Beat: brief scatter impulse
  if (u_beatImpulse > 0.4) {
    float bh = h21(vUv + fract(vec2(u_time)));
    vel += vec3(bh * 2.0 - 1.0,
                h21(vUv + vec2(1.3)) * 2.0 - 1.0,
                h21(vUv + vec2(2.7)) * 2.0 - 1.0) * u_beatImpulse * 2.8;
  }

  // Boundary: steer toward origin when outside bounds
  vec3 bForce = -sign(pos) * max(vec3(0.0), abs(pos) - BOUNDS);
  vel += bForce * 0.45;

  // Speed limit
  float speed = length(vel);
  float maxSpd = MAX_SPEED * (1.0 + u_tension * 0.7);
  if (speed > maxSpd) vel = vel / speed * maxSpd;

  gl_FragColor = vec4(vel, 1.0);
}
