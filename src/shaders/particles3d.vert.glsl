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

// Cheap trig-based flow field — swirling motion without hash lookups
vec3 flow(vec3 p, float t) {
  float s1 = sin(p.y * 1.3 + t * 0.7);
  float s2 = sin(p.z * 1.1 + t * 0.5);
  float s3 = sin(p.x * 0.9 + t * 0.6);
  return vec3(
    sin(p.z * 1.4 + t)       * s1,
    sin(p.x * 1.2 + t * 0.8) * s2,
    sin(p.y * 1.0 + t * 0.9) * s3
  );
}

void main() {
  vec3 pos = aPosition;
  float t  = u_time * (0.18 + u_mid * 0.1) + aPhase * 6.28;

  // Flow-field drift
  vec3 f = flow(pos * 0.5 + vec3(t * 0.05), t * 0.12) * 0.8;
  pos += f * (0.5 + u_mid * 0.3);

  // Bass: radial repulsion pulse
  float d = length(pos);
  float bassForce = (u_bass * u_intensity * 1.8 + u_beatImpulse * 1.2) * (1.0 / max(d, 0.5));
  pos += normalize(pos + 0.001) * bassForce * 0.6;

  // Drop explosion
  float explode = u_release * 2.5 * (0.4 + aId * 0.6);
  pos += normalize(pos + 0.001) * explode;

  // Tension: slight compression
  pos *= 1.0 - u_tension * 0.2;

  vSpeed      = length(f) * 2.0 + u_bass * 0.4 + u_release * 0.6;
  vBrightness = clamp(0.25 + u_bass * u_intensity * 0.5 + u_beatImpulse * 0.5 + u_release * 0.4, 0.0, 1.5);
  vBrightness *= clamp(1.3 - length(aPosition) * 0.2, 0.1, 1.0);

  vec4 mvPos   = modelViewMatrix * vec4(pos, 1.0);
  gl_Position  = projectionMatrix * mvPos;
  gl_PointSize = clamp((1.5 + u_bass * u_intensity * 1.5 + u_release) / (-mvPos.z) * 8.0, 1.0, 6.0);
}
