attribute vec3 aOffset;
attribute float aSpeed;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_beatPhase;

varying float vBrightness;
varying float vPhase;

void main() {
  // Orbital drift — each particle orbits at its own speed
  float angle = aSpeed * u_time * (0.3 + u_mid * 0.4);
  mat3 rotY = mat3(
    cos(angle), 0.0, sin(angle),
    0.0,        1.0, 0.0,
    -sin(angle),0.0, cos(angle)
  );

  vec3 pos = rotY * aOffset;

  // Radial contraction/expansion with bass; explosive push on beat
  float radialScale = 1.0 + u_bass * u_intensity * 0.5 + u_beatImpulse * 0.8;
  pos *= radialScale;

  // High-frequency jitter
  float jitter = sin(aSpeed * 37.0 + u_time * 5.0) * u_high * u_intensity * 0.15;
  pos += normalize(aOffset) * jitter;

  // Brightness: core particles brighter, outer dimmer; flash on beat
  vBrightness = 0.3 + u_bass * u_intensity * 0.7 + u_beatImpulse * 0.8;
  vBrightness *= (1.0 - length(aOffset) * 0.18);
  vPhase = aSpeed;

  gl_Position  = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = max(1.0, (2.5 + u_bass * u_intensity * 2.0 + u_beatImpulse * 3.0) * (1.0 / -gl_Position.z));
}
