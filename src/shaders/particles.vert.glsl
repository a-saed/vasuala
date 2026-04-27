uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatPhase;
uniform float u_presence;

attribute vec3 aOffset;
attribute float aSpeed;

varying float vBrightness;

void main() {
  // Orbital drift around base position
  vec3 pos = aOffset + vec3(
    sin(u_time * aSpeed + aOffset.x),
    cos(u_time * aSpeed * 0.7 + aOffset.y),
    sin(u_time * aSpeed * 0.5 + aOffset.z)
  ) * 0.3;

  // Bass explosion — push outward from origin
  pos *= (1.0 + u_bass * u_intensity * 2.0);

  // Brightness driven by bass and mid
  vBrightness = 0.3 + u_bass * 0.7 + u_mid * 0.3;

  // Point size driven by presence
  gl_PointSize = 2.0 + u_presence * u_intensity * 4.0;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
