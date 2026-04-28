attribute float aAngle;
attribute float aRadius;
attribute float aHeight;
attribute float aSpeed;
attribute float aBrightness;

uniform float u_time;
uniform float u_tension;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;

varying float vBrightness;
varying float vIsCore;

void main() {
  float speed  = aSpeed * (1.0 + u_tension * 0.7);
  float angle  = aAngle + u_time * speed;

  vec3 pos = vec3(
    aRadius * cos(angle),
    aHeight,
    aRadius * sin(angle)
  );

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);

  float depthFade = 1.0 - clamp(aRadius / 2.8, 0.0, 1.0);
  float bassBoost = u_bass * u_intensity * 1.5;
  gl_PointSize = clamp(1.2 + depthFade * 3.0 + bassBoost * depthFade, 0.5, 7.0);

  vBrightness = aBrightness * (0.35 + depthFade * 0.65) + u_beatImpulse * aBrightness * 0.3;
  vIsCore     = step(aRadius, 0.28);
}
