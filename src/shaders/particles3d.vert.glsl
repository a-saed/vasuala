attribute vec3  aPosition;
attribute float aId;
attribute float aPhase;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;

varying float vBrightness;
varying float vSpeed;

float hash1(float n) { return fract(sin(n) * 43758.5453123); }

float gnoise(vec3 p) {
  vec3 i  = floor(p);
  vec3 f  = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n = dot(i, vec3(1.0, 57.0, 113.0));
  return mix(
    mix(mix(hash1(n),       hash1(n + 1.0),   f.x),
        mix(hash1(n + 57.0), hash1(n + 58.0),  f.x), f.y),
    mix(mix(hash1(n + 113.0), hash1(n + 114.0), f.x),
        mix(hash1(n + 170.0), hash1(n + 171.0), f.x), f.y),
    f.z
  ) * 2.0 - 1.0;
}

vec3 curl(vec3 p) {
  float e = 0.12;
  return vec3(
    (gnoise(p + vec3(0, e, 0)) - gnoise(p - vec3(0, e, 0))) -
    (gnoise(p + vec3(0, 0, e)) - gnoise(p - vec3(0, 0, e))),
    (gnoise(p + vec3(0, 0, e)) - gnoise(p - vec3(0, 0, e))) -
    (gnoise(p + vec3(e, 0, 0)) - gnoise(p - vec3(e, 0, 0))),
    (gnoise(p + vec3(e, 0, 0)) - gnoise(p - vec3(e, 0, 0))) -
    (gnoise(p + vec3(0, e, 0)) - gnoise(p - vec3(0, e, 0)))
  ) / (2.0 * e);
}

void main() {
  vec3 pos = aPosition;
  float t  = u_time * (0.12 + u_mid * 0.08) + aPhase * 6.28;

  vec3 curlForce = curl(pos * 0.35 + vec3(t * 0.08)) * 0.9;
  pos += curlForce * (0.4 + u_mid * 0.3);

  float d = length(pos);
  float bassForce = (u_bass * u_intensity * 1.8 + u_beatImpulse * 1.2) * (1.0 / max(d, 0.5));
  pos += normalize(pos + 0.001) * bassForce * 0.6;

  float explode = u_release * 2.5 * (0.4 + aId * 0.6);
  pos += normalize(pos + 0.001) * explode;

  pos *= 1.0 - u_tension * 0.2;

  vSpeed      = length(curlForce) * 2.0 + u_bass * 0.4 + u_release * 0.6;
  vBrightness = clamp(0.25 + u_bass * u_intensity * 0.5 + u_beatImpulse * 0.5 + u_release * 0.4, 0.0, 1.5);
  vBrightness *= clamp(1.3 - length(aPosition) * 0.2, 0.1, 1.0);

  vec4 mvPos   = modelViewMatrix * vec4(pos, 1.0);
  gl_Position  = projectionMatrix * mvPos;
  gl_PointSize = max(1.0, (1.8 + u_bass * u_intensity + u_release * 1.5) * 380.0 / (-mvPos.z));
}
